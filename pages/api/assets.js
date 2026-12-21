import {readFile} from 'node:fs/promises'
import {rows} from '../../server/db.mjs'
import {current} from '../../server/session.mjs'
import {privateFile,sendFile} from '../../server/files.mjs'
export default async function handler(req,res){
  const {name,id}=req.query
  if(id){
    if(!await current(req,true))return res.status(403).end()
    const [p]=await rows('SELECT file_path FROM products WHERE id=?',[id])
    const data=p&&await privateFile(p.file_path)
    if(!data)return res.status(404).end()
    res.setHeader('Cache-Control','private,no-store')
    return sendFile(res,p.file_path,data)
  }
  if(typeof name!=='string'||!/^\w[\w-]*\.(jpg|jpeg|png|webp)$/i.test(name))return res.status(404).end()
  const data=await readFile('backend/uploads/products/'+name).catch(()=>null)
  if(!data)return res.status(404).end()
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Type','image/'+name.split('.').pop().toLowerCase().replace(/^jpg$/,'jpeg'))
  res.send(data)
}
