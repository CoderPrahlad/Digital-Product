import mysql from 'mysql2/promise'

function connect(){
  const values=process.env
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

export async function transaction(run){
  const pool=globalThis.storePool??=connect()
  const db=await pool.getConnection()
  try{await db.beginTransaction();const result=await run(async(sql,args=[])=>(await db.execute(sql,args))[0]);await db.commit();return result}
  catch(e){await db.rollback();throw e}finally{db.release()}
}
