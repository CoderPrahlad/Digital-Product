import https from 'node:https'
import http from 'node:http'
import {lookup} from 'node:dns/promises'
import {isIPv4} from 'node:net'
import {rows} from './db.mjs'

export function publicAddress(ip){
  if(!isIPv4(ip))return false
  const [a,b,c]=ip.split('.').map(Number)
  return !(a===0||a===10||a===127||a>=224||
    (a===100&&b>=64&&b<=127)||(a===169&&b===254)||
    (a===172&&b>=16&&b<=31)||(a===192&&(b===168||b===0||b===88))||
    (a===198&&(b===18||b===19||(b===51&&c===100)))||
    (a===203&&b===0&&c===113)||(a===168&&b===63&&c===129))
}

async function request(url,signal){
  // Pin the validated IPv4 address to this connection, including every redirect.
  return new Promise((resolve,reject)=>{
    const client=url.protocol==='https:'?https:http
    const req=client.get(url,{
      signal,agent:false,family:4,autoSelectFamily:false,
      headers:{Accept:'text/html,*/*;q=0.8','User-Agent':'DemoLinkCheck/1.0'},
      lookup(host,options,done){
        lookup(host,{family:4,all:true}).then(addresses=>{
          const entry=addresses.find(a=>publicAddress(a.address))
          if(!entry)return done(Object.assign(new Error('Blocked'),{code:'BLOCKED'}))
          done(null,entry.address,4)
        },done)
      }
    },res=>{
      resolve({status:res.statusCode,location:res.headers.location})
      res.destroy()
    })
    req.on('error',reject)
  })
}

export async function inspectLink(value,send=request){
  const signal=AbortSignal.timeout(8000)
  let url
  try{
    url=new URL(value)
    for(let n=0;n<6;n++){
      if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.port||
        url.hostname.startsWith('[')||(isIPv4(url.hostname)&&!publicAddress(url.hostname))||
        !url.hostname.includes('.')||/\.(localhost|local|internal)\.?$/i.test(url.hostname))
        return {ok:null,result:'Not checked'}
      const {status,location}=await send(url,signal)
      if([301,302,303,307,308].includes(status)&&location){
        url=new URL(location,url)
        continue
      }
      const ok=status>=200&&status<300?true:
        [400,404,405,410,408].includes(status)||status>=500?false:null
      return {ok,result:'HTTP '+status}
    }
    return {ok:false,result:'Too many redirects'}
  }catch(error){
    if(error.code==='BLOCKED'||error.code==='ERR_INVALID_URL')return {ok:null,result:'Not checked'}
    return {ok:false,result:signal.aborted?'Timeout':'Connection failed'}
  }
}

export function nextHealth(previous,{ok,result},now){
  const failures=ok===true?0:Math.min(2,(previous?.failures||0)+(ok===false?1:0))
  return {checkedAt:new Date(now).toISOString(),result,failures,hidden:failures>=2}
}

export async function checkDemos(query=rows,probe=inspectLink,now=Date.now()){
  const records=await query("SELECT key_name,key_value FROM settings WHERE key_name LIKE 'product_demo_%'")
  const pending=[]
  for(const row of records){
    if(!/^product_demo_-?[0-9]+$/.test(row.key_name))continue
    let demo
    try{demo=JSON.parse(row.key_value)}catch{continue}
    if(!demo?.user?.url||demo.published===false)continue
    const last=Date.parse(demo.health?.checkedAt)||0
    if(now-last>=6*3600000)pending.push({row,demo,last})
  }
  pending.sort((a,b)=>a.last-b.last)
  const start=Date.now()
  let checked=0
  async function worker(){
    while(pending.length&&Date.now()-start<45000){
      const {demo,row}=pending.shift()
      demo.health=nextHealth(demo.health,await probe(demo.user.url),now)
      // A concurrent edit or deletion must win over a stale check.
      const changed=await query('UPDATE settings SET key_value=? WHERE key_name=? AND BINARY key_value=?',
        [JSON.stringify(demo),row.key_name,row.key_value])
      checked+=changed.affectedRows
    }
  }
  await Promise.all(Array.from({length:4},worker))
  return {checked,remaining:pending.length}
}
