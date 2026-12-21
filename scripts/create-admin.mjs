// For a new database only. Run once from a trusted terminal.
import {hash} from '@node-rs/argon2'
import {transaction} from '../server/db.mjs'
const {ADMIN_USERNAME:name,ADMIN_PASSWORD:password}=process.env
if(!name||!password||password.length<12)throw Error('Set ADMIN_USERNAME and ADMIN_PASSWORD (12+ characters) for this command.')
try{
  await transaction(async q=>{
    if((await q('SELECT id FROM admins LIMIT 1 FOR UPDATE')).length)throw Error('Admin already exists.')
    await q('INSERT INTO admins(username,password) VALUES(?,?)',[name,await hash(password)])
  })
}finally{await globalThis.storePool?.end()}
