import {spawn} from 'node:child_process'
import {existsSync, writeFileSync} from 'node:fs'
import nextEnv from '@next/env'
import {routes} from '../server/routes.mjs'
nextEnv.loadEnvConfig(process.cwd(),process.argv[2]==='dev')
const php=process.env.PHP_BIN || (existsSync('C:/xampp/php/php.exe')?'C:/xampp/php/php.exe':'php')
const base=new URL(process.env.STORE_URL || 'http://127.0.0.1:3000')
const backend=new URL(process.env.BACKEND_URL || 'http://127.0.0.1:8787')
if ([base,backend].some(u=>u.hostname!=='127.0.0.1'||u.protocol!=='http:'||!u.port)) throw Error('Only explicit loopback ports are allowed by the local launcher')
const forms=['login','register','contact','forgot_password'].map(s=>s+'.php')
writeFileSync('backend/routes.json',JSON.stringify([...routes,...forms,'context.php']))
const services=[]
function service(cmd,args,options={}){
  const child=spawn(cmd,args,{stdio:'inherit',windowsHide:true,...options})
  services.push(child)
  child.on('exit',code=>stop(code||0))
  child.on('error',err=>{console.error(err.message);stop(1)})
}
let stopping=false
function stop(code){
  if(stopping)return
  stopping=true
  for(const p of services)if(p.exitCode===null)p.kill()
  process.exitCode=code
}
process.on('SIGINT',()=>stop(0))
process.on('SIGTERM',()=>stop(0))
service(php,['-d','session.name=DEVSTOREREACT','-d','output_buffering=4096','-S',backend.host,'router.php'],{cwd:'backend',env:{...process.env,APP_DEBUG:'false',STORE_URL:base.origin}})
service(process.execPath,['node_modules/next/dist/bin/next',process.argv[2],'-H',base.hostname,'-p',base.port,...(process.argv[2]==='dev'?['--webpack']:[])])
