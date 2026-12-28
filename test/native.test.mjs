import {afterLogin} from '../server/auth.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {price} from '../server/commerce.mjs'
import {validPost} from '../server/session.mjs'
import {matches} from '../server/auth.mjs'
import {hash} from '@node-rs/argon2'
import bcrypt from 'bcryptjs'

test('checkout enforces coupon eligibility and minimum price',()=>{
  const c={value:20,active:1,type:'percent',min_order:100,max_uses:1,used_count:0}
  assert.equal(price(150,c),120)
  assert.equal(price(150,{...c,type:'fixed',value:200}),1)
  for(const patch of [{expired:true},{active:0},{used_count:1},{min_order:151}])assert.throws(()=>price(150,{...c,...patch}))
})
test('form actions require a matching origin and CSRF token',()=>{
  const req={method:'POST',cookies:{store_csrf:'ok'},headers:{origin:'http://localhost:3000',host:'localhost:3000'}}
  const alias=process.env.STORE_ALIAS_ORIGIN
  const old=process.env.STORE_URL
  process.env.STORE_URL=req.headers.origin
  try{
    assert.ok(validPost(req,{csrf_token:'ok'}))
    assert.ok(!validPost(req,{csrf_token:'wrong'}))
    process.env.STORE_ALIAS_ORIGIN='https://alias.example.com'
    req.headers.origin=process.env.STORE_ALIAS_ORIGIN
    assert.ok(!validPost(req,{csrf_token:'ok'}))
    req.headers.host='alias.example.com'
    assert.ok(validPost(req,{csrf_token:'ok'}))
    assert.ok(!validPost(req,{csrf_token:'wrong'}))
    req.headers.host='example.invalid'
    req.headers.origin='https://example.invalid'
    assert.ok(!validPost(req,{csrf_token:'ok'}))
  }finally{if(alias===undefined)delete process.env.STORE_ALIAS_ORIGIN;else process.env.STORE_ALIAS_ORIGIN=alias
    if(old===undefined)delete process.env.STORE_URL;else process.env.STORE_URL=old}
})
test('production storefront accepts its own admin form with matching host and CSRF',()=>{
  const old=process.env.VERCEL_ENV
  process.env.VERCEL_ENV='production'
  try{
    const req={method:'POST',headers:{origin:'https://coderprahlad.vercel.app',host:'coderprahlad.vercel.app'},cookies:{store_csrf:'ok'}}
    assert.ok(validPost(req,{csrf_token:'ok'}))
    assert.ok(!validPost(req,{csrf_token:'wrong'}))
    req.headers.host='example.invalid'
    assert.ok(!validPost(req,{csrf_token:'ok'}))
  }finally{
    if(old===undefined)delete process.env.VERCEL_ENV
    else process.env.VERCEL_ENV=old
  }
})
test('supports existing Argon2id and PHP bcrypt accounts',async()=>{
  for(const encoded of [await hash('sample password'),(await bcrypt.hash('sample password',5)).replace('$2b$','$2y$')]){
    assert.ok(await matches('sample password',encoded))
    assert.ok(!await matches('different',encoded))
  }
})

test('buyer returns to shopping while explicit destinations and seller dashboard are preserved',()=>{
  assert.equal(afterLogin('buyer'),'/')
  assert.equal(afterLogin('buyer','product.php?slug=sample'),'/product.php?slug=sample')
  assert.equal(afterLogin('buyer','checkout.php?product_id=1'),'/checkout.php?product_id=1')
  assert.equal(afterLogin('buyer','//example.org'),'/')
  assert.equal(afterLogin('seller'),'/dashboard.php?tab=overview')
})
