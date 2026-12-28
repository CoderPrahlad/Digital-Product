import test from 'node:test'
import assert from 'node:assert/strict'
import {notifyPayment,reviewTag} from '../server/telegram.mjs'

const env={TG_BOT_TOKEN:'123:dummy',TG_CHAT_ID:'123',TG_ADMIN_URL:'https://shop.example',SESSION_SECRET:'s'.repeat(32)}
const query=async()=>[{order_ref:'DS12345',payment_method:'upi_manual',amount:99.5,utr_number:'012345678901',user_id:1,name:'Test',role:'seller',title:'Sample'}]
test('private alert contains the payment details and opaque review links',async()=>{
  let payload
  const sent=await notifyPayment('DS12345',async(url,options)=>{
    payload=JSON.parse(options.body)
    return Response.json({ok:true})
  },env,query)
  assert.equal(sent,true)
  const tag=reviewTag('DS12345',env.SESSION_SECRET)
  assert.notEqual(tag,reviewTag('DS12346',env.SESSION_SECRET))
  assert.match(payload.text,/Ref: DS12345\nUTR: 012345678901\nAmount: ₹99.50/)
  assert.ok(!JSON.stringify(payload.reply_markup).includes('DS12345'))
  assert.deepEqual(payload.reply_markup.inline_keyboard[0].map(b=>b.url),
    ['approve','reject'].map(action=>env.TG_ADMIN_URL+'/admin/orders.php?review='+action+'-'+tag))
})
test('Telegram outage does not throw after checkout commits',async()=>{
  assert.equal(await notifyPayment('DS12345',async()=>{throw Error('offline')},env,query),false)
})
