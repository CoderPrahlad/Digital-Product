// One-time local migration. CREATE DATABASE deliberately fails if the target exists.
import mysql from 'mysql2/promise'
import {spawn} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {once} from 'node:events'
import {pipeline} from 'node:stream/promises'
const path='backend/config/.env'
const src=readFileSync(path,'utf8')
const config=Object.fromEntries(src.split(/\r?\n/).filter(line=>line.startsWith('DB_')).map(line=>{
  const i=line.indexOf('=')
  const v=line.slice(i+1)
  return [line.slice(0,i),v.startsWith('"')?JSON.parse(v):v]
}))
const target='devstore_react'
if(!['localhost','127.0.0.1'].includes(config.DB_HOST)||!/^[\w-]+$/.test(config.DB_NAME)||config.DB_NAME===target)throw Error('Expected original local database')
const db=await mysql.createConnection({host:config.DB_HOST,user:config.DB_USER,password:config.DB_PASS,database:config.DB_NAME})
try{
  const [tables]=await db.query('SHOW TABLES')
  await db.query('CREATE DATABASE devstore_react CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci')
  const args=['--host='+config.DB_HOST,'--user='+config.DB_USER,'--default-character-set=utf8mb4']
  const opts={env:{...process.env,MYSQL_PWD:config.DB_PASS},windowsHide:true,stdio:['pipe','pipe','ignore']}
  const dump=spawn('C:/xampp/mysql/bin/mysqldump.exe',[...args,'--single-transaction','--skip-lock-tables','--skip-add-drop-table','--hex-blob',config.DB_NAME],opts)
  const load=spawn('C:/xampp/mysql/bin/mysql.exe',[...args,target],opts)
  const [a,b]=await Promise.all([once(dump,'exit'),once(load,'exit'),pipeline(dump.stdout,load.stdin)])
  if(a[0]||b[0])throw Error('Snapshot incomplete. Original database is unchanged.')
  for(const row of tables){
    const name=mysql.escapeId(Object.values(row)[0])
    const [[counts]]=await db.query('SELECT (SELECT COUNT(*) FROM '+name+') src, (SELECT COUNT(*) FROM devstore_react.'+name+') dest')
    if(counts.src!==counts.dest)throw Error('Count mismatch on '+name)
  }
  await db.execute("UPDATE devstore_react.settings SET key_value='0' WHERE key_name='maintenance_mode'")
  writeFileSync(path,src.replace(/^DB_NAME=.*$/m,'DB_NAME="'+target+'"'))
  console.log(tables.length+' tables copied and row counts verified')
}finally{await db.end()}
