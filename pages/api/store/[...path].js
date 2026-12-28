import {notify} from '../../../server/integrations.mjs'
import {manage} from '../../../server/management.mjs'
import {rows} from '../../../server/db.mjs'
import {identity,validOrigin,validPost,session,redirect,limited,origin,random} from '../../../server/session.mjs'
import {auth,google,emailOK} from '../../../server/auth.mjs'
import {chart,staffAction} from '../../../server/staff.mjs'
import {customer} from '../../../server/customer.mjs'
import {purchase,verifyRazor,rate,gateways} from '../../../server/commerce.mjs'
import {media,download,parse} from '../../../server/storage.mjs'
import {settings} from '../../../server/context.mjs'
export const config={api:{bodyParser:false,responseLimit:false}}
async function handle(req,res){
  const [a,folder,name]=req.query.path
  const admin=await identity(req,true)
  if(req.method==='GET'){
    if(a==='admin-export'&&admin){
      const list=await rows('SELECT email,name,subscribed_at,status FROM newsletter_subscribers ORDER BY id DESC')
      const escape=value=>'"'+String(value??'').replace(/^[=+@\-\t\r]/,"'    if(a==='media')").replaceAll('"','""')+'"'
      res.setHeader('Content-Type','text/csv; charset=utf-8')
      res.setHeader('Content-Disposition','attachment; filename="subscribers.csv"')
      return res.send('Email,Name,Date,Status\r\n'+list.map(r=>Object.values(r).map(escape).join(',')).join('\r\n'))
    }
    if(a==='media')return media(req,res,folder,name)
    if(a==='download')return download(req,res)
    if(a==='auth-google_callback')return google(req,res)
    if(a==='get_usdt_rate')return res.json({rate:await rate()})
    if(a==='admin-dashboard_chart'&&admin)return res.json(await chart(req.query))
    if(a==='admin-download_file'&&admin){
      const [p]=await rows('SELECT file_path FROM products WHERE id=?',[req.query.id||req.query.pid||0])
      if(/^https:\/\//i.test(p?.file_path))return res.redirect(302,p.file_path)
      return media(req,res,'secure_downloads',p?.file_path)
    }
    if(a==='logout'||a==='admin-logout'){
      await session(req,res,null,a==='admin-logout')
      return redirect(res,'/')
    }
    if(a==='unsubscribe'){
      if(!req.query.token)return res.status(400).end()
      await rows("UPDATE newsletter_subscribers SET status='unsubscribed' WHERE BINARY token=?",[req.query.token])
      return res.send('Unsubscribed.')
    }
    if(a==='sitemap'){
      const products=await rows("SELECT slug FROM products WHERE status='active' AND price>0")
      const urls=['/','/demo.php','/contact.php','/search.php',...products.map(p=>'/product.php?slug='+encodeURIComponent(p.slug))]
      res.setHeader('Content-Type','application/xml')
      return res.send('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(path=>'<url><loc>'+origin()+path+'</loc></url>').join('')+'</urlset>')
    }
    if(a==='pay-watchpays_webhook')return redirect(res,'/dashboard.php')
    return res.status(404).end()
  }
  if(req.method!=='POST')return res.status(405).end()
  if(a==='pay-watchpays_webhook')return res.status(202).json({status:'manual verification required'})
  if(!validOrigin(req))return res.status(403).end()
  return parse(req,async(b,files)=>{
    if(a==='newsletter_subscribe'){
      if(!emailOK(b.email)||await limited(req,a))return res.json({ok:false,msg:'Check email or try again later.'})
      await rows("INSERT INTO newsletter_subscribers(email,token,status) VALUES(?,?,'active') ON DUPLICATE KEY UPDATE status='active',subscribed_at=NOW()",[b.email,random()])
      return res.json({ok:true,msg:'Subscribed.'})
    }
    if(!validPost(req,b))return res.status(403).json({ok:false,msg:'Refresh and retry.'})
    if(a==='staff-login')return auth(req,res,a,b)
    if(a.startsWith('staff-')||a.startsWith('admin-')){
      if(!admin)return res.status(403).end()
      if(a==='admin-manage')return manage(res,b)
      return staffAction(req,res,a,b,files)
    }
    const user=await identity(req)
    if(!user)return res.status(401).json({ok:false,msg:'Please sign in.'})
    if(!admin&&(await settings()).maintenance_mode==='1')return res.status(503).end()
    if(['verify','verify_payment'].includes(a)){
      if(!b.ref&&b.razorpay_order_id)b.ref=(await rows('SELECT order_ref FROM orders WHERE user_id=? AND razorpay_order_id=?',[user.id,b.razorpay_order_id]))[0]?.order_ref
      if(!b.ref)return res.status(400).json({ok:false})
      const ok=await verifyRazor(user,b)
      if(a==='verify_payment'&&ok)return redirect(res,'/success.php?ref='+encodeURIComponent(b.ref))
      return res.json({ok})
    }
    if(a==='submit_usdt'){
      if(!/^[a-zA-Z0-9_-]{6,128}$/.test(b.txid||''))return res.status(400).end()
      const r=await rows("UPDATE orders SET utr_number=? WHERE order_ref=? AND user_id=? AND status='pending' AND payment_method='usdt' AND COALESCE(utr_number,'')=''",[b.txid,b.order_ref,user.id])
      if(!r.affectedRows)return res.status(409).end()
      await notify(b.order_ref)
      return redirect(res,'/success.php?ref='+encodeURIComponent(b.order_ref)+'&wa=1')
    }
    if(['purchase','validate_coupon','create_razorpay_order','create_watchpays_order','create_usdt_order','submit_manual','submit_usdt'].includes(a)){
      if(await limited(req,'checkout:'+user.id,30))return res.status(429).json({ok:false,msg:'Try again later.'})
      if(a==='validate_coupon')b.preview='1'
      if(a==='purchase'||b.preview)return res.json(await purchase(user,b,files))
      const type=({create_razorpay_order:'razorpay',create_watchpays_order:'watchpays',create_usdt_order:'crypto',submit_manual:'upi'})[a]
      const gateway=(await gateways()).find(g=>g.type===type&&(!+b.gateway_id||+b.gateway_id===g.id))
      if(!gateway)return res.status(400).json({ok:false})
      if(+b.coupon_id)b.code=(await rows('SELECT code FROM coupons WHERE id=?',[b.coupon_id]))[0]?.code
      const {amount}=await purchase(user,{...b,preview:true},files)
      const result=await purchase(user,{...b,gateway:gateway.id,amount,utr:b.utr_number},files,type==='crypto')
      if(type==='upi')return redirect(res,'/success.php?ref='+result.ref+'&wa=1')
      if(type==='crypto')return redirect(res,'/usdt_checkout.php?ref='+result.ref)
      return res.json({...result,payment_url:result.url,order_ref:result.ref})
    }
    return customer(req,res,user,a,b,files)
  })
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store')
  try{await handle(req,res)}catch(e){
    console.error('Store request failed',e.code||e.name)
    if(!res.headersSent)res.status(e.httpCode===413?413:400).json({ok:false,msg:'Request failed. Check the details and retry.'})
    else res.end()
  }
}
