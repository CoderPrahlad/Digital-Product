import {readFileSync} from 'node:fs'
import mysql from 'mysql2/promise'

function connect(){
  const values={}
  for (const line of readFileSync('backend/config/.env','utf8').split(/\r?\n/)){
    const pair=line.match(/^(DB_[A-Z]+)\s*=\s*(.*)$/)
    if(!pair)continue
    const [,key,v]=pair
    values[key]=process.env[key]??(v.startsWith('"')?JSON.parse(v):v.replace(/^'|'$/g,''))
  }
  return mysql.createPool({host:values.DB_HOST,database:values.DB_NAME,user:values.DB_USER,
    password:values.DB_PASS,connectionLimit:5,dateStrings:true,charset:'utf8mb4',decimalNumbers:true})
}
export async function rows(sql,args=[]){
  const pool=globalThis.storePool??=connect()
  return (await pool.execute(sql,args))[0]
}
