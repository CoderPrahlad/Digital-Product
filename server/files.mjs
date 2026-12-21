import {readFile,writeFile,mkdir} from 'node:fs/promises'
import path from 'node:path'
import {random} from './session.mjs'

const allowed=/^[a-z0-9_-]+\.(zip|rar|7z|pdf)$/i
export async function privateFile(name){
  if(!allowed.test(name))return null
  try{return await readFile(path.join(process.cwd(),'backend','secure_downloads',name))}catch{return null}
}
export function sendFile(res,name,data){
  res.setHeader('Content-Type','application/octet-stream')
  res.setHeader('Content-Disposition','attachment; filename="'+name+'"')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.send(data)
}
export async function store(file,image=false){
  if(!file?.size)return null
  if(process.env.VERCEL)throw Error('External storage required')
  const ext=path.extname(file.name).toLowerCase()
  const name=random()+ext
  if(image?!/^\.(png|webp|jpe?g)$/.test(ext):!allowed.test(name))throw Error('Invalid file')
  const dir=image?'backend/uploads/products':'backend/secure_downloads'
  await mkdir(dir,{recursive:true})
  await writeFile(path.join(dir,name),Buffer.from(await file.arrayBuffer()),{flag:'wx'})
  return name
}
