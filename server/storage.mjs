import {createReadStream} from 'node:fs'
import {stat,mkdir,writeFile} from 'node:fs/promises'
import {put,get} from '@vercel/blob'
import {readFile,unlink} from 'node:fs/promises'
import {pipeline} from 'node:stream/promises'
import formidable from 'formidable'
import {random,identity} from './session.mjs'
import {rows} from './db.mjs'
export async function parse(req,work){
  const files=[]
  const form=formidable({maxFileSize:4*1024*1024,maxTotalFileSize:4*1024*1024,maxFieldsSize:65536,maxFiles:12,allowEmptyFiles:true,minFileSize:0})
  form.on('fileBegin',(_,file)=>files.push(file))
  try{
    const [fields,uploads]=await form.parse(req)
    const b=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v[0]]))
    return await work(b,uploads)
  }finally{await Promise.allSettled(files.map(file=>unlink(file.filepath)))}
}
const local=()=>!process.env.VERCEL&&!process.env.BLOB_READ_WRITE_TOKEN
const directory=folder=>folder==='secure_downloads'?'backend/secure_downloads':'backend/uploads/'+folder
async function load(folder,name){
  if(!local())return get(folder+'/'+name,{access:'private'})
  const path=directory(folder)+'/'+name
  const info=await stat(path).catch(()=>null)
  return info?.isFile()?{stream:createReadStream(path)}:null
}
export function uploadExtension(file,folder){
  const ext=file.originalFilename?.trim().split('.').pop().toLowerCase()
  const allowed=folder==='secure_downloads'?['zip','rar','7z','pdf']:['png','jpg','jpeg','webp','gif']
  if(!allowed.includes(ext))throw Object.assign(Error('Invalid file type'),{code:'INVALID_FILE_TYPE'})
  return ext
}
export async function upload(file,folder){
  if(!file?.size)return null
  const ext=uploadExtension(file,folder)
  const data=await readFile(file.filepath)
  const name=random().slice(0,32)+'.'+ext
  if(local()){
    await mkdir(directory(folder),{recursive:true})
    await writeFile(directory(folder)+'/'+name,data,{flag:'wx'})
  }else await put(folder+'/'+name,data,{access:'private',addRandomSuffix:false})
  return name
}
const filename=v=>typeof v==='string'&&/^[a-z0-9_-][a-z0-9_.-]{0,239}$/i.test(v)
async function stream(res,blob,type){
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Type',type)
  res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox")
  await pipeline(blob.stream,res)
}
export async function media(req,res,folder,name){
  if(!filename(name)||!['products','proofs','secure_downloads'].includes(folder))return res.status(404).end()
  if(folder!=='products'&&!await identity(req,true))return res.status(403).end()
  const ext=name.split('.').pop().toLowerCase()
  const type=({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif'})[ext]
  if(folder==='products'&&!type)return res.status(404).end()
  const blob=await load(folder,name)
  if(!blob?.stream)return res.status(404).end()
  if(folder==='products')res.setHeader('Cache-Control','public,max-age=86400')
  if(!type||folder==='secure_downloads')res.setHeader('Content-Disposition','attachment; filename="'+name+'"')
  await stream(res,blob,folder==='secure_downloads'?'application/octet-stream':type||'application/octet-stream')
}
export async function download(req,res){
  const {ref,token}=req.query
  if(!ref||!token||typeof token!=='string'||typeof ref!=='string')return res.status(400).end()
  const valid="o.order_ref=? AND BINARY o.download_token=? AND o.status IN ('paid','delivered') AND (o.token_expires IS NULL OR o.token_expires>DATE_ADD(UTC_TIMESTAMP(),INTERVAL 330 MINUTE))"
  const [order]=await rows('SELECT o.id,p.file_path FROM orders o JOIN products p ON p.id=o.product_id WHERE '+valid,[ref,token])
  if(!order)return res.status(404).send('Invalid or expired link.')
  const name=order.file_path
  const external=/^https:\/\//i.test(name)
  const blob=!external&&filename(name)?await load('secure_downloads',name):null
  if(!external&&!blob?.stream)return res.status(404).send('File unavailable.')
  const r=await rows("UPDATE orders o SET download_count=download_count+1,status='delivered' WHERE "+valid+" AND o.id=? AND download_count<COALESCE((SELECT NULLIF(key_value,'') FROM settings WHERE key_name='max_downloads'),3)",[ref,token,order.id])
  if(!r.affectedRows){blob?.stream?.destroy?.();await blob?.stream?.cancel?.();return res.status(403).send('Download limit reached.')}
  res.setHeader('Referrer-Policy','no-referrer')
  if(external)return res.redirect(302,name)
  res.setHeader('Content-Disposition','attachment; filename="'+name+'"')
  await stream(res,blob,'application/octet-stream')
}
