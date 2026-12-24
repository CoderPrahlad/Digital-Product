import test from 'node:test'
import assert from 'node:assert/strict'
import {paymentText} from '../server/payment-alert.mjs'
import {paymentAlert,validReview} from '../server/integrations.mjs'

const order={order_ref:'DS123',user_id:4,role:'seller',name:'Test',title:'Sample\nRef: fake',amount:49.5,utr_number:'012345678901',payment_method:'upi_manual'}
test('seller UPI payment includes exact ref, UTR and review actions',async()=>{
  const text=await paymentText('DS123',async()=>[order])
  assert.match(text,/Ref: DS123\nUTR: 012345678901\nAmount: ₹49\.50/)
  assert.match(text,/Buyer: Test \(#4, seller\)/)
  assert.doesNotMatch(text,/\nRef: fake/)
  const alert=paymentAlert('DS123','1','https://example.com',text)
  assert.equal(alert.text,text)
  const buttons=alert.reply_markup.inline_keyboard[0]
  assert.deepEqual(buttons.map(b=>b.text),['Accept','Reject'])
  for(const b of buttons)assert.ok(validReview(new URL(b.url).searchParams.get('review')))
})
test('crypto payment shows complete TXID and network',async()=>{
  const tx='a'.repeat(64)
  const text=await paymentText('DS123',async()=>[{...order,payment_method:'usdt',utr_number:tx,crypto_amount:'0.55',crypto_network:'TRC20'}])
  assert.ok(text.includes('TXID: '+tx))
  assert.ok(text.includes('0.55 USDT • TRC20'))
  assert.equal(await paymentText('missing',async()=>[]),null)
})
