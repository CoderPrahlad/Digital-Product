import {exchange,configFor,notify} from './integrations.mjs'
import {createHash,createHmac,timingSafeEqual} from 'node:crypto'
import {rows,transaction} from './db.mjs'
import {origin,random} from './session.mjs'
import {mail} from './auth.mjs'
import {upload} from './storage.mjs'
export const rate=exchange
export async function gateways(){
  const list=await rows('SELECT id,name,type,key_id,key_secret,upi_id,upi_name,enabled FROM payment_gateways ORDER BY sort_order,id')
  const e=process.env
  for(const g of [
    {id:-1,type:'upi',name:'UPI',upi_id:e.UPI_ID,upi_name:e.UPI_NAME||''},
    {id:-2,type:'crypto',name:'USDT',upi_id:e.USDT_TRC20_ADDRESS,upi_name:'TRC20'},
    {id:-3,type:'razorpay',name:'Razorpay',key_id:e.RAZORPAY_KEY_ID,key_secret:e.RAZORPAY_KEY_SECRET}
  ])if(!list.some(r=>r.type===g.type))list.push({...g,enabled:1})
  return list.filter(g=>g.enabled&&(g.type==='crypto'?g.upi_id:g.type==='upi'?g.upi_id:g.key_id&&g.key_secret))
}
export async function checkout(id,uid){
  const [p]=await rows("SELECT id,title,image,slug,price,discount_price,(SELECT email FROM users WHERE id=?) email,COALESCE(NULLIF(discount_price,0),price) amount FROM products WHERE id=? AND status='active'",[uid,id])
  if(!p)return null
  const [available,cfg]=await Promise.all([gateways(),configFor(['payment_mode'])])
  const methods=available.filter(g=>g.type==='crypto'||(cfg.PAYMENT_MODE==='manual'?g.type==='upi':cfg.PAYMENT_MODE==='automatic'?g.type!=='upi':true)).map(g=>({id:g.id,name:g.name,type:g.type,address:g.upi_id||'',network:g.upi_name||''}))
  const value=methods.some(m=>m.type==='crypto')?await exchange():0
  return {product:p,methods:methods.filter(m=>m.type!=='crypto'||value>0),rate:value}
}
export function price(base,c){
  const amount=Number(base)
  if(!Number.isFinite(amount)||amount<=0)throw Error('Invalid price')
  if(!c)return amount
  if(!c.active||c.used_count>=c.max_uses&&c.max_uses>0||amount<c.min_order||c.expired)throw Error('Coupon unavailable')
  return Math.max(1,Math.round((amount-(c.type==='percent'?amount*c.value/100:Number(c.value)))*100)/100)
}
async function quote(q,id,code,lock=false){
  const [p]=await q("SELECT id,COALESCE(NULLIF(discount_price,0),price) amount FROM products WHERE id=? AND status='active'"+(lock?' FOR UPDATE':''),[id])
  if(!p)throw Error('Product unavailable')
  const [c]=code?await q('SELECT *,expires_at<NOW() expired FROM coupons WHERE code=?'+(lock?' FOR UPDATE':''),[code]):[]
  if(code&&!c)throw Error('Invalid coupon')
  const amount=price(p.amount,c)
  return {amount,coupon:c?.id||null,discount:+(p.amount-amount).toFixed(2),coupon_id:c?.id||null,coupon_code:c?.code||'',final_amount:amount}
}
async function razor(g,path,body){
  const r=await fetch('https://api.razorpay.com/v1/'+path,{method:body?'POST':'GET',headers:{Authorization:'Basic '+Buffer.from(g.key_id+':'+g.key_secret).toString('base64'),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)})
  if(!r.ok)throw Error('Gateway unavailable')
  return r.json()
}
export async function purchase(user,b,files,deferTx=false){
  const id=Number(b.product_id),code=b.code?.trim()
  if(b.preview)return {ok:true,...await quote(rows,id,code)}
  const g=(await gateways()).find(x=>x.id===Number(b.gateway))
  if(!g)throw Error('Gateway unavailable')
  const manual=['upi','crypto'].includes(g.type)&&!deferTx
  const value=g.type==='crypto'?await exchange():0
  if(g.type==='crypto'&&(!value||b.rate&&Number(b.rate)!==value))throw Error('Rate changed')
  if(manual&&!/^[a-zA-Z0-9_-]{6,128}$/.test(b.utr||''))throw Error('Invalid payment reference')
  const proof=manual?await upload(files.proof?.[0],'proofs'):null
  const ref='DS'+random().slice(0,20).toUpperCase()
  const amount=await transaction(async q=>{
    const {amount,coupon}=await quote(q,id,code,true)
    if(amount<=0||amount!==Number(b.amount))throw Error('Price changed')
    if(manual&&(await q('SELECT id FROM orders WHERE utr_number=? LIMIT 1',[b.utr])).length)throw Error('Duplicate reference')
    const crypto=g.type==='crypto'
    await q("INSERT INTO orders(order_ref,user_id,product_id,amount,payment_method,utr_number,payment_proof,crypto_amount,crypto_address,crypto_network,crypto_gateway_name,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,'pending')",[ref,user.id,id,amount,crypto?'usdt':g.type==='upi'?'upi_manual':g.type,manual?b.utr:null,proof,crypto?(amount/value).toFixed(2):null,crypto?g.upi_id:null,crypto?g.upi_name:null,crypto?g.name:null])
    await q('INSERT INTO store_checkouts(order_ref,gateway_id,coupon_id) VALUES(?,?,?)',[ref,g.id,coupon])
    if(coupon)await q('UPDATE coupons SET used_count=used_count+1 WHERE id=?',[coupon])
    return amount
  })
  try{
    if(g.type==='razorpay'){
      const order=await razor(g,'orders',{amount:Math.round(amount*100),currency:'INR',receipt:ref})
      await rows('UPDATE orders SET razorpay_order_id=? WHERE order_ref=?',[order.id,ref])
      return {ok:true,ref,key:g.key_id,order_id:order.id,amount:order.amount}
    }
    if(g.type==='watchpays'){
      const payload={amount:amount.toFixed(2),callback_url:origin()+'/pay/watchpays_webhook.php',merchant_id:g.key_id,merchant_order_no:ref}
      const signature=createHash('md5').update(Object.entries(payload).map(([k,v])=>k+'='+v).join('&')+'&key='+g.key_secret).digest('hex')
      const result=await fetch('https://api.watchpays.com/v1/create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,api_key:g.key_secret,signature,extra:'UID_'+user.id}),signal:AbortSignal.timeout(12000)})
      const data=await result.json()
      if(!data.success||!/^https:\/\//.test(data.payment_url))throw Error('Payment link unavailable')
      return {ok:true,ref,url:data.payment_url}
    }
    if(manual)await notify('Payment submitted for verification: '+ref)
    return {ok:true,ref}
  }catch(error){await reject(ref);throw error}
}
export async function reject(ref){
  await transaction(async q=>{
    const result=await q("UPDATE orders SET status='rejected' WHERE order_ref=? AND status='pending'",[ref])
    if(result.affectedRows)await q('UPDATE coupons SET used_count=GREATEST(0,used_count-1) WHERE id=(SELECT coupon_id FROM store_checkouts WHERE order_ref=?)',[ref])
  })
}
export async function verifyRazor(user,b){
  const [o]=await rows("SELECT o.*,c.gateway_id FROM orders o JOIN store_checkouts c ON c.order_ref=o.order_ref WHERE o.order_ref=? AND o.user_id=? AND o.payment_method='razorpay'",[b.ref,user.id])
  const g=o&&(await gateways()).find(x=>x.id===o.gateway_id&&x.type==='razorpay')
  if(!g||!o.razorpay_order_id||!/^pay_\w+$/.test(b.razorpay_payment_id)||!(/^[a-f0-9]{64}$/i.test(b.razorpay_signature)))return false
  const expected=createHmac('sha256',g.key_secret).update(o.razorpay_order_id+'|'+b.razorpay_payment_id).digest()
  if(!timingSafeEqual(expected,Buffer.from(b.razorpay_signature,'hex')))return false
  const payment=await razor(g,'payments/'+b.razorpay_payment_id)
  if(payment.order_id!==o.razorpay_order_id||payment.status!=='captured'||payment.currency!=='INR'||payment.amount!==Math.round(o.amount*100))return false
  return fulfill(o.order_ref,payment.id)
}
export async function fulfill(ref,payment=null){
  const token=random(),license=random().slice(0,24).toUpperCase()
  const order=await transaction(async q=>{
    const [o]=await q('SELECT o.*,p.seller_id,p.seller_base_price,p.title,u.email,u.referred_by FROM orders o JOIN products p ON p.id=o.product_id JOIN users u ON u.id=o.user_id WHERE o.order_ref=? FOR UPDATE',[ref])
    if(!o||o.status!=='pending'||(o.payment_method==='usdt'&&!o.utr_number)||(o.payment_method==='razorpay'&&!payment))return null
    await q("UPDATE orders SET status='paid',razorpay_payment_id=?,license_key=?,download_token=?,token_expires=DATE_ADD(DATE_ADD(UTC_TIMESTAMP(),INTERVAL 330 MINUTE),INTERVAL ? HOUR) WHERE id=?",[payment,license,token,Number((await q("SELECT key_value FROM settings WHERE key_name='download_expiry_hours'"))[0]?.key_value)||72,o.id])
    const cfg=Object.fromEntries((await q("SELECT key_name,key_value FROM settings WHERE key_name IN ('vendor_commission_percent','referral_commission_pct')")).map(r=>[r.key_name,+r.key_value]))
    if(o.seller_id){
      const earning=+(o.amount*(1-(cfg.vendor_commission_percent??20)/100)).toFixed(2)
      await q("INSERT INTO seller_earnings(order_id,product_id,seller_id,buyer_amount,base_price,seller_amount,platform_fee,payout_status) VALUES(?,?,?,?,?,?,?,'unpaid')",[o.id,o.product_id,o.seller_id,o.amount,o.seller_base_price||o.amount,earning,o.amount-earning])
    }
    const pct=cfg.referral_commission_pct??5,credit=+(o.amount*pct/100).toFixed(2)
    if(o.referred_by&&credit>0){
      await q('INSERT INTO referral_commissions(order_id,referrer_id,buyer_id,order_amount,commission_pct,commission_amount) VALUES(?,?,?,?,?,?)',[o.id,o.referred_by,o.user_id,o.amount,pct,credit])
      await q('UPDATE users SET wallet_balance=wallet_balance+? WHERE id=?',[credit,o.referred_by])
      await q("INSERT INTO wallet_transactions(user_id,type,amount,description,ref_id,balance_after) SELECT id,'credit',?,'Referral commission',?,wallet_balance FROM users WHERE id=?",[credit,o.id,o.referred_by])
    }
    return o
  })
  if(!order)return false
  try{
    if(!(await configFor(['smtp_host'])).SMTP_HOST)return true
    await mail(order.email,'Order '+ref,order.title+'\nLicense: '+license+'\n'+origin()+'/download.php?'+new URLSearchParams({ref,token}))
    await rows('UPDATE orders SET email_sent=1 WHERE id=?',[order.id])
  }catch{console.error('Delivery email failed',order.id)}
  return true
}
