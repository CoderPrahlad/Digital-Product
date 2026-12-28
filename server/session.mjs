import {createHash,randomBytes} from 'node:crypto'
import {rows} from './db.mjs'
export const random=()=>randomBytes(32).toString('hex')
export const digest=value=>createHash('sha256').update(value).digest('hex')
export const origin=()=>new URL(process.env.STORE_URL||(process.env.VERCEL_URL?'https://'+process.env.VERCEL_URL:'http://localhost:3000')).origin
export function cookie(res,key,value,ttl=28800){
  const old=res.getHeader('Set-Cookie')||[]
  res.setHeader('Set-Cookie',[...old,key+'='+encodeURIComponent(value)+'; Path=/; Max-Age='+ttl+'; HttpOnly; SameSite=Lax'+(process.env.NODE_ENV==='production'?'; Secure':'')])
}
export function csrf(req,res){
  if(/^[a-f0-9]{64}$/.test(req.cookies.store_csrf||''))return req.cookies.store_csrf
  const value=random()
  cookie(res,'store_csrf',value)
  return value
}
export function validOrigin(req){
  const source=req.headers.origin
  const productionDomain=process.env.VERCEL_ENV==='production'&&source==='https://coderprahlad.vercel.app'
  if(!source||!(source===origin()||source===process.env.STORE_ALIAS_ORIGIN||productionDomain))return false
  return new URL(source).host===req.headers.host
}
export function validPost(req,body){
  return req.method==='POST'&&!!req.cookies.store_csrf&&body.csrf_token===req.cookies.store_csrf&&validOrigin(req)
}
export async function identity(req,admin=false){
  const token=req.cookies[admin?'staff_session':'store_session']
  if(!token)return null
  const query=admin?'SELECT a.id,a.username FROM admins a JOIN store_sessions s ON s.admin_id=a.id':'SELECT u.id,u.name,u.role FROM users u JOIN store_sessions s ON s.user_id=u.id'
  return (await rows(query+' WHERE s.token=? AND s.expires>UTC_TIMESTAMP()',[digest(token)]))[0]||null
}
// Expiry is checked on every read. Sweep old rows periodically per worker.
const lastSweep=new Map()
async function sweep(table,sql){
  const now=Date.now()
  if(now-(lastSweep.get(table)||0)<60000)return
  lastSweep.set(table,now)
  try{await rows(sql)}catch{console.error('Cleanup failed',table)}
}
export async function session(req,res,id,admin=false){
  const key=admin?'staff_session':'store_session'
  if(req.cookies[key])await rows('DELETE FROM store_sessions WHERE token=?',[digest(req.cookies[key])])
  if(!id)return cookie(res,key,'',0)
  const token=random()
  await Promise.all([
    sweep('sessions','DELETE FROM store_sessions WHERE expires<=UTC_TIMESTAMP() LIMIT 100'),
    rows('INSERT INTO store_sessions(token,user_id,admin_id,expires) VALUES(?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 8 HOUR))',[digest(token),admin?null:id,admin?id:null])
  ])
  cookie(res,key,token)
  cookie(res,'store_csrf',random())
}
export async function limited(req,scope,max=8){
  const ip=process.env.VERCEL?req.headers['x-real-ip']:req.socket.remoteAddress
  const key=digest(scope+'|'+ip)
  await Promise.all([
    sweep('attempts','DELETE FROM rate_limit_attempts WHERE attempted_at<NOW()-INTERVAL 2 DAY LIMIT 50'),
    rows('INSERT INTO rate_limit_attempts(identifier,attempted_at) VALUES(?,NOW())',[key])
  ])
  const [r]=await rows('SELECT COUNT(*) n FROM rate_limit_attempts WHERE identifier=? AND attempted_at>NOW()-INTERVAL 15 MINUTE',[key])
  return r.n>max
}
export function redirect(res,path,message){
  if(message)cookie(res,'notice',message,60)
  res.redirect(303,path)
}
