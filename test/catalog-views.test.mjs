import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../server/catalog.mjs'

test('catalog fetches only the metadata needed by each view',async t=>{
  const previous=globalThis.storePool
  t.after(()=>{globalThis.storePool=previous})
  const calls=[]
  globalThis.storePool={async execute(sql,args){
    calls.push({sql,args})
    if(sql.includes('FROM categories c JOIN'))return [[{id:2,count:1}]]
    if(sql.includes('FROM orders'))return [[{total:1,sold:101}]]
    return [[{id:1,category_id:2,features:'a\n\nb\nc\nd',offer_ends_at:'2030-01-01 12:00:00'}]]
  }}
  const home=await catalog({cat:'2'},'home')
  assert.equal(calls.length,2)
  assert.deepEqual(calls[0].args,[2])
  assert.equal(home.stats.sold,101)
  assert.equal(home.products[0].features,'a\nb\nc')
  assert.equal(home.products[0].end,Date.parse('2030-01-01T12:00:00+05:30'))
  calls.length=0
  const search=await catalog({q:'book'},'search')
  assert.equal(calls.length,2)
  assert.equal(search.categories[0].count,1)
  assert.equal(search.f.q,'book')
  assert.deepEqual(search.products,home.products)
  const api=await catalog({})
  assert.equal(api.stats.total,1)
  assert.equal(api.categories.length,1)
  assert.equal(api.products[0].category_id,2)
})
