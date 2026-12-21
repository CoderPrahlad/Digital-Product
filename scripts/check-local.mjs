import assert from 'node:assert/strict'
import {randomUUID,createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {rows} from '../server/db.mjs'
const base='http://127.0.0.1:3000'
let cookie=''
async function visit(path,form){
  const response=await fetch(base+path,{redirect:'manual',headers:{cookie},...(form?{method:'POST',body:new URLSearchParams(form)}:{})})
  for(const v of response.headers.getSetCookie())if(v.startsWith('DEVSTOREREACT='))cookie=v.split(';')[0]
  const html=await response.text()
  const data=html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/)
  assert.ok(response.status<400,path+' '+response.status)
  return {location:response.headers.get('location'),props:data?JSON.parse(data[1]).props.pageProps:null}
}
try{
  assert.equal((await rows("SELECT DATABASE() db"))[0].db,'devstore_react')
  for(const path of ['/','/demo.php','/search.php','/product.php?slug=femklm-a5bfae','/login.php','/register.php','/contact.php','/forgot_password.php'])assert.ok((await visit(path)).props.site,path)
  assert.ok((await visit('/dashboard.php')).location?.includes('login.php'))
  assert.ok((await visit('/admin/dashboard.php')).location?.includes('login.php'))
  console.log('Public pages and guest redirects OK')
  for (const role of ['buyer','seller','admin']){
    cookie=''
    const user='qa'+randomUUID().slice(0,8),email=user+'@example.invalid',password=randomUUID()
    const hash=execFileSync(process.env.PHP_BIN||'C:/xampp/php/php.exe',['-r','echo password_hash(stream_get_contents(STDIN),PASSWORD_ARGON2ID);'],{input:password,encoding:'utf8'})
    const admin=role==='admin'
    const fixture=admin?await rows('INSERT INTO admins (username,password) VALUES (?,?)',[user,hash]):await rows('INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)',[user,email,hash,role])
    try{
      const {props}=await visit(admin?'/admin/login.php':'/login.php')
      const old=cookie
      const login=await visit(admin?'/staff-login.php':'/api/forms/login',{csrf_token:props.site.csrf,password,...(admin?{username:user,action:'login'}:{email})})
      assert.ok(login.location&&!login.location.includes('login.php'),role+' login failed')
      assert.ok(cookie&&cookie!==old,'session rotation')
      const paths=admin?['/admin/dashboard.php','/admin/categories.php','/admin/demos.php?id=-1','/admin/products.php']:['/dashboard.php','/dashboard.php?tab=account','/dashboard.php?tab=referral',...(role==='seller'?['/dashboard.php?tab=earnings','/dashboard.php?tab=sell','/dashboard.php?tab=listings']:['/wishlist.php'])]
      for(const path of paths){
        const {props}=await visit(path)
        assert.ok(props && (admin?props.site.admin:props.site.role===role),role+' '+path)
        assert.ok(!JSON.stringify(props).includes(hash))
      }
      if(!admin)assert.ok((await visit('/admin/dashboard.php')).location?.includes('login.php'))
      await visit(admin?'/admin/logout.php':'/logout.php')
      if(role==='buyer'){
        const token=randomUUID(),replacement=randomUUID()
        await rows("INSERT INTO password_resets (email,token_hash,expires_at) VALUES (?,?,DATE_ADD(NOW(),INTERVAL 1 DAY))",[email,createHash('sha256').update(token).digest('hex')])
        const url='/reset_password.php?'+new URLSearchParams({email,token})
        const reset=await visit(url)
        assert.ok(reset.props.data.token===token)
        const result=await visit('/api/forms/reset_password',{csrf_token:reset.props.site.csrf,email,token,password:replacement,confirm_password:replacement})
        assert.ok(result.location?.includes('login.php'))
        assert.ok(!(await visit(url)).props.data.token)
        const after=await visit('/login.php')
        const fresh=await visit('/api/forms/login',{csrf_token:after.props.site.csrf,email,password:replacement})
        assert.ok(fresh.location&&!fresh.location.includes('login.php'))
        assert.ok((await visit('/dashboard.php')).props.site.role==='buyer')
        await visit('/logout.php')
        console.log('Password reset, single use and re-login OK')
      }
      console.log(role,'login, session rotation and',paths.length,'views OK')
    }finally{
      if(admin)await rows('DELETE FROM admins WHERE id=? AND username=?',[fixture.insertId,user])
      else {
        await rows('DELETE FROM password_resets WHERE email=?',[email])
        await rows('DELETE FROM users WHERE id=? AND email=?',[fixture.insertId,email])
      }
    }
  }
}finally{await globalThis.storePool?.end()}