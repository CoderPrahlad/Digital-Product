import {privateFile} from './files.mjs'
import {rows,transaction} from './db.mjs'
import {random} from './session.mjs'
import {annotateOrders} from './upi.mjs'
const reads={
  orders:'SELECT o.id,o.order_ref,p.title,u.email,o.amount,o.payment_method,o.crypto_amount,o.utr_number,o.status,o.created_at FROM orders o JOIN products p ON p.id=o.product_id JOIN users u ON u.id=o.user_id ORDER BY o.id DESC',
  users:'SELECT id,name,email,role,created_at FROM users ORDER BY id DESC',
  messages:'SELECT id,name,email,phone,subject,message FROM messages ORDER BY id DESC',
  reviews:'SELECT id,product_id,rating,title,body,status FROM reviews ORDER BY id DESC',
  newsletter:'SELECT id,email,status,subscribed_at FROM newsletter_subscribers ORDER BY id DESC',
  payouts:'SELECT id,user_id,amount,status,note,created_at FROM withdraw_requests ORDER BY id DESC',
  analytics:'SELECT p.id,p.title,p.view_count,COUNT(o.id) sales,COALESCE(SUM(o.amount),0) revenue FROM products p LEFT JOIN orders o ON o.product_id=p.id AND o.status IN ("paid","delivered") GROUP BY p.id,p.title,p.view_count ORDER BY revenue DESC',
  gateways:'SELECT id,name,type,enabled,sort_order FROM payment_gateways ORDER BY sort_order',
  coupons:'SELECT id,code,type,value,min_order,max_uses,used_count,expires_at,active FROM coupons ORDER BY id DESC',
  marketplace:'SELECT id,title,seller_id,price,status,approval_status FROM products WHERE seller_id IS NOT NULL ORDER BY id DESC'
}
const fields=['site_name','site_tagline','whatsapp_number','tg_channel_url','yt_channel_url','maintenance_mode']
export async function management(page,s){
  if(page==='settings')return {fields:Object.fromEntries(fields.map(k=>[k,s[k]||'']))}
  if(!Object.hasOwn(reads,page))return null
  const relay=page==='orders'&&process.env.UPI_RELAY_SECRET?.length>=32
  const sql=relay?reads.orders.replace('SELECT ', 'SELECT UNIX_TIMESTAMP(o.created_at)*1000 submitted, '):reads[page]
  const records=await rows(sql+' LIMIT 250')
  if(relay)await annotateOrders(records)
  return {records}
}
export async function manage(b,s){
  const id=Number(b.id)
  if(b.section==='settings'){
    await transaction(async q=>{
      for(const k of fields)if(typeof b[k]==='string')await q('INSERT INTO settings(key_name,key_value) VALUES (?,?) ON DUPLICATE KEY UPDATE key_value=VALUES(key_value)',[k,b[k]])
    })
    return true
  }
  if(!Number.isSafeInteger(id))return false
  if(b.section==='reviews'&&['approved','rejected'].includes(b.action)){
    await rows('UPDATE reviews SET status=? WHERE id=?',[b.action,id])
    return true
  }
  if(b.section==='coupons'||b.section==='gateways'){
    await rows(b.section==='coupons'?'UPDATE coupons SET active=1-active WHERE id=?':'UPDATE payment_gateways SET enabled=1-enabled WHERE id=?',[id])
    return true
  }
  if(b.section!=='orders'||!['approve','reject'].includes(b.action))return false
  return transaction(async q=>{
    const [o]=await q("SELECT o.id,o.amount,o.order_ref,o.user_id,o.product_id,u.referred_by,p.seller_id,p.seller_base_price,p.file_path FROM orders o JOIN products p ON o.product_id=p.id JOIN users u ON u.id=o.user_id WHERE o.id=? AND o.status='pending' AND o.utr_number IS NOT NULL AND o.payment_method IN ('upi_manual','usdt') FOR UPDATE",[id])
    if(!o)return false
    if(b.action==='reject'){
      await q("UPDATE orders SET status='rejected' WHERE id=?",[id])
      return true
    }
    if(!o.file_path||(!/^https:\/\//i.test(o.file_path)&&!await privateFile(o.file_path)))return false
    const hours=Number(s.download_expiry_hours||72)
    await q("UPDATE orders SET status='paid',license_key=?,download_token=?,token_expires=DATE_ADD(UTC_TIMESTAMP()+INTERVAL 330 MINUTE, INTERVAL ? HOUR) WHERE id=?",[random().slice(0,24),random(),hours,id])
    if(o.seller_id){
      const base=o.seller_base_price||o.amount
      const earning=Math.round(base*(100-Number(s.vendor_commission_percent||20)))/100
      await q("INSERT INTO seller_earnings(order_id,product_id,seller_id,buyer_amount,base_price,seller_amount,platform_fee,payout_status) VALUES (?,?,?,?,?,?,?,'unpaid')",[id,o.product_id,o.seller_id,o.amount,base,earning,o.amount-earning])
    }
    const pct=Number(s.referral_commission_pct??5)
    if(o.referred_by&&o.referred_by!==o.user_id&&pct>0){
      const amount=Math.round(o.amount*pct)/100
      await q('INSERT INTO referral_commissions(order_id,referrer_id,buyer_id,order_amount,commission_pct,commission_amount) VALUES (?,?,?,?,?,?)',[id,o.referred_by,o.user_id,o.amount,pct,amount])
      await q('UPDATE users SET wallet_balance=wallet_balance+? WHERE id=?',[amount,o.referred_by])
      await q("INSERT INTO wallet_transactions(user_id,type,amount,description,ref_id,balance_after) SELECT id,'credit',?,'Referral commission',?,wallet_balance FROM users WHERE id=?",[amount,o.order_ref,o.referred_by])
    }
    return true
  })
}
