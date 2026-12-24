import test from 'node:test'
import assert from 'node:assert/strict'
import {paymentText} from '../server/payment-alert.mjs'
import {paymentAlert} from '../server/integrations.mjs'
import {decide,validWebhook,webhookSecret} from '../server/telegram-actions.mjs'

const order={order_ref:'DS123',user_id:4,role:'seller',name:'Test',title:'Sample\nRef: fake',amount:49.5,utr_number:'012345678901',payment_method:'upi_manual'}
test('seller UPI payment includes exact ref, UTR and review actions',async()=>{
  const text=await paymentText('DS123',async()=>[order])
  assert.match(text,/Ref: DS123\nUTR: 012345678901\nAmount: ₹49\.50/)
  assert.match(text,/Buyer: Test \(#4, seller\)/)
  assert.doesNotMatch(text,/\nRef: fake/)
  const alert=paymentAlert('DS'+'1'.repeat(20),'1','test-token',text)
  assert.equal(alert.text,text)
  const buttons=alert.reply_markup.inline_keyboard[0]
  assert.deepEqual(buttons.map(b=>b.text),['Accept','Reject'])
  for(const b of buttons){
    assert.ok(!b.url&&Buffer.byteLength(b.callback_data)<=64)
    let status='pending',calls=0
    const ops={rows:async()=>[{status}],fulfill:async()=>{calls++;status='paid'},reject:async()=>{calls++;status='rejected'}}
    const cb={message:{chat:{type:'private',id:1},message_id:5},from:{id:1},data:b.callback_data}
    const run=c=>decide(c,'1','test-token',ops)
    assert.equal(await run({...cb,from:{id:2}}),null)
    assert.equal(await run({...cb,data:cb.data.replace('DS1','DS2')}),null)
    assert.equal(calls,0)
    await run(cb)
    await run(cb)
    assert.equal(calls,1)
    assert.equal(status,b.text==='Accept'?'paid':'rejected')
  }
})
test('webhook requires the correct secret',()=>{
  assert.equal(validWebhook(undefined,'key'),false)
  assert.equal(validWebhook(webhookSecret('other'),'key'),false)
  assert.equal(validWebhook(webhookSecret('key'),'key'),true)
})
test('crypto payment shows complete TXID and network',async()=>{
  const tx='a'.repeat(64)
  const text=await paymentText('DS123',async()=>[{...order,payment_method:'usdt',utr_number:tx,crypto_amount:'0.55',crypto_network:'TRC20'}])
  assert.ok(text.includes('TXID: '+tx))
  assert.ok(text.includes('0.55 USDT • TRC20'))
  assert.equal(await paymentText('missing',async()=>[]),null)
})
