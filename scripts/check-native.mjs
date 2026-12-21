import {rows} from '../server/db.mjs'
import {hash} from '@node-rs/argon2'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
import {setTimeout as sleep} from 'node:timers/promises'
const db='store_test_'+randomUUID().replaceAll('-','')
const base='http://127.0.0.1:31671'
const cookies=new Map()
let server,created=false,conn
async function visit(path,body,status){
  const cookie=Array.from(cookies,([k,v])=>k+'='+v).join('; ')
  const r=await fetch(base+path,{redirect:'manual',headers:{cookie,origin:base},...(body?{method:'POST',body:body instanceof FormData?body:new URLSearchParams({csrf_token:cookies.get('store_csrf'),...body})}:{})})
  for(const line of r.headers.getSetCookie()){
    const [k,v]=line.split(';')[0].split('=')
    cookies.set(k,v)
  }
  if(path==='/api/forms/login'||path==='/api/forms/register')assert.equal(r.headers.get('location'),body.next?'/'+body.next:body.role==='seller'?'/dashboard.php':'/')
  const text=await r.text()
  assert.equal(r.status,status??(body?303:200),path+' '+r.status)
  return text
}
try{
  assert.equal(process.env.NODE_ENV==='production'||!!process.env.VERCEL,false)
  assert.equal(process.env.DB_HOST,'127.0.0.1')
  assert.equal(process.env.DB_NAME,'mysql')
  await rows('SELECT 1')
  conn=await globalThis.storePool.getConnection()
  assert.ok(['localhost','127.0.0.1'].includes(conn.config.host))
  await conn.query('CREATE DATABASE '+db+' CHARACTER SET utf8mb4')
  created=true
  await conn.query('USE '+db)
  for(const file of ['schema.sql','migration.sql']){
    for(const sql of readFileSync(file,'utf8').split(';'))if(sql.trim())await conn.query(sql.trim())
  }
  const password=randomUUID()
  await conn.execute('INSERT INTO admins(username,password) VALUES(?,?)',['qa',await hash(password)])
  await conn.query("INSERT INTO products(title,slug,price,file_path) VALUES('Sample','sample',199,'https://example.invalid/sample.zip')")
  await conn.query("INSERT INTO payment_gateways(name,type,upi_id,enabled) VALUES('Sample','upi','test@example',1)")
  server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','31671'],{stdio:'inherit',windowsHide:true,env:{...process.env,STORE_URL:base,DB_NAME:db,SMTP_HOST:'',TG_BOT_TOKEN:'',USDT_TRC20_ADDRESS:'',RAZORPAY_KEY_ID:'',GOOGLE_CLIENT_ID:''}})
  await new Promise((resolve,reject)=>{
    let attempts=0
    async function check(){
      if(server.exitCode!==null||attempts++>70)return reject(Error('Start failed'))
      try{await fetch(base+'/react.css');resolve()}catch{await sleep(250);check()}
    }
    check()
  })
  for(const path of ['/','/demo.php','/search.php','/product.php?slug=sample','/login.php','/register.php','/contact.php','/forgot_password.php','/api/catalog','/admin/login.php'])await visit(path)
  await visit('/api/forms/contact',{name:'QA',email:'qa@example.invalid',message:'test'})
  assert.equal((await conn.query('SELECT COUNT(*) n FROM messages'))[0][0].n,1)
  await visit('/api/newsletter_subscribe.php',{email:'qa@example.invalid'},200)
  console.log('Public routes OK')
  const email='qa@example.invalid'
  await visit('/api/forms/register',{email,name:'Test',password,phone:'1234567890',role:'buyer'})
  await visit('/dashboard.php')
  await visit('/api/wishlist.php',{product_id:'1',csrf_token:'bad'},403)
  assert.ok(JSON.parse(await visit('/api/wishlist.php',{product_id:'1'},200)).in_wishlist)
  await visit('/wishlist.php')
  await visit('/checkout.php?product_id=1')
  const order=new FormData()
  for(const [k,v] of Object.entries({csrf_token:cookies.get('store_csrf'),product_id:1,gateway:1,amount:199,utr:'123456789'}))order.set(k,v)
  const {ref}=JSON.parse(await visit('/api/store/purchase',order,200))
  assert.ok(ref)
  await visit('/success.php?ref='+ref)
  await visit('/admin/manage.php',{section:'orders',action:'approve',order_ref:ref},403)
  console.log('Buyer, CSRF, wishlist, checkout and admin isolation OK')
  await visit('/staff-login.php',{username:'qa',password})
  for(const path of ['dashboard','products','categories','demos','orders','analytics','user_view','users','newsletter','messages','reviews','settings','coupons','payouts','marketplace','gateways'])await visit('/admin/'+path+'.php')
  await visit('/admin/dashboard_chart.php?type=sales&month=1&year=2026')
  await visit('/admin/user_view.php?id=1')
  await visit('/admin/manage.php',{section:'coupons',action:'save',code:'SAMPLE',type:'percent',value:10})
  const quote=JSON.parse(await visit('/api/validate_coupon.php',{code:'SAMPLE',product_id:'1'},200))
  assert.equal(quote.final_amount,179.1)
  await visit('/staff-category.php',{action:'add',name:'Test'})
  await visit('/admin/manage.php',{section:'orders',action:'approve',order_ref:ref})
  const [[paid]]=await conn.query('SELECT status,download_token FROM orders WHERE order_ref=?',[ref])
  assert.equal(paid.status,'paid')
  await visit('/download.php?ref='+ref+'&token=invalid',null,404)
  await visit('/download.php?ref='+ref+'&token='+paid.download_token,null,302)
  await visit('/api/submit_review.php',{product_id:'1',order_id:'1',rating:'5',body:'Test'})
  await visit('/staff-product.php',{delete:'1'})
  assert.equal((await conn.query("SELECT status FROM products WHERE id=1"))[0][0].status,'inactive')
  assert.equal(JSON.parse(await visit('/api/catalog')).products.length,0)
  assert.equal((await conn.query("SELECT COUNT(*) n FROM orders WHERE product_id=1"))[0][0].n,1)
  await visit('/download.php?ref='+ref+'&token='+paid.download_token,null,302)
  await visit('/admin/products.php')
  await visit('/logout.php',null,303)
  await visit('/api/forms/login',{email,password,next:'product.php?slug=sample'})
  await visit('/logout.php',null,303)
  await visit('/api/forms/login',{email,password})
  await visit('/dashboard.php')
  await visit('/logout.php',null,303)
  await visit('/admin/logout.php',null,303)
  await visit('/api/forms/register',{email:'seller@example.invalid',name:'Seller',password,phone:'1234567890',role:'seller'})
  await visit('/dashboard.php?tab=sell')
  await visit('/dashboard.php?tab=earnings')
  await visit('/account-action.php',{save_payout:1,payout_upi:'qa@example'})
  assert.equal((await conn.query("SELECT payout_upi FROM users WHERE role='seller'"))[0][0].payout_upi,'qa@example')
  console.log('Seller dashboard and payout profile OK')
  console.log('Admin, order approval, downloads, reviews and login OK')
}finally{
  server?.kill()
  if(created)await conn.query('DROP DATABASE '+db)
  conn?.release()
  await globalThis.storePool?.end()
}
