// Isolated local HTTP test. All writable tables are session-scoped shadows.
const mysql=require('mysql2/promise')
const ready=(async()=>{
  const db=await mysql.createConnection({host:'127.0.0.1',user:'root',database:'devstore_react',dateStrings:true,decimalNumbers:true})
  for(const t of ['users','admins','login_attempts','orders','wishlist','categories','seller_earnings','wallet_transactions','withdraw_requests','referral_commissions','newsletter_subscribers','reviews','messages','payment_gateways','products','product_images','settings','coupons']){
    await db.query('CREATE TEMPORARY TABLE tmp_'+t+' LIKE devstore_react.'+t)
    await db.query('CREATE TEMPORARY TABLE '+t+' LIKE tmp_'+t)
  }

  await db.query("INSERT INTO products(title,slug,price,file_path) VALUES ('Test','test',100,'https://example.org/test.zip')")
  await db.query("INSERT INTO payment_gateways(type,name,upi_id,enabled) VALUES ('upi','Test','demo@example',1)")
  await db.execute("INSERT INTO admins(username,password) VALUES ('staff',?)",[await require('@node-rs/argon2').hash(process.env.TEST_PASSWORD)])
  await db.query("INSERT INTO settings(key_name,key_value) VALUES ('google_client_id','test'),('google_client_secret','test')")
  await db.query("INSERT INTO payment_gateways(type,name,upi_id,upi_name,enabled) VALUES ('crypto','USDT','example','test',1)")
  return db
})()
globalThis.storePool={
  async execute(sql,args){return (await ready).execute(sql,args)},
  async getConnection(){const db=await ready;db.release=()=>{};return db}
}

const originalFetch=globalThis.fetch
globalThis.fetch=(url,...args)=>String(url).startsWith('https://api.coingecko.com/')?Promise.resolve(Response.json({tether:{inr:100}})):originalFetch(url,...args)
