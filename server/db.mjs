import {readFileSync} from 'node:fs'
import mysql from 'mysql2/promise'

function connect(){
  const values = {}
  const keys = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASS']
  if (!process.env.VERCEL && keys.some(key => process.env[key] === undefined)) {
    const file = readFileSync('backend/config/.env', 'utf8')
    for (const line of file.split(/\r?\n/)) {
      const match = line.match(/^(DB_[A-Z]+)\s*=\s*(.*)$/)
      if (!match) continue
      const [, key, raw] = match
      values[key] = raw.startsWith('"') ? JSON.parse(raw) : raw.replace(/^'|'$/g, '')
    }
  }
  for (const key of keys) {
    values[key] = process.env[key] ?? values[key]
    if (values[key] === undefined) throw new Error('Missing ' + key)
  }
  return mysql.createPool({host:values.DB_HOST,database:values.DB_NAME,user:values.DB_USER,
    password:values.DB_PASS,port:Number(process.env.DB_PORT||3306),ssl:process.env.DB_SSL==='true'?{rejectUnauthorized:true,...(process.env.DB_CA?{ca:process.env.DB_CA.replaceAll('\\n','\n')}:{})}:undefined,enableKeepAlive:true,keepAliveInitialDelay:10000,connectionLimit:5,dateStrings:true,charset:'utf8mb4',decimalNumbers:true})
}
export async function rows(sql,args=[]){
  const pool=globalThis.storePool??=connect()
  return (await pool.execute(sql,args))[0]
}

export async function transaction(work){
  const pool=globalThis.storePool??=connect()
  const conn=await pool.getConnection()
  try{
    await conn.beginTransaction()
    const result=await work(async(sql,args=[])=> (await conn.execute(sql,args))[0])
    await conn.commit()
    return result
  }catch(error){
    await conn.rollback()
    throw error
  }finally{conn.release()}
}

export async function nextId(q,entity){
  if(!['messages','reviews'].includes(entity))throw Error('Invalid sequence')
  await q('INSERT IGNORE INTO store_sequences(entity,last_id) VALUES(?,0)',[entity])
  await q('UPDATE store_sequences SET last_id=GREATEST(last_id,(SELECT COALESCE(MAX(id),0) FROM '+entity+'))+1 WHERE entity=?',[entity])
  return (await q('SELECT last_id FROM store_sequences WHERE entity=?',[entity]))[0].last_id
}
