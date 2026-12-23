import test from 'node:test'
import assert from 'node:assert/strict'
import {checkDemos,inspectLink,publicAddress} from '../server/demo-health.mjs'
import {parseDemos,newDemoId} from '../server/demos.mjs'

test('standalone and older demos retain visibility without publishing private credentials',()=>{
  const id=newDemoId()
  assert.ok(Number.isSafeInteger(id)&&id< -1)
  const records=[id,-1,1,2].map(n=>({key_name:'product_demo_'+n,key_value:JSON.stringify({display_name:'Demo',user:{url:'https://example.org'}})}))
  const items=parseDemos(records,[{id:1,status:'active'},{id:2,status:'inactive'}])
  assert.deepEqual(items.map(i=>i.published),[true,true,true,false])
})

test('registration GET results distinguish blocked checks, redirects and broken links',async()=>{
  for(const [status,ok] of [[200,true],[405,false],[404,false],[503,false],[403,null],[429,null]]){
    assert.equal((await inspectLink('https://example.org/#/register',async()=>({status}))).ok,ok)
  }
  for(const ip of ['127.0.0.1','169.254.169.254','192.168.2.1','10.2.2.1','172.16.2.1'])assert.equal(publicAddress(ip),false)
  let calls=0
  const blocked=await inspectLink('https://example.org',async()=>{
    calls++
    return {status:302,location:'http://127.0.0.1/'}
  })
  assert.equal(calls,1)
  assert.equal(blocked.ok,null)
  assert.equal((await inspectLink('https://example.org',async()=>{throw Error('DNS')})).ok,false)
})

test('two separate failures hide, retry success restores, admin-only is skipped',async()=>{
  const original={user:{url:'https://example.org'},admin:{url:'https://example.org/admin'}}
  const row={key_name:'product_demo_-22',key_value:JSON.stringify(original)}
  const sql=async (q,args)=>{
    if(q.startsWith('SELECT'))return [row,{key_name:'product_demo_-33',key_value:JSON.stringify({admin:original.admin})}]
    assert.equal(args[2],row.key_value)
    row.key_value=args[0]
    return {affectedRows:1}
  }
  const run=(ok,day)=>checkDemos(sql,async()=>({ok,result:ok?'HTTP 200':'HTTP 405'}),Date.UTC(2026,0,day))
  assert.equal((await run(false,1)).checked,1)
  assert.equal((await run(false,1)).checked,0)
  assert.equal(JSON.parse(row.key_value).health.hidden,false)
  await run(false,2)
  assert.equal(JSON.parse(row.key_value).health.hidden,true)
  await run(true,3)
  assert.equal(JSON.parse(row.key_value).health.hidden,false)
  assert.deepEqual(JSON.parse(row.key_value).admin,original.admin)
})
