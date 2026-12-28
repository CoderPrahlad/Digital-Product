import test from 'node:test'
import assert from 'node:assert/strict'
import {authorized,credit,review} from '../server/upi.mjs'

const key='a'.repeat(64)
const now=Date.now()
const alert={packageName:'com.phonepe.app',postedAt:new Date(now).toISOString(),title:'Payment received',text:'₹1,099.50 from A. UTR: 123456789012'}
const order={submitted:now,amount:1099.50,utr_number:'123456789012'}
test('relay requires configured bearer token',()=>{
  assert.ok(authorized('Bearer '+key,key))
  assert.ok(!authorized('Bearer '+key,undefined))
  assert.ok(!authorized('Bearer '+key+'x',key))
})
test('identical deliveries share an ID and match exact UTR and paise',()=>{
  const event=credit(alert)
  assert.equal(event.id,credit(alert).id)
  assert.equal(event.paise,109950)
  assert.match(review(order,[event]),/UTR match/)
  assert.equal(review({...order,amount:1099},[event]),'No match')
  assert.equal(review({...order,submitted:now+1800001},[event]),'No match')
  assert.equal(review({...order,utr_number:'000000000000'},[event]),'UTR mismatch')
})
test('amount alone is unverified',()=>{
  const event=credit({package:'com.google.android.apps.nbu.paisa.user',post_time:alert.postedAt,text:'A paid you Rs. 1099.50'})
  assert.match(review(order,[event]),/unverified/)
})
test('ignore stale, unrelated and ambiguous alerts',()=>{
  assert.equal(credit(alert,now+1900000),undefined)
  assert.equal(credit({...alert,packageName:'other'}),undefined)
  for(const text of ['You paid ₹12','Received request for ₹12','Received ₹12.345','Received ₹12 and ₹13','Refund credited ₹12'])
    assert.equal(credit({...alert,title:'',text}),undefined)
})
