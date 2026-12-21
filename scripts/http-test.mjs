import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const password=randomBytes(24).toString('hex')
const origin='http://127.0.0.1:3288'
const child=spawn(process.execPath,['-r','./scripts/read-only.cjs','node_modules/next/dist/bin/next','start','-p','3288','-H','127.0.0.1'],{stdio:'inherit',env:{...process.env,TEST_PASSWORD:password,STORE_URL:origin,SESSION_SECRET:randomBytes(32).toString('hex')}})
const jar=new Map()
async function check(path,status=200,form){
  const headers={origin,cookie:[...jar].map(([k,v])=>k+'='+v).join('; ')}
  const r=await fetch(origin+path,{headers,redirect:'manual',...(form?{method:'POST',body:new URLSearchParams({csrf_token:jar.get('ds_nonce'),...form})}:{})})
  console.log(path.split('?')[0],r.status)
  assert.equal(r.status,status)
  for(const line of r.headers.getSetCookie()){
    const [k,v]=line.split(';')[0].split('=')
    jar.set(k,v)
  }
  return r
}
try{
  await new Promise(r=>setTimeout(r,2000))
  assert.equal(child.exitCode,null)
  for(const path of ['/','/login.php','/register.php','/search.php','/demo.php','/product.php?slug=test','/api/catalog'])await check(path)
  await check('/auth/google_callback.php',302)
  await check('/dashboard.php',307)
  await check('/api/forms/login',403,{csrf_token:'bad'})
  const email='test@example.org'
  await check('/api/forms/register',303,{name:'Test',email,password,phone:'1234567890'})
  await check('/dashboard.php')
  await check('/logout.php',303)
  await check('/api/forms/login',303,{email,password})
  await check('/wishlist.php')
  await check('/api/wishlist.php',200,{action:'toggle',product_id:1})
  await check('/checkout.php?product_id=1')
  const order=await check('/api/checkout',303,{id:1,code:'',gateway:1,amount:100,utr:'000000000001'})
  assert.match(order.headers.get('location'),/^\/success.php/)
  await check(order.headers.get('location'))
  const crypto=await check('/api/checkout',303,{id:1,code:'',gateway:2,amount:100,crypto:1})
  const address=crypto.headers.get('location')
  assert.match(address,/^\/usdt_checkout.php/)
  await check(address)
  await check('/api/usdt',303,{ref:new URL(address,origin).searchParams.get('ref'),txid:'a'.repeat(64)})
  await check('/admin/login.php')
  await check('/staff-login.php',303,{username:'staff',password})
  for(const key of ['dashboard','categories','demos','products','orders','messages','newsletter','analytics','settings','reviews','payouts','users','coupons','gateways','marketplace'])await check('/admin/'+key+'.php')
  await check('/api/listings?staff=1',303,{title:'Example',price:20,product_file_url:'https://example.org/product.zip',status:'active'})
  assert.equal((await (await check('/api/catalog')).json()).products.length,2)
  const approval=await check('/api/manage',303,{section:'orders',id:1,action:'approve'})
  assert.equal(approval.headers.get('location'),'/admin/orders.php')
  const retry=await check('/api/manage',303,{section:'orders',id:1,action:'approve'})
  assert.equal(retry.headers.get('location'),'/admin/dashboard.php')
  await check('/api/submit_review.php',303,{product_id:1,rating:5,title:'Test',body:'Review'})
  await check('/logout.php',303)
  await check('/api/forms/register',303,{name:'Seller',role:'seller',email:'seller@example.org',password,phone:'1234567890'})
  await check('/dashboard.php?tab=overview')
  await check('/dashboard.php?tab=earnings')
  await check('/dashboard.php?tab=sell')
  await check('/api/forms/contact',303,{name:'Test',email,message:'Local test'})
  await check('/api/newsletter_subscribe.php',200,{email})
  await check('/api/manage',303,{section:'settings',maintenance_mode:1})
  await check('/admin/logout.php',303)
  await check('/',503)
  await check('/api/catalog',503)
  await check('/api/checkout',503,{id:1})
}finally{child.kill()}
