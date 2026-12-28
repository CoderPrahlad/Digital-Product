import {unavailable} from '../../server/context.mjs'
import {current,valid,notice,random} from '../../server/session.mjs'
import {transaction} from '../../server/db.mjs'
import {quote} from '../../server/checkout.mjs'
import {limited} from '../../server/auth.mjs'
import {notifyPayment} from '../../server/telegram.mjs'
export default async function checkout(req,res){
  if(await unavailable(req,res))return
  if(!valid(req))return res.status(403).end()
  const user=await current(req)
  if(!user)return res.status(401).end()
  const {id,code,amount,utr,gateway}=req.body
  const crypto=req.body.crypto==='1'
  if(!crypto&&!/^\d{12}$/.test(utr)||await limited('checkout:'+user.id))return res.status(400).send('Check the transaction reference or try later.')
  let rate
  if(crypto){
    try{
      const result=await fetch('https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=inr',{signal:AbortSignal.timeout(5000)})
      rate=(await result.json()).tether.inr
    }catch{}
    if(!Number.isFinite(rate)||rate<=0)return res.status(503).send('No exchange rate available. Please try later.')
  }
  const ref='DS'+random().slice(0,16).toUpperCase()
  const saved=await transaction(async q=>{
    const p=await quote(q,id,code,true)
    if(!p||p.amount<=0||p.amount!==Number(amount))return false
    if(crypto){
      const [g]=await q("SELECT name,upi_id,upi_name FROM payment_gateways WHERE enabled=1 AND type='crypto' AND id=? FOR UPDATE",[gateway])
      if(!g?.upi_id||!g.upi_name)return false
      await q("INSERT INTO orders(order_ref,user_id,product_id,amount,payment_method,crypto_amount,crypto_address,crypto_network,crypto_gateway_name,status) VALUES (?,?,?,?,'usdt',?,?,?,?,'pending')",[ref,user.id,p.id,p.amount,(p.amount/rate).toFixed(6),g.upi_id,g.upi_name,g.name])
    }else{
    if(!(await q("SELECT id FROM payment_gateways WHERE id=? AND enabled=1 AND type='upi' FOR UPDATE",[gateway])).length)return false
    if((await q('SELECT id FROM orders WHERE utr_number=? FOR UPDATE',[utr])).length)return false
    await q("INSERT INTO orders(order_ref,user_id,product_id,amount,payment_method,utr_number,status) VALUES (?,?,?,?,'upi_manual',?,'pending')",[ref,user.id,p.id,p.amount,utr])
    }
    if(p.coupon)await q('UPDATE coupons SET used_count=used_count+1 WHERE id=?',[p.coupon])
    return true
  })
  if(!saved)return notice(res,'Could not submit. Check your reference and order total before retrying.','/checkout.php?product_id='+Number(id))
  if(!crypto)await notifyPayment(ref)
  res.redirect(303,(crypto?'/usdt_checkout.php?ref=':'/success.php?ref=')+ref)
}
