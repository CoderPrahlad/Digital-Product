import {rows,transaction} from './db.mjs'
import {hash} from '@node-rs/argon2'
import {emailOK,mail,passwordOK} from './auth.mjs'
import {origin,redirect} from './session.mjs'
import {fulfill,reject} from './commerce.mjs'
const queries={
  analytics:"SELECT DATE(created_at) day,COUNT(*) orders_count,SUM(IF(status IN ('paid','delivered'),amount,0)) revenue FROM orders GROUP BY DATE(created_at) ORDER BY day DESC",
  orders:'SELECT o.id,o.order_ref,u.name,u.email,o.razorpay_payment_id,p.title,o.status,o.amount,o.payment_method,o.utr_number,o.crypto_amount,o.payment_proof,o.razorpay_order_id,o.created_at FROM orders o JOIN users u ON u.id=o.user_id JOIN products p ON p.id=o.product_id ORDER BY o.id DESC',
  users:"SELECT u.id,u.name,u.email,u.phone,u.role,u.wallet_balance,u.created_at,(SELECT COUNT(*) FROM orders o WHERE o.user_id=u.id AND o.status IN ('paid','delivered')) orders_paid FROM users u ORDER BY u.id DESC",
  user_view:'SELECT id,name,email,phone,role,wallet_balance,created_at FROM users WHERE id=?',
  coupons:'SELECT id,code,type,value,min_order,max_uses,used_count,expires_at,active FROM coupons ORDER BY id DESC',
  gateways:'SELECT id,name,type,key_id,upi_name,upi_id,sort_order,enabled FROM payment_gateways ORDER BY sort_order,id',
  marketplace:"SELECT p.id,p.title,u.email,p.price,p.approval_status,p.status FROM products p JOIN users u ON u.id=p.seller_id WHERE p.id NOT IN (SELECT product_id FROM store_archived_products) ORDER BY p.id DESC",
  messages:'SELECT id,name,email,subject,message,phone,is_read,created_at FROM messages ORDER BY id DESC',
  reviews:'SELECT r.id,p.title product,u.name,r.rating,r.title,r.body,r.status FROM reviews r JOIN users u ON u.id=r.user_id JOIN products p ON p.id=r.product_id ORDER BY r.id DESC',
  newsletter:'SELECT id,name,email,status,subscribed_at FROM newsletter_subscribers ORDER BY id DESC',
  payouts:'SELECT w.id,u.email,u.payout_upi,u.payout_note,w.amount,w.note,w.status,w.created_at FROM withdraw_requests w JOIN users u ON u.id=w.user_id ORDER BY w.id DESC'
}
const privateKeys=['smtp_pass','google_client_secret','tg_bot_token']
const keys=['site_url','site_tagline','payment_mode','mail_from_name','smtp_host','smtp_user','smtp_port','mail_from','tg_chat_id','google_client_id','site_name','logo_url','whatsapp_number','tg_channel_url','yt_channel_url','ga4_id','owner_tg_username','owner_tg_url','maintenance_mode','max_downloads','download_expiry_hours','vendor_buyer_fee_percent','vendor_commission_percent','referral_commission_pct']
export const sections=[...Object.keys(queries),'settings']
export async function managementData(section,id,page,query){
  if(section==='marketplace'){
    const [vendors,withdrawals,records]=await Promise.all([
      rows("SELECT u.id,u.name,u.email,u.payout_upi,u.created_at,COALESCE(e.total_sales,0) total_sales,COALESCE(e.unpaid,0) unpaid,COALESCE(e.total_earned,0) total_earned,(SELECT COUNT(*) FROM products p WHERE p.seller_id=u.id AND p.id NOT IN (SELECT product_id FROM store_archived_products)) total_products FROM users u LEFT JOIN (SELECT seller_id,COUNT(*) total_sales,SUM(seller_amount) total_earned,SUM(IF(payout_status='unpaid',seller_amount,0)) unpaid FROM seller_earnings GROUP BY seller_id) e ON e.seller_id=u.id WHERE u.role='seller' ORDER BY u.id DESC"),
      rows("SELECT * FROM ("+queries.payouts+") w WHERE status='pending' ORDER BY id"),
      rows("SELECT * FROM ("+queries.marketplace+") p WHERE approval_status='pending' ORDER BY id")
    ])
    return {vendors,withdrawals,records}
  }
  if(section==='orders'){
    if(query.id!==undefined){
      const [order]=await rows(queries.orders.replace('SELECT o.id', "SELECT o.product_id,o.license_key,o.download_count,o.email_sent,COALESCE((SELECT NULLIF(key_value,'') FROM settings WHERE key_name='max_downloads'),3) max_downloads,o.id").replace(' ORDER BY o.id DESC',' WHERE o.id=?'),[Number.isSafeInteger(id)?id:0])
      return {page,records:[],order:order||null}
    }
    const filter=['pending','paid','delivered','rejected','refunded'].includes(query.status)?query.status:'all'
    const search=typeof query.q==='string'?query.q.trim().slice(0,150):''
    const conditions=[],params=[]
    if(filter!=='all'){conditions.push('o.status=?');params.push(filter)}
    if(search){
      conditions.push("LOCATE(?,CONCAT_WS(' ',o.order_ref,u.name,u.email,o.utr_number,o.razorpay_order_id,o.razorpay_payment_id,p.title))>0")
      params.push(search)
    }
    const where=conditions.length?' WHERE '+conditions.join(' AND '):''
    const [records,counts]=await Promise.all([
      rows(queries.orders.replace(' ORDER BY',where+' ORDER BY')+' LIMIT 50 OFFSET '+page*50,params),
      rows('SELECT status,COUNT(*) n FROM orders GROUP BY status')
    ])
    return {page,filter,search,records,counts:Object.fromEntries(counts.map(c=>[c.status,c.n]))}
  }
  const groups={users:['users','role'],newsletter:['newsletter_subscribers','status'],reviews:['reviews','status'],payouts:['withdraw_requests','status']}
  const result={page}
  if(Object.hasOwn(groups,section)){
    const [table,key]=groups[section]
    const counts=await rows('SELECT '+key+' label, COUNT(*) n FROM ' +table+' GROUP BY '+key)
    result.counts=Object.fromEntries(counts.map(r=>[r.label,r.n]))
    if(section==='users')result.counts={buyer:0,seller:0,...result.counts}
    const selected=query[section==='users'?'role':'status']
    result.filter=typeof selected==='string'&&Object.hasOwn(result.counts,selected)?selected:'all'
    if(result.filter!=='all'){
      result.records=await rows('SELECT * FROM ('+queries[section]+') filtered_records WHERE '+key+'=? ORDER BY id DESC LIMIT 50 OFFSET '+page*50,[result.filter])
      return result
    }
  }
  if(section==='user_view'){
    const [orders,saved]=await Promise.all([
      rows('SELECT o.order_ref,p.title,o.amount,o.payment_method,o.status,o.created_at FROM orders o JOIN products p ON o.product_id=p.id WHERE o.user_id=? ORDER BY o.created_at DESC',[id]),
      rows('SELECT p.title,COALESCE(p.discount_price,p.price) price,w.created_at FROM wishlist w JOIN products p ON p.id=w.product_id WHERE w.user_id=?',[id])
    ])
    Object.assign(result,{orders,saved})
  }
  if(section==='settings'){
    const [stats]=await rows("SELECT COUNT(*) total,COUNT(IF(status='active',1,NULL)) active FROM newsletter_subscribers")
    result.subscribers=stats
    result.siteOrigin=origin()
  }
  if(section==='analytics'){
    const [top,statuses,[stats],records]=await Promise.all([
      rows("SELECT p.title,COUNT(*) sales,SUM(o.amount) revenue FROM orders o JOIN products p ON p.id=o.product_id WHERE o.status IN ('paid','delivered') GROUP BY p.id,p.title ORDER BY revenue DESC LIMIT 8"),
      rows('SELECT status,COUNT(*) count FROM orders GROUP BY status'),
      rows("SELECT SUM(amount) revenue,SUM(IF(created_at>=NOW()-INTERVAL 30 DAY,amount,0)) monthly,SUM(IF(created_at>=NOW()-INTERVAL 7 DAY,amount,0)) weekly,COUNT(*) paid FROM orders WHERE status IN ('paid','delivered')"),
      rows("SELECT DATE_FORMAT(created_at,'%Y-%m-%d') day,SUM(amount) revenue FROM orders WHERE status IN ('paid','delivered') AND created_at>=CURDATE()-INTERVAL 12 MONTH GROUP BY DATE_FORMAT(created_at,'%Y-%m-%d') ORDER BY day")

    ])
    return {top,statuses,stats,records,today:new Date().toISOString().slice(0,10)}
  }
  result.records=await records(section,id,page)
  return result
}
export async function records(section,id,page){
  if(section==='settings'){
    const cfg=new Map((await rows('SELECT key_name,key_value FROM settings WHERE key_name IN ('+keys.map(()=>'?').join(',')+')',keys)).map(r=>[r.key_name,r.key_value]))
    return [Object.fromEntries([...keys,...privateKeys].map(k=>[k,cfg.get(k)??'']))]
  }
  if(!Object.hasOwn(queries,section))return []
  if(section==='user_view')return rows(queries.user_view,[id])
  return rows(queries[section]+' LIMIT 50 OFFSET '+(page*50))
}
async function refund(ref,reason){
  await transaction(async q=>{
    const [o]=await q("SELECT * FROM orders WHERE order_ref=? AND status IN ('paid','delivered') FOR UPDATE",[ref])
    if(!o)return
    await q("UPDATE orders SET status='refunded',refund_reason=?,download_token=NULL WHERE id=?",[reason,o.id])
    await q('UPDATE users SET wallet_balance=wallet_balance+? WHERE id=?',[o.amount,o.user_id])
    await q("INSERT INTO wallet_transactions(user_id,type,amount,description,ref_id,balance_after) SELECT id,'refund',?,'Order refund',?,wallet_balance FROM users WHERE id=?",[o.amount,o.id,o.user_id])
    await q("DELETE FROM seller_earnings WHERE order_id=? AND payout_status='unpaid'",[o.id])
  })
}
async function payout(id,action,note){
  return transaction(async q=>{
    const [w]=await q("SELECT user_id,amount FROM withdraw_requests WHERE id=? AND status='pending' FOR UPDATE",[id])
    if(!w)return false
    if(action==='paid'){
      const earnings=await q("SELECT id,seller_amount FROM seller_earnings WHERE seller_id=? AND payout_status='unpaid' FOR UPDATE",[w.user_id])
      if(earnings.reduce((n,r)=>n+Math.round(r.seller_amount*100),0)!==Math.round(w.amount*100))return false
      await q("UPDATE seller_earnings SET payout_status='paid',paid_at=NOW() WHERE seller_id=? AND payout_status='unpaid'",[w.user_id])
    }
    await q("UPDATE withdraw_requests SET status=?,admin_note=?,paid_at=IF(?='paid',NOW(),NULL) WHERE id=?",[action,note,action,id])
    return true
  })
}
export async function manage(res,b){
  const {section:s,action:a,id}=b
  if(!sections.includes(s))return res.status(404).end()
  const back='/admin/'+s+'.php'+((s==='user_view'||(s==='orders'&&b.detail==='1'))?'?id='+Number(id):s==='settings'&&b.tab?'#'+encodeURIComponent(b.tab):'')
  const fail=msg=>redirect(res,back,msg)
  if(s==='orders'){
    if(a==='delete'){
      if(b.confirm_delete!=='yes')return fail('Confirm deletion first.')
      const result=await rows('DELETE FROM orders WHERE id=? AND order_ref=? AND status=?',[id,b.order_ref,b.status])
      return redirect(res,'/admin/orders.php',result.affectedRows?'Order deleted.':'Order changed or unavailable. Review before deleting.')
    }
    if(a==='approve'&&!await fulfill(b.order_ref))return fail('Order requires gateway verification or was already processed.')
    if(a==='reject')await reject(b.order_ref)
    if(a==='refund')await refund(b.order_ref,b.note||'')
    if(a==='resend'){
      const [o]=await rows("SELECT u.email,o.download_token,o.license_key FROM orders o JOIN users u ON u.id=o.user_id WHERE o.order_ref=? AND o.status IN ('paid','delivered')",[b.order_ref])
      if(!o?.download_token)return fail('Download unavailable.')
      await mail(o.email,'Order '+b.order_ref,'License: '+o.license_key+'\n'+origin()+'/download.php?'+new URLSearchParams({ref:b.order_ref,token:o.download_token}))
      await rows('UPDATE orders SET email_sent=1 WHERE order_ref=?',[b.order_ref])
    }
  }else if(s==='payouts'&&['paid','rejected'].includes(a)){
    if(!await payout(id,a,b.note||''))return fail('Request unavailable or balance differs. Review before paying.')
  }else if(s==='user_view'){
    if(!emailOK(b.email)||!b.name||b.password&&!passwordOK(b.password))return fail('Check user details.')
    await transaction(async q=>{
      await q('UPDATE users SET name=?,email=?,phone=?,password=COALESCE(?,password) WHERE id=?',[b.name,b.email,b.phone||'',b.password?await hash(b.password):null,id])
      await q('DELETE FROM store_sessions WHERE user_id=?',[id])
    })
  }else if(s==='settings'){
    if(a==='test_email'){
      if(!emailOK(b.test_to))return fail('Enter a valid email.')
      try{await mail(b.test_to,'SMTP test','Your store email configuration is working.')}
      catch{return fail('Email not sent. Check saved SMTP settings.')}
      return redirect(res,back,'Test email sent.')
    }
    await transaction(async q=>{
      for(const key of [...keys,...privateKeys])if(Object.hasOwn(b,key)&&(!privateKeys.includes(key)||b[key].trim()))await q('INSERT INTO settings(key_name,key_value) VALUES(?,?) ON DUPLICATE KEY UPDATE key_value=VALUES(key_value)',[key,b[key].trim()])
    })
  }else if(s==='coupons'&&a==='save'){
    if(!b.code||!['fixed','percent'].includes(b.type)||!(+b.value>0)||b.type==='percent'&&+b.value>100)return fail('Check coupon details.')
    await rows('INSERT INTO coupons(code,type,value,min_order,max_uses,expires_at,active) VALUES(?,?,?,?,?,?,1)',[b.code.trim().toUpperCase(),b.type,b.value,+b.min_order||0,+b.max_uses||0,b.expires_at||null])
  }else if(s==='gateways'&&a==='save'){
    if(!b.name||!['upi','crypto','watchpays','razorpay'].includes(b.type))return fail('Check gateway details.')
    const manual=['upi','crypto'].includes(b.type)
    if(manual?(!b.upi_id?.trim()||!b.upi_name?.trim()):!b.key_id?.trim())return fail('Complete the gateway details.')
    if(!manual&&!b.key_secret?.trim()&&(!+id||!(await rows("SELECT id FROM payment_gateways WHERE id=? AND type=? AND COALESCE(key_secret,'')<>''",[id,b.type])).length))return fail('Enter the gateway secret.')
    const data=[b.name,b.type,b.key_id||'',b.key_secret||null,b.upi_id||'',b.upi_name||'',+b.sort_order||0]
    if(+id)await rows('UPDATE payment_gateways SET name=?,type=?,key_id=?,key_secret=IF(?,NULL,COALESCE(?,key_secret)),upi_id=?,upi_name=?,sort_order=? WHERE id=?',[...data.slice(0,3),manual,...data.slice(3),id])
    else await rows('INSERT INTO payment_gateways(name,type,key_id,key_secret,upi_id,upi_name,sort_order) VALUES(?,?,?,?,?,?,?)',data)
  }else{
    const statements={
      'reviews-approve':"UPDATE reviews SET status='approved' WHERE id=?",
      'reviews-reject':"UPDATE reviews SET status='rejected' WHERE id=?",
      'reviews-delete':'DELETE FROM reviews WHERE id=?',
      'messages-read':'UPDATE messages SET is_read=1 WHERE id=?',
      'messages-delete':'DELETE FROM messages WHERE id=?',
      'newsletter-unsubscribe':"UPDATE newsletter_subscribers SET status='unsubscribed' WHERE id=?",
      'newsletter-delete':'DELETE FROM newsletter_subscribers WHERE id=?',
      'coupons-toggle':'UPDATE coupons SET active=1-active WHERE id=?',
      'coupons-delete':'DELETE FROM coupons WHERE id=?',
      'gateways-toggle':'UPDATE payment_gateways SET enabled=1-enabled WHERE id=?',
      'gateways-delete':'DELETE FROM payment_gateways WHERE id=?'
    }
    const sql=statements[s+'-'+a]
    if(!sql)return res.status(400).end()
    await rows(sql,[id])
  }
  redirect(res,back,'Updated.')
}
