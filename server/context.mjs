import {staffData} from './staff.mjs'
import {rows} from './db.mjs'
import {csrf,cookie,current,origin} from './session.mjs'
export async function settings(){
  return Object.fromEntries((await rows("SELECT key_name,key_value FROM settings WHERE key_name NOT LIKE 'demoThumb:%'")).map(r=>[r.key_name,r.key_value]))
}
export async function context(req,res,p={}){
  res.setHeader('Cache-Control','private, no-store')
  const s=await settings()
  const staff=await current(req,true)
  const site={site:s.site_name||'DevStore',maintenance:s.maintenance_mode==='1'&&!staff}
  if(p.api)return site
  site.messages=req.cookies.ds_message?[req.cookies.ds_message]:[]
  if(site.messages.length)cookie(res,'ds_message','',0)
  site.csrf=csrf(req,res)
  if(p.staff){
    site.admin=!!staff
    site.setup=false
    if(staff)await staffData(site,p,s)
    return site
  }
  const u=await current(req)
  const ref=typeof p.ref==='string'&&/^[\w-]{1,64}$/.test(p.ref)?p.ref:req.cookies.ds_ref||''
  if(ref&&ref!==req.cookies.ds_ref)cookie(res,'ds_ref',ref)
  Object.assign(site,{role:u?.role||null,uid:u?.id||0,ref,logo:process.env.LOGO_URL||'',
    google:!!(s.google_client_id&&s.google_client_secret&&process.env.SESSION_SECRET),
    wa:s.whatsapp_number||'',telegram:s.tg_channel_url||'',youtube:s.yt_channel_url||'',
    analytics:s.ga4_id||'',owner:process.env.OWNER_TG_USERNAME||'',ownerUrl:process.env.OWNER_TG_URL||'',crypto:false})
  if(p.account&&u&&!site.maintenance)site.account=await account(u,p,s)
  return site
}
async function account(u,p,s){
  const q=sql=>rows(sql,[u.id])
  const [[me],orders,wishlist,products,categories,withdrawals,wallet,[es],refUsers]=await Promise.all([
    q('SELECT email,phone,payout_upi,payout_note,wallet_balance,referral_code FROM users WHERE id=?'),
    q("SELECT p.title,p.image,p.slug,o.order_ref,o.amount,o.status,IF(o.status IN ('paid','delivered'),o.download_token,NULL) download_token,o.created_at FROM orders o JOIN products p ON p.id=o.product_id WHERE o.user_id=? ORDER BY o.created_at DESC"),
    q("SELECT p.id,p.title,p.slug,p.price,p.discount_price,p.image FROM wishlist w JOIN products p ON p.id=w.product_id WHERE w.user_id=? AND p.status='active' ORDER BY w.created_at DESC"),
    q('SELECT id,title,image,price,seller_base_price,approval_status,reject_reason,status,slug FROM products WHERE seller_id=?'),
    rows('SELECT id,name FROM categories ORDER BY name'),
    q('SELECT amount,status,note,created_at FROM withdraw_requests WHERE user_id=? ORDER BY created_at DESC'),
    q('SELECT amount,type,description,created_at FROM wallet_transactions WHERE user_id=? ORDER BY created_at DESC LIMIT 20'),
    q("SELECT COUNT(*) total_sales,COALESCE(SUM(seller_amount),0) total_earned,COALESCE(SUM(IF(payout_status='paid',seller_amount,0)),0) paid_out,COALESCE(SUM(IF(payout_status='unpaid',seller_amount,0)),0) unpaid_balance FROM seller_earnings WHERE seller_id=?"),
    q('SELECT u.name,u.created_at,COALESCE((SELECT SUM(commission_amount) FROM referral_commissions WHERE buyer_id=u.id AND referrer_id=u.referred_by),0) earned FROM users u WHERE u.referred_by=?')
  ])
  const refCode=me.referral_code||''
  const edit=p.tab==='edit'?(await rows('SELECT id,title,short_desc,description,demo_url,features,image FROM products WHERE id=? AND seller_id=?',[Number(p.pid)||0,u.id]))[0]||null:null
  return {me,name:u.name,es,orders,wishlist,products,categories,withdrawals,wallet,refUsers,refCode,
    refLink:origin()+'/register.php?ref='+encodeURIComponent(refCode),refStats:{total:refUsers.length,earned:refUsers.reduce((n,r)=>n+Number(r.earned),0)},
    tab:p.tab||(u.role==='seller'?'overview':'orders'),pending:withdrawals.find(w=>w.status==='pending')?.amount??null,
    edit,buyerFeePct:Number(s.vendor_buyer_fee_percent||10),commissionPct:Number(s.vendor_commission_percent||20)}
}

export async function unavailable(req,res){
  const [flag]=await rows("SELECT key_value FROM settings WHERE key_name='maintenance_mode'")
  if(flag?.key_value!=='1'||await current(req,true))return false
  res.status(503).json({maintenance:true})
  return true
}
