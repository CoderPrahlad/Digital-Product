import test from 'node:test'
import assert from 'node:assert/strict'
import {demo,listing} from '../server/listings.mjs'
import {parseDemos} from '../server/demos.mjs'

test('unpriced demos stay published while only priced active products provide purchase links',()=>{
  const item=(status,published=true,hidden=false,price=0)=>parseDemos([{
    key_name:'product_demo_42',key_value:JSON.stringify({published,health:{hidden},user:{url:'https://example.com'}})
  }],[{id:42,price,status,slug:'sample'}])[0]
  assert.equal(item('active').published,true)
  assert.equal(item('inactive',true,false,500).slug,null)
  assert.equal(item('inactive',false).published,false)
  assert.equal(item('active',true,true).status,'hidden')
  assert.equal(item('active').slug,null)
  assert.equal(item('active',true,false,500).slug,'sample')
})

test('linked products save price and user URL without an attachment',async t=>{
  const url='https://example.com/user'
  let saved
  const conn={
    beginTransaction(){},release(){},rollback(){},commit(){},
    execute(sql,args){assert.ok(!sql.includes("description=?"));saved=args;return [{affectedRows:1}]}
  }
  globalThis.storePool={getConnection:()=>conn,execute:()=>[[{key_value:JSON.stringify({user:{url}})}]]}
  t.after(()=>{delete globalThis.storePool})
  const res={getHeader(){},setHeader(){},redirect(){}}
  await listing(res,{edit_id:'42',title:'Example',price:'450',status:'active',short_desc:'Code'}, {})
  for(const value of [url,450,'active','Code',42])assert.ok(saved.includes(value))
})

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
