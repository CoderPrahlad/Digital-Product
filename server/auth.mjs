import {attributeRegistration} from './visits.mjs'
import {configFor,validReview} from './integrations.mjs'
import {hash,verify} from '@node-rs/argon2'
import {compare} from 'bcryptjs'
import nodemailer from 'nodemailer'
import {rows,transaction,nextId} from './db.mjs'
import {random,digest,origin,session,limited,redirect,cookie} from './session.mjs'

export const emailOK=s=>typeof s==='string'&&s.length<=150&&/^[^@\s<>,;]+@[^@\s<>,;]+\.[^@\s<>,;]+$/.test(s)
export const passwordOK=s=>typeof s==='string'&&s.length>=8&&s.length<=256
export async function matches(pass,stored){
  if(!stored||typeof pass!=='string'||pass.length>512)return false
  if(stored.startsWith('$argon2'))return verify(stored,pass).catch(()=>false)
  return /^\$2[aby]\$/.test(stored)&&compare(pass,stored.replace('$2y$','$2b$'))
}
export async function mail(to,subject,text){
  const e=await configFor(['smtp_host','smtp_port','smtp_user','smtp_pass','mail_from','mail_from_name'])
  if(!e.SMTP_HOST||!e.MAIL_FROM)throw Error('SMTP configuration missing')
  const port=Number(e.SMTP_PORT||587)
  const smtp=nodemailer.createTransport({host:e.SMTP_HOST,port,secure:port===465,requireTLS:port!==465,auth:{user:e.SMTP_USER,pass:e.SMTP_PASS}})
  await smtp.sendMail({from:{address:e.MAIL_FROM,name:e.MAIL_FROM_NAME||''},to,subject,text,disableFileAccess:true,disableUrlAccess:true})
}
export function afterLogin(role,next){
  if(role==='seller'&&next==='dashboard.php')return '/dashboard.php?tab=overview'
  if(typeof next==='string'&&/^(?:product|checkout|usdt_checkout|wishlist|dashboard|search|demo|success)\.php(?:\?[^#\r\n]*)?$/.test(next))return '/'+next
  return role==='seller'?'/dashboard.php?tab=overview':'/'
}
export async function auth(req,res,action,b){
  const admin=action==='staff-login',review=admin&&validReview(b.review)?'?review='+b.review:'',back=admin?'/coder/login.php'+review:'/'+action+'.php'
  const email=(b.email||'').trim().toLowerCase(),pass=b.password
  const jsonContact=action==='contact'&&req.headers.accept==='application/json'
  const fail=(message,status=400)=>jsonContact?res.status(status).json({error:message}):redirect(res,back,message)
  if(await limited(req,action))return fail('Too many requests. Try again in 15 minutes.',429)
  if(action==='contact'){
    if(b.website||!b.name?.trim()||!b.message?.trim()||(email&&!emailOK(email)))return fail('Check your contact details.')
    await transaction(async q=>q('INSERT INTO messages(id,name,email,phone,subject,message) VALUES(?,?,?,?,?,?)',[await nextId(q,'messages'),b.name,email,b.phone||'',b.subject||'',b.message]))
    if(jsonContact)return res.status(201).json({sent:true})
    return redirect(res,back,'Message received.')
  }
  if(admin||action==='login'){
    const [user]=await rows(admin?'SELECT id,password FROM admins WHERE username=?':'SELECT id,password,role FROM users WHERE email=?',[admin?b.username||'':email])
    if(!user||!await matches(pass,user.password))return redirect(res,back,'Invalid login.')
    await session(req,res,user.id,admin)
    return redirect(res,admin?(review?'/coder/orders.php'+review:'/coder/dashboard.php'):afterLogin(user.role,b.next))
  }
  if(!emailOK(email))return redirect(res,back,'Please enter a valid email.')
  if(action==='forgot_password'){
    const [user]=await rows('SELECT id FROM users WHERE email=?',[email])
    if(user){
      const token=random()
      await rows('INSERT INTO password_resets(email,token_hash,expires_at) VALUES(?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 360 MINUTE))',[email,digest(token)])
      const url=origin()+'/reset_password.php?'+new URLSearchParams({email,token})
      try{await mail(email,'Reset your password','Open this link within 30 minutes: '+url)}catch{console.error('Password reset email unavailable')}
    }
    return redirect(res,'/login.php','If the account exists, a reset link has been sent.')
  }
  if(!passwordOK(pass))return redirect(res,back,'Choose a password with 8–256 characters.')
  if(action==='register'){
    if(!b.name?.trim()||!b.phone?.trim())return redirect(res,back,'Enter your name and phone.')
    const [ref]=b.ref?await rows('SELECT id FROM users WHERE referral_code=?',[b.ref]):[]
    const result=await rows('INSERT INTO users(name,email,phone,password,role,referred_by,referral_code) VALUES(?,?,?,?,?,?,?)',[b.name,email,b.phone,await hash(pass),b.role==='seller'?'seller':'buyer',ref?.id||null,random().slice(0,10)])
    await session(req,res,result.insertId)
    await attributeRegistration(req)
    if(req.cookies.store_metrics==='yes')cookie(res,'ds_signup','email',90)
    return redirect(res,afterLogin(b.role,b.next))
  }
  if(action==='reset_password'&&pass===b.confirm_password&&b.token){
    const encoded=await hash(pass)
    const changed=await transaction(async q=>{
      const [u]=await q('SELECT id FROM users WHERE email=? FOR UPDATE',[email])
      if(!u)return false
      const result=await q('UPDATE password_resets SET used=1 WHERE email=? AND token_hash=? AND used=0 AND expires_at>DATE_ADD(UTC_TIMESTAMP(),INTERVAL 330 MINUTE)',[email,digest(b.token)])
      if(!result.affectedRows)return false
      await q('UPDATE password_resets SET used=1 WHERE email=?',[email])
      await q('UPDATE users SET password=? WHERE id=?',[encoded,u.id])
      await q('DELETE FROM store_sessions WHERE user_id=?',[u.id])
      return true
    })
    return redirect(res,'/login.php',changed?'Password updated.':'Invalid or expired link.')
  }
  return redirect(res,'/forgot_password.php','Check the password confirmation and request a new link.')
}
export async function google(req,res){
  const {GOOGLE_CLIENT_ID:client_id,GOOGLE_CLIENT_SECRET:client_secret}=await configFor(['google_client_id','google_client_secret'])
  if(!client_id||!client_secret)return res.status(404).end()
  const redirect_uri=origin()+'/auth/google_callback.php'
  if(!req.query.code){
    const state=random()
    cookie(res,'oauth_state',state,600)
    cookie(res,'oauth_next',typeof req.query.next==='string'?req.query.next.slice(0,1024):'',600)
    return redirect(res,'https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id,redirect_uri,state,response_type:'code',scope:'openid email profile'}))
  }
  if(!req.cookies.oauth_state||req.query.state!==req.cookies.oauth_state)return res.status(403).end()
  cookie(res,'oauth_state','',0)
  const token=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id,client_secret,redirect_uri,code:req.query.code,grant_type:'authorization_code'})})
  if(!token.ok)return res.status(403).end()
  const profile=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+(await token.json()).access_token}})
  const u=await profile.json()
  if(!profile.ok||u.email_verified!==true||!u.sub||!emailOK(u.email))return res.status(403).end()
  const [old]=await rows('SELECT id,google_id,role FROM users WHERE email=?',[u.email])
  if(old&&old.google_id!==u.sub)return redirect(res,'/login.php','Use your existing login method.')
  const id=old?.id||(await rows("INSERT INTO users(name,email,google_id,password,role) VALUES(?,?,?,?,'buyer')",[u.name||u.email,u.email,u.sub,await hash(random())])).insertId
  await session(req,res,id)
  if(!old)await attributeRegistration(req)
  if(!old && req.cookies.store_metrics==='yes')cookie(res,'ds_signup','google',90)
  cookie(res,'oauth_next','',0)
  redirect(res,afterLogin(old?.role,req.cookies.oauth_next))
}
