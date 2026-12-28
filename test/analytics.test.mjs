import test from 'node:test'
import assert from 'node:assert/strict'
import {initialize,trackPage,buy,disconnect} from '../components/analytics.mjs'

test('consent, safe fields and confirmed orders without network access',()=>{
  const scripts=[],storage=new Map()
  global.document={cookie:''}
  global.location={origin:'https://example.test',search:'?email=private'}
  global.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
  const frame={document:{createElement:()=>({}),head:{appendChild:s=>scripts.push(s)}}}
  initialize(frame)
  assert.equal(scripts.length,0)
  document.cookie='store_metrics=yes'
  initialize(frame)
  initialize(frame)
  assert.equal(scripts.length,1)
  assert.equal(scripts[0].async,true)
  assert.match(scripts[0].src,/G-5R8C82925B$/)
  assert.equal(frame.dataLayer.find(a=>a[0]==='config')[2].send_page_view,false)
  const events=()=>frame.dataLayer.filter(a=>a[0]==='event')
  trackPage('product',{data:{product:{id:7,title:'private',price:'80'}},site:{signup:'google',email:'private'}})
  buy(7)
  assert.deepEqual(events().map(a=>a[1]),['page_view','view_item','sign_up','buy_now_click'])
  const order={transactionId:'opaque',product_id:7,amount:'70',status:'pending',utr_number:'private'}
  trackPage('success',{data:{order}})
  const sales=()=>events().filter(a=>a[1]==='purchase')
  assert.equal(sales().length,0)
  order.status='paid'
  trackPage('dashboard',{data:{orders:[order,{...order,transactionId:'old'}]}})
  order.status='delivered'
  trackPage('success',{data:{order}})
  assert.equal(sales().length,1)
  assert.equal(sales()[0][2].value,70)
  assert.equal(sales()[0][2].currency,'INR')
  assert.doesNotMatch(JSON.stringify(frame.dataLayer),/private/)
  const count=events().length
  document.cookie='store_metrics=no'
  buy(7)
  trackPage('home',{})
  assert.equal(events().length,count)
  disconnect()
})
