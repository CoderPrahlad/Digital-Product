import test from 'node:test'
import assert from 'node:assert/strict'
import {filters,offerEnd} from '../server/catalog.mjs'

test('category and sort options stay independent',()=>{
  assert.deepEqual(filters({cat:'7',q:'  dashboard  ',sort:'price_low',price:'under2k'}),
    {cat:7,q:'dashboard',sort:'price_low',price:'under2k'})
})
test('unknown filters use safe defaults',()=>{
  assert.deepEqual(filters({cat:'-10',sort:'constructor',price:'unknown',q:['a','b']}),
    {cat:0,sort:'relevance',price:'',q:''})
})
test('local offer deadlines use India time',()=>{
  assert.equal(offerEnd({offer_ends_at:'2026-12-20 12:30:00'}),Date.UTC(2026,11,20,7))
})
test('fallback timer is stable and within six hours',()=>{
  const p={id:7},now=Date.UTC(2026,11,20,7),end=offerEnd(p,now)
  assert.ok(end>now&&end<=now+21600000)
  assert.equal(offerEnd(p,now+1),end)
})
