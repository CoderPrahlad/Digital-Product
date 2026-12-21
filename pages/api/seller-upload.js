import {generateClientTokenFromReadWriteToken} from '@vercel/blob/client'
import {identity,validPost,limited,random} from '../../server/session.mjs'
import {settings} from '../../server/context.mjs'
import {productLimit} from '../../server/seller-file.mjs'

export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store')
  const b=req.body||{}
  if(!validPost(req,b))return res.status(403).json({msg:'Refresh your session before uploading.'})
  const seller=await identity(req)
  if(seller?.role!=='seller')return res.status(403).json({msg:'Sign in as a seller to upload.'})
  if(!Number.isSafeInteger(b.size)||b.size<1||b.size>productLimit)return res.status(422).json({msg:'Select a non-empty product file up to 300 MB.'})
  if((await settings()).maintenance_mode==='1')return res.status(503).json({msg:'Store maintenance is in progress.'})
  if(await limited(req,'seller-file-'+seller.id,20))return res.status(429).json({msg:'Upload limit reached. Retry in 15 minutes.'})
  const ext=String(b.filename||'').match(/\.([a-z0-9_-]{1,32})$/i)?.[1]||'bin'
  const pathname='secure_downloads/s'+seller.id+'_'+random().slice(0,32)+'.'+ext
  const token=await generateClientTokenFromReadWriteToken({
    pathname,maximumSizeInBytes:b.size,allowedContentTypes:['application/octet-stream'],
    addRandomSuffix:false,allowOverwrite:false,validUntil:Date.now()+3600000
  })
  res.json({pathname,token})
}

