import {host} from '../../../server/context.mjs'
import {request} from 'node:http'
export const config={api:{bodyParser:false,responseLimit:false}}
export default async function form(req,res){
  const {action}=req.query
  if(req.method!=='POST'||!['contact','login','register','forgot_password','reset_password'].includes(action))return res.status(405).end()
  const headers={'content-type':req.headers['content-type']||'',cookie:req.headers.cookie||''}
  if(req.headers['content-length'])headers['content-length']=req.headers['content-length']
  res.setHeader('Cache-Control','private, no-store')
  await new Promise(resolve=>{
    const backend=request(new URL('/'+action+'.php',host),{method:'POST',headers},r=>{
      for(const key of ['set-cookie','location','content-type'])if(r.headers[key])res.setHeader(key,r.headers[key])
      res.statusCode=r.statusCode
      r.pipe(res)
      r.on('end',resolve)
    })
    backend.on('error',()=>{res.status(502).end();resolve()})
    req.pipe(backend)
  })
}