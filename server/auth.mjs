import bcrypt from 'bcryptjs'
import {hash,verify} from '@node-rs/argon2'
import {rows} from './db.mjs'
import {digest} from './session.mjs'
export async function matches(value,stored){
  if(!value||typeof value!=='string'||!stored)return false
  if(stored.startsWith('$argon2'))return verify(stored,value)
  return /^\$2[aby]\$/.test(stored)&&bcrypt.compare(value,stored)
}
export const password=value=>hash(value,{memoryCost:19456,timeCost:2,parallelism:1})
export const emailOK=e=>e.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)
export async function limited(id){
  const key=digest(id)
  await rows('INSERT INTO login_attempts(identifier,attempted_at) VALUES (?,NOW())',[key])
  const [r]=await rows('SELECT COUNT(*) n FROM login_attempts WHERE identifier=? AND attempted_at>NOW()-INTERVAL 15 MINUTE',[key])
  return r.n>8
}
export async function referral(code){
  if(!code)return null
  return (await rows('SELECT id FROM users WHERE referral_code=? LIMIT 1',[code]))[0]?.id??null
}
