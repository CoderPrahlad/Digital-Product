import {identity,limited} from '../../server/session.mjs'
import {visitorKey,recordVisit,periods,report} from '../../server/visits.mjs'

export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store')
  try{
    if(req.method==='GET'){
      if(!await identity(req,true))return res.status(403).end()
      const range=req.query.range
      if(typeof range!=='string'||!Object.hasOwn(periods,range))return res.status(400).end()
      return res.json(await report(range))
    }
    if(req.method!=='POST')return res.status(405).end()
    const key=visitorKey(req)
    if(!key||req.headers.origin!=='https://coderprahlad.vercel.app'||req.headers.host!=='coderprahlad.vercel.app')return res.status(204).end()
    if(!['page','product','buy'].includes(req.body))return res.status(400).end()
    if(await limited(req,'store-visits',300))return res.status(429).end()
    await recordVisit(key,req.body)
    return res.status(204).end()
  }catch{return res.status(503).end()}
}
