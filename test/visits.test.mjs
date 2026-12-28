import test from 'node:test'
import assert from 'node:assert/strict'
import {visitorKey,recordVisit,attributeRegistration,report} from '../server/visits.mjs'

test('visitor consent and common bot filters',()=>{
  const req={cookies:{store_browser:'a'.repeat(32)},headers:{'user-agent':'Mozilla/5.0'}}
  assert.equal(visitorKey(req),null)
  req.cookies.store_metrics='yes'
  assert.match(visitorKey(req),/^[a-f0-9]{64}$/)
  for(const agent of ['Googlebot','Bingbot','HeadlessChrome','curl','']){
    req.headers['user-agent']=agent
    assert.equal(visitorKey(req),null)
  }
})
test('offline visit counters, ranges and registration attribution',async()=>{
  const calls=[]
  let visited=false
  globalThis.storePool={execute:async(sql,args)=>{
    calls.push({sql,args})
    return [visited?[{visits:1}]:[]]
  }}
  try{
    const req={cookies:{store_metrics:'yes',store_browser:'b'.repeat(32)},headers:{'user-agent':'Mozilla'}}
    await attributeRegistration(req)
    assert.equal(calls.length,2)
    for(const [type,values] of [['page',[1,0,0]],['product',[1,1,0]],['buy',[0,0,1]]]){
      await recordVisit(visitorKey(req),type)
      assert.deepEqual(calls.at(-1).args.slice(1,4),values)
    }
    visited=true
    await attributeRegistration(req)
    assert.match(calls.at(-1).sql,/registrations=registrations/)
    for(const [range,args] of [['today',[0]],['7d',[6]],['30d',[29]],['all',[]]]){
      await report(range)
      assert.deepEqual(calls.at(-1).args,args)
    }
  }finally{delete globalThis.storePool}
})
