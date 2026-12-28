import test from 'node:test'
import assert from 'node:assert/strict'
import {demo} from '../server/listings.mjs'

test('adding a demo links the active product and gallery in one transaction',async t=>{
  const writes=[]
  const conn={
    beginTransaction(){},release(){},rollback(){},
    commit(){writes.push('commit')},
    execute(sql,args){writes.push([sql,args]);return [{insertId:42}]}
  }
  globalThis.storePool={getConnection:()=>conn}
  t.after(()=>{delete globalThis.storePool})
  const res={getHeader(){},setHeader(){},redirect(){}}
  const fields={action:'add',display_name:'Example',price:'500',discount_price:'400',
    'user[url]':'https://example.com',published:'1',gallery_image_urls:'https://example.com/a.png'}
  await demo({query:{id:'0'}},res,fields,{})
  assert.match(writes[0][0],/^INSERT INTO products /)
  assert.ok(writes[0][1].includes('active'))
  assert.ok(writes[0][1].includes(500))
  assert.equal(writes[1][1][0],'product_demo_42')
  assert.deepEqual(writes[2][1],[42,fields.gallery_image_urls,0])
  assert.equal(writes[3],'commit')
})
