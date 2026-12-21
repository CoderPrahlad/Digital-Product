import {unavailable} from '../../server/context.mjs'
import {settings} from '../../server/context.mjs'
import {rows} from '../../server/db.mjs'
import {cookie,random,origin,signIn,notice} from '../../server/session.mjs'
import {password,referral} from '../../server/auth.mjs'
export default async function google(req,res){
  if(await unavailable(req,res))return
  res.setHeader('Cache-Control','no-store')
  const s=await settings()
  const fail=()=>notice(res,'Google login failed. Please try again.','/login.php')
  if(req.method!=='GET'||req.query.error||!s.google_client_id||!s.google_client_secret)return fail()
  const params={client_id:s.google_client_id,redirect_uri:origin()+'/auth/google_callback.php'}
  if(!req.query.code){
    const state=random()
    cookie(res,'ds_state',state,600)
    return res.redirect(302,'https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({...params,state,response_type:'code',scope:'openid email profile'}))
  }
  if(!req.cookies.ds_state||req.cookies.ds_state!==req.query.state)return fail()
  cookie(res,'ds_state','',0)
  const token=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({...params,code:req.query.code,client_secret:s.google_client_secret,grant_type:'authorization_code'})}).then(r=>r.json())
  if(!token.access_token)return fail()
  const g=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+token.access_token}}).then(r=>r.json())
  if(!g.sub||!g.email||g.email_verified!==true)return fail()
  let [u]=await rows('SELECT id,password,google_id FROM users WHERE google_id=? OR email=?',[g.sub,g.email])
  if(u&&u.google_id!==g.sub)return notice(res,'Please sign in using your existing account password.','/login.php')
  if(!u){
    const secret=await password(random())
    const r=await rows('INSERT INTO users(name,email,phone,password,google_id,avatar,referred_by,referral_code) VALUES (?,?,?,?,?,?,?,?)',[g.name||g.email,g.email,'',secret,g.sub,g.picture||'',await referral(req.cookies.ds_ref),random().slice(0,10)])
    u={id:r.insertId,password:secret}
  }
  await signIn(res,u)
  res.redirect(303,'/dashboard.php')
}
