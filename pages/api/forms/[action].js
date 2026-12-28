import {unavailable} from '../../../server/context.mjs'
import {rows} from '../../../server/db.mjs'
import {settings} from '../../../server/context.mjs'
import {matches,password,emailOK,limited,referral} from '../../../server/auth.mjs'
import {valid,notice,signIn,random,origin,digest,current} from '../../../server/session.mjs'
import nodemailer from 'nodemailer'
export const config={api:{bodyParser:{sizeLimit:'32kb'}}}
export default async function form(req,res){
  if(await unavailable(req,res))return
  res.setHeader('Cache-Control','no-store')
  const action=req.query.action
  if(!valid(req))return res.status(403).end()
  const b=req.body
  if(!['login','register','forgot_password','reset_password','contact'].includes(action)||Object.values(b).some(v=>typeof v!=='string'))return res.status(400).end()
  const email=(b.email||'').trim().toLowerCase(),pass=b.password||'',name=b.name?.trim()||''
  const jsonContact=action==='contact'&&req.headers.accept==='application/json'
  const fail=msg=>jsonContact?res.status(400).json({error:msg}):notice(res,msg,'/'+action+'.php')
  if((action!=='contact'||email)&&!emailOK(email))return fail('Enter a valid email address.')
  if(await limited(action+':'+email))return fail('Try again in 15 minutes.')
  if(action==='contact'){
    if(!name||!b.message?.trim()||b.website)return fail('Please check your message.')
    await rows('INSERT INTO messages(name,email,phone,subject,message) VALUES (?,?,?,?,?)',[name,email,b.phone||'',b.subject||'',b.message])
    if(jsonContact)return res.status(201).json({sent:true})
    return notice(res,'Message received.','/contact.php')
  }
  if(await current(req))return res.redirect(303,'/dashboard.php')
  const [u]=await rows('SELECT id,password FROM users WHERE email=?',[email])
  if(action==='forgot_password'){
    const s=await settings()
    if(!s.smtp_host||!s.smtp_user||!s.smtp_pass)return fail('Email service unavailable. Please contact support.')
    if(u){
      const token=random()
      await rows('INSERT INTO password_resets(email,token_hash,expires_at,used) VALUES (?,?,UTC_TIMESTAMP()+INTERVAL 360 MINUTE,0)',[email,digest(token)])
      const port=Number(s.smtp_port||587)
      const smtp=nodemailer.createTransport({host:s.smtp_host,port,secure:port===465,requireTLS:true,auth:{user:s.smtp_user,pass:s.smtp_pass}})
      try{await smtp.sendMail({from:s.mail_from||s.smtp_user,to:email,subject:'Reset password',text:origin()+'/reset_password.php?'+new URLSearchParams({email,token})})}catch{console.error('Reset mail failed')}
    }
    return notice(res,'If your account exists, check your inbox.','/login.php')
  }
  if(action==='reset_password'){
    if(!u||pass.length<8||pass!==b.confirm_password||!b.token)return notice(res,'Check your password or request a new link.','/forgot_password.php')
    const r=await rows('UPDATE users u JOIN password_resets r ON r.email=u.email SET u.password=?,r.used=1 WHERE u.id=? AND r.token_hash=? AND r.used=0 AND r.expires_at>UTC_TIMESTAMP()+INTERVAL 330 MINUTE',[await password(pass),u.id,digest(b.token)])
    return notice(res,r.affectedRows?'Password updated.':'Invalid reset link.','/login.php')
  }
  let user=u
  if(action==='register'){
    if(u||!name||!b.phone?.trim()||pass.length<8)return fail('Check your details. Use a new email and at least 8 password characters.')
    const secret=await password(pass)
    const r=await rows('INSERT INTO users(name,email,phone,password,role,referred_by,referral_code) VALUES (?,?,?,?,?,?,?)',[name,email,b.phone,secret,b.role==='seller'?'seller':'buyer',await referral(b.ref),random().slice(0,10)])
    user={id:r.insertId,password:secret}
  }else if(!u||!await matches(pass,u.password))return fail('Invalid email or password.')
  await signIn(res,user)
  res.redirect(303,/^[a-z_]+\.php(?:\?[^\r\n]*)?$/.test(b.next)?'/'+b.next:'/dashboard.php')
}
