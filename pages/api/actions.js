import {unavailable} from '../../server/context.mjs'
import {privateFile,sendFile} from '../../server/files.mjs'
import {rows,transaction} from '../../server/db.mjs'
import {settings} from '../../server/context.mjs'
import {current,valid,cookie,signIn,notice,origin} from '../../server/session.mjs'
import {limited,matches,password,emailOK} from '../../server/auth.mjs'
export default async function actions(req,res){
  if(req.query.op==='account-action'&&await unavailable(req,res))return
  res.setHeader('Cache-Control','private,no-store')
  const op=req.query.op,b=req.body
  if(op==='logout'||op==='admin/logout'){
    cookie(res,op==='logout'?'ds_user':'ds_admin','',0)
    return res.redirect(303,'/')
  }
  if(op==='sitemap'){
    const data=await rows("SELECT slug FROM products WHERE status='active'")
    res.setHeader('Content-Type','application/xml')
    return res.send('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+['/',...data.map(p=>'/product.php?slug='+encodeURIComponent(p.slug))].map(path=>'<url><loc>'+origin()+path+'</loc></url>').join('')+'</urlset>')
  }
  if(op==='unsubscribe'&&typeof req.query.token==='string'&&req.query.token.length>=16){
    await rows("UPDATE newsletter_subscribers SET status='unsubscribed' WHERE token=?",[req.query.token])
    return res.send('Unsubscribed')
  }
  if(op==='download'){
    const {ref,token}=req.query
    if(typeof ref!=='string'||typeof token!=='string'||!token)return res.status(400).end()
    const [o]=await rows("SELECT o.id,p.file_path FROM orders o JOIN products p ON p.id=o.product_id WHERE o.order_ref=? AND BINARY o.download_token=? AND o.status IN ('paid','delivered')",[ref,token])
    if(!o)return res.status(404).end()
    const max=Number((await settings()).max_downloads||3)
    const file=/^https:\/\//i.test(o.file_path)?new URL(o.file_path):null
    const data=file?null:await privateFile(o.file_path)
    if(!file&&!data)return res.status(503).send('Contact support for this private file.')
    const result=await rows("UPDATE orders SET download_count=download_count+1,status='delivered' WHERE id=? AND download_count<? AND (token_expires IS NULL OR token_expires>UTC_TIMESTAMP()+INTERVAL 330 MINUTE) AND status IN ('paid','delivered')",[o.id,max])
    if(!result.affectedRows)return res.status(403).send('Download expired or limit reached.')
    res.setHeader('Referrer-Policy','no-referrer')
    return file?res.redirect(302,file.href):sendFile(res,o.file_path,data)
  }
  if(op==='admin/dashboard_chart'&&await current(req,true)){
    const {type,year,month,start,end}=req.query
    if(type==='sales')return res.json((await rows("SELECT COALESCE(SUM(amount),0) month FROM orders WHERE YEAR(created_at)=? AND MONTH(created_at)=? AND status IN ('paid','delivered')",[year,month]))[0])
    const series=await rows("SELECT DATE(created_at) day,SUM(amount) revenue FROM orders WHERE DATE(created_at) BETWEEN ? AND ? AND status IN ('paid','delivered') GROUP BY DATE(created_at) ORDER BY day",[start,end])
    return res.json({labels:series.map(r=>r.day),values:series.map(r=>r.revenue)})
  }
  if(!valid(req))return res.status(403).end()
  if(op==='staff-login'){
    const [a]=await rows('SELECT id,password FROM admins WHERE username=?',[String(b.username||'')])
    if(await limited('admin:'+String(b.username).toLowerCase())||!a||!await matches(b.password,a.password))return notice(res,'Login failed.','/admin/login.php')
    await signIn(res,a,true)
    return res.redirect(303,'/admin/dashboard.php')
  }
  if(op==='staff-demo'&&await current(req,true)){
    const id=Number(req.query.id)
    if(!Number.isSafeInteger(id))return res.status(400).end()
    const demo={display_name:b.display_name,preview:b.preview,user:{},admin:{}}
    for(const role of ['user','admin'])for(const key of ['url','login','password','label'])demo[role][key]=b[role+'['+key+']']||''
    await rows('INSERT INTO settings(key_name,key_value) VALUES (?,?) ON DUPLICATE KEY UPDATE key_value=VALUES(key_value)',['product_demo_'+id,JSON.stringify(demo)])
    return res.redirect(303,'/admin/demos.php?id='+id)
  }
  if(op==='staff-category'&&await current(req,true)){
    const name=String(b.name||'').trim()
    if(b.action==='add'&&name)await rows('INSERT INTO categories(name) VALUES (?)',[name])
    else if(b.action==='edit'&&name)await rows('UPDATE categories SET name=? WHERE id=?',[name,b.id])
    else if(b.action==='delete')await rows('DELETE FROM categories WHERE id=?',[b.id])
    return res.redirect(303,'/admin/categories.php')
  }
  const u=await current(req)
  if(!u||op!=='account-action')return res.status(403).end()
  if(u.role==='seller'&&b.save_payout){
    await rows('UPDATE users SET payout_upi=?,payout_note=? WHERE id=?',[b.payout_upi,b.payout_note,u.id])
    return res.redirect(303,'/dashboard.php?tab=earnings')
  }
  if(u.role==='seller'&&b.request_withdraw){
    const amount=Number(b.withdraw_amount)
    const accepted=await transaction(async q=>{
      await q('SELECT id FROM users WHERE id=? FOR UPDATE',[u.id])
      const [r]=await q("SELECT SUM(seller_amount) balance FROM seller_earnings WHERE seller_id=? AND payout_status='unpaid'",[u.id])
      if(!Number.isFinite(amount)||amount<50||amount>r.balance||(await q("SELECT id FROM withdraw_requests WHERE user_id=? AND status='pending'",[u.id])).length)return false
      await q('INSERT INTO withdraw_requests(user_id,amount,note) VALUES (?,?,?)',[u.id,amount,b.withdraw_note||''])
      return true
    })
    return notice(res,accepted?'Request submitted.':'Check available balance or pending request.','/dashboard.php?tab=earnings')
  }
  const [a]=await rows('SELECT password FROM users WHERE id=?',[u.id])
  const back='/dashboard.php?tab=account'
  if(!await matches(b.current_password,a.password))return notice(res,'Check your current password.',back)
  if(b.update_password&&b.new_password?.length>=8&&b.new_password===b.confirm_password){
    const next=await password(b.new_password)
    await rows('UPDATE users SET password=? WHERE id=?',[next,u.id])
    await signIn(res,{id:u.id,password:next})
  }else if(b.update_account&&emailOK(b.email)){
    await rows('UPDATE users SET email=?,phone=? WHERE id=?',[b.email,b.phone||'',u.id])
  }else return notice(res,'Check your account details.',back)
  return notice(res,'Account updated.',back)
}
