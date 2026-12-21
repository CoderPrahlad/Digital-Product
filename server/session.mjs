import {randomBytes,createHash} from 'node:crypto'
import {serialize} from 'cookie'
import {SignJWT,jwtVerify} from 'jose'
import {rows} from './db.mjs'

export const random=()=>randomBytes(32).toString('hex')
export const digest=value=>createHash('sha256').update(value).digest('hex')
export const origin=()=>new URL(process.env.STORE_URL||process.env.SITE_URL||(process.env.VERCEL_PROJECT_PRODUCTION_URL?'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL:'http://127.0.0.1:3000')).origin
export function cookie(res,name,value,maxAge=86400){
  const previous=res.getHeader('Set-Cookie')||[]
  res.setHeader('Set-Cookie',[].concat(previous,serialize(name,value,{httpOnly:true,secure:process.env.VERCEL==='1'||origin().startsWith('https:'),sameSite:'lax',path:'/',maxAge})))
}
export function csrf(req,res){
  const token=req.cookies?.ds_nonce
  if(/^[a-f0-9]{64}$/.test(token||''))return token
  const fresh=random()
  cookie(res,'ds_nonce',fresh)
  return fresh
}
export function valid(req){
  return req.method==='POST' && req.headers.origin===origin() &&
    !!req.cookies.ds_nonce && req.cookies.ds_nonce===req.body?.csrf_token
}
function key(){
  if(!process.env.SESSION_SECRET||process.env.SESSION_SECRET.length<32)throw Error('Set SESSION_SECRET')
  return new TextEncoder().encode(process.env.SESSION_SECRET)
}
export async function signIn(res,user,staff=false){
  const token=await new SignJWT({id:user.id,staff,version:digest(user.password)})
    .setProtectedHeader({alg:'HS256'}).setIssuedAt().setExpirationTime('12h').sign(key())
  cookie(res,staff?'ds_admin':'ds_user',token,43200)
  cookie(res,'ds_nonce',random())
}
export async function current(req,staff=false){
  const token=req.cookies?.[staff?'ds_admin':'ds_user']
  if(!token)return null
  let claims
  try{claims=(await jwtVerify(token,key(),{algorithms:['HS256']})).payload}catch{return null}
  if(claims.staff!==staff)return null
  const [u]=await rows(staff?'SELECT id,username,password FROM admins WHERE id=?':'SELECT id,name,email,role,password FROM users WHERE id=?',[claims.id])
  if(!u||claims.version!==digest(u.password))return null
  delete u.password
  return u
}
export function notice(res,msg,url){
  cookie(res,'ds_message',msg,90)
  res.redirect(303,url)
}
