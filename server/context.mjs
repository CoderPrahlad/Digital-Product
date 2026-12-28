import {rows} from './db.mjs'
import {cookie,csrf,identity,origin,digest,random} from './session.mjs'
import {staffData} from './staff.mjs'
export async function settings(){
  const keys=['site_name','maintenance_mode','logo_url','whatsapp_number','tg_channel_url','yt_channel_url','ga4_id','owner_tg_username','owner_tg_url','vendor_buyer_fee_percent','vendor_commission_percent','max_downloads','google_client_id','google_client_secret']
  const list=await rows('SELECT key_name,key_value FROM settings WHERE key_name IN ('+keys.map(()=>'?').join(',')+") UNION ALL SELECT '_crypto',EXISTS(SELECT 1 FROM payment_gateways WHERE enabled=1 AND type='crypto')",keys)
  const result=Object.fromEntries(keys.map(k=>[k,list.find(r=>r.key_name===k)?.key_value||process.env[k.toUpperCase()]||'']))
  result.crypto=!!process.env.USDT_TRC20_ADDRESS||Number(list.find(r=>r.key_name==='_crypto')?.key_value)===1
  return result
}
export async function context(req,res,p={}){
  res.setHeader('Cache-Control','private, no-store')
  const [s,admin,user]=await Promise.all([settings(),identity(req,true),p.api||p.staff?null:identity(req)])
  const data={site:s.site_name||'Digital Product',maintenance:!admin&&s.maintenance_mode==='1'}
  if(p.api)return data
  const messages=req.cookies.notice?[req.cookies.notice]:[]
  if(messages.length)cookie(res,'notice','',0)
  Object.assign(data,{csrf:csrf(req,res),messages})
  if(p.staff)return {...data,admin:!!admin,setup:false,...(admin?await staffData(p,s):{})}
  if(data.maintenance)return data
  if(req.cookies.ds_signup){
    if(user && req.cookies.store_metrics==='yes')data.signup=req.cookies.ds_signup
    cookie(res,'ds_signup','',0)
  }
  if(p.slug){
    const key='view_'+digest(p.slug).slice(0,16)
    if(!req.cookies[key]){
      await rows("UPDATE products SET view_count=view_count+1 WHERE slug=? AND status='active'",[p.slug])
      cookie(res,key,'1')
    }
  }
  Object.assign(data,{uid:user?.id||0,role:user?.role||null,ref:p.ref||'',logo:s.logo_url,wa:s.whatsapp_number,telegram:s.tg_channel_url,youtube:s.yt_channel_url,analytics:s.ga4_id,owner:s.owner_tg_username,ownerUrl:s.owner_tg_url,crypto:s.crypto,google:!!(s.google_client_id&&s.google_client_secret)})
  if(p.account&&user)data.account=await account(user,p,s)
  return data
}
async function account({id,name,role},p,s){
  const query=sql=>rows(sql,[id])
  const [[me],orders,wishlist,products,categories,withdrawals,wallet,refUsers,[es],[edit],[pending],sales]=await Promise.all([
    query('SELECT email,phone,payout_upi,payout_note,wallet_balance,referral_code FROM users WHERE id=?'),
    query("SELECT o.product_id,SHA2(CONCAT('store-ga-',o.order_ref),256) AS transactionId,p.title,p.image,p.slug,o.order_ref,o.amount,o.status,o.created_at,IF(o.status IN ('paid','delivered'),o.download_token,NULL) download_token FROM orders o JOIN products p ON p.id=o.product_id WHERE o.user_id=? ORDER BY o.created_at DESC"),
    query("SELECT p.id,p.title,p.slug,p.price,p.discount_price,p.image FROM wishlist w JOIN products p ON p.id=w.product_id WHERE w.user_id=? AND p.status='active' ORDER BY w.created_at DESC"),
    query('SELECT id,title,image,price,seller_base_price,approval_status,reject_reason,status,slug FROM products WHERE id NOT IN (SELECT product_id FROM store_archived_products) AND seller_id=? ORDER BY created_at DESC'),
    rows('SELECT id,name FROM categories ORDER BY name'),
    query('SELECT amount,status,note,created_at FROM withdraw_requests WHERE user_id=? ORDER BY created_at DESC LIMIT 10'),
    query('SELECT amount,type,description,created_at FROM wallet_transactions WHERE user_id=? ORDER BY created_at DESC LIMIT 20'),
    rows('SELECT u.name,u.created_at,COALESCE((SELECT SUM(commission_amount) FROM referral_commissions WHERE buyer_id=u.id AND referrer_id=?),0) earned FROM users u WHERE referred_by=?',[id,id]),
    query("SELECT COUNT(*) total_sales,SUM(seller_amount) total_earned,SUM(IF(payout_status='unpaid',seller_amount,0)) unpaid_balance,SUM(IF(payout_status='paid',seller_amount,0)) paid_out FROM seller_earnings WHERE seller_id=?"),
    p.pid?rows('SELECT id,title,short_desc,description,demo_url,features,image FROM products WHERE id NOT IN (SELECT product_id FROM store_archived_products) AND seller_id=? AND id=?',[id,p.pid]):[],
    query("SELECT amount FROM withdraw_requests WHERE user_id=? AND status='pending' LIMIT 1"),
    role==='seller'&&p.tab==='earnings'?query('SELECT p.title,se.buyer_amount,se.seller_amount,se.payout_status,se.created_at FROM seller_earnings se JOIN products p ON p.id=se.product_id WHERE se.seller_id=? ORDER BY se.created_at DESC LIMIT 30'):[]
  ])
  if(!me.referral_code){
    await rows("UPDATE users SET referral_code=? WHERE id=? AND COALESCE(referral_code,'')=''",[random().slice(0,10),id])
    me.referral_code=(await query('SELECT referral_code FROM users WHERE id=?'))[0].referral_code
  }
  return {me,name,sales,orders,wishlist,products,categories,withdrawals,wallet,refUsers,es,edit:edit||null,pending:pending?.amount||null,tab:p.tab||'',refCode:me.referral_code,refLink:origin()+'/register.php?ref='+encodeURIComponent(me.referral_code),refStats:{total:refUsers.length,earned:refUsers.reduce((a,r)=>a+Number(r.earned),0)},buyerFeePct:+s.vendor_buyer_fee_percent||10,commissionPct:+s.vendor_commission_percent||20}
}
