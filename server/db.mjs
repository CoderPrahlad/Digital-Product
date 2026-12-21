import {existsSync,readFileSync} from 'node:fs'
import mysql from 'mysql2/promise'

function connect(){
  const values={...process.env}
  if(existsSync('backend/config/.env')){
    for (const line of readFileSync('backend/config/.env','utf8').split(/\r?\n/)){
      const pair=line.match(/^(DB_[A-Z]+)\s*=\s*(.*)$/)
      if(!pair)continue
      const [,key,v]=pair
      values[key]=process.env[key]??(v.startsWith('"')?JSON.parse(v):v.replace(/^'|'$/g,''))
    }
  }
  for(const key of ['DB_HOST','DB_NAME','DB_USER','DB_PASS']){
    if(values[key]===undefined || (!values[key] && key!=='DB_PASS'))throw Error('Missing database setting '+key)
  }
  return mysql.createPool({port:Number(values.DB_PORT||3306),host:values.DB_HOST,database:values.DB_NAME,user:values.DB_USER,
    password:values.DB_PASS,ssl:values.DB_SSL==="true"?{rejectUnauthorized:true}:undefined,connectionLimit:5,dateStrings:true,charset:'utf8mb4',decimalNumbers:true})
}
export async function rows(sql,args=[]){
  const pool=globalThis.storePool??=connect()
  return (await pool.execute(sql,args))[0]
}
