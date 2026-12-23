import sharp from 'sharp'
import {randomUUID} from 'node:crypto'
import {rows,transaction} from '../../server/db.mjs'
import {current,notice,origin,valid} from '../../server/session.mjs'

export const config={api:{bodyParser:false}}
const limit=4*1024*1024

async function compress(file){
  if(file.size>limit)throw Error('File too large')
  const source=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:25000000})
  const {format}=await source.metadata()
  if(!['jpeg','png','webp'].includes(format))throw Error('Invalid format')
  // Keep the base64 value within a MySQL TEXT column.
  for(const width of [1200,900,640,440,300,200]){
    const data=await source.clone().rotate().resize(width,width,{fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer()
    if(data.length<=48000)return data.toString('base64')
  }
  throw Error('Image too large')
}

export default async function handler(req,res){
  const id=Number(req.query.id)
  if(!Number.isSafeInteger(id))return res.status(400).end()
  const thumbKey='demoThumb:'+id
  if(req.method==='GET'){
    const [row]=await rows('SELECT key_value FROM settings WHERE key_name=?',[thumbKey])
    if(!row)return res.status(404).end()
    res.setHeader('Content-Type','image/webp')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cache-Control','public, max-age=300')
    return res.send(Buffer.from(row.key_value,'base64'))
  }
  if(req.method!=='POST'||req.headers.origin!==origin()||!await current(req,true))return res.status(403).end()
  const chunks=[]
  let size=0
  for await(const chunk of req){
    size+=chunk.length
    if(size>limit+65536)return res.status(413).end()
    chunks.push(chunk)
  }
  try{
    const form=await new Response(Buffer.concat(chunks),{headers:{'content-type':req.headers['content-type']}}).formData()
    req.body=Object.fromEntries(form)
  }catch{return res.status(400).end()}
  if(!valid(req))return res.status(403).end()
  const b=req.body
  const list='/admin/demos.php?view=manage'
  if(req.method!=='POST'||!Number.isSafeInteger(id)||!['add','edit','delete'].includes(b.action))return res.status(400).end()
  if(id!==-1&&!(await rows('SELECT id FROM products WHERE id=?',[id])).length)return res.status(404).end()
  const key='product_demo_'+id
  if(b.action==='delete'){
    const result=await rows('DELETE FROM settings WHERE key_name IN (?,?)',[key,thumbKey])
    return notice(res,result.affectedRows?'Demo deleted.':'Demo already removed.',list)
  }
  const field=name=>typeof b[name]==='string'?b[name].trim():''
  const demo={display_name:field('display_name'),preview:field('preview'),user:{},admin:{}}
  for(const role of ['user','admin'])for(const k of ['url','login','password','label'])demo[role][k]=field(role+'['+k+']')
  const links=[demo.user.url,demo.admin.url]
  if(!links.some(Boolean)||[...links,demo.preview].some(url=>url&&(!/^https?:\/\//i.test(url)||!URL.canParse(url))))
    return notice(res,'Enter a valid HTTP or HTTPS demo link.',b.action==='add'?'/admin/demos.php':list)
  let upload
  if(b.thumbnail?.size){
    try{upload=await compress(b.thumbnail)}catch{
      return notice(res,'Choose a valid JPG, PNG or WebP up to 4 MB and 25 megapixels.',list)
    }
  }
  const message=await transaction(async run=>{
    const [row]=await run('SELECT key_value FROM settings WHERE key_name=? FOR UPDATE',[key])
    let old
    try{old=JSON.parse(row?.key_value||'null')}catch{}
    const saved=!!(old?.user?.url||old?.admin?.url)
    if(saved&&b.action==='add')return 'This listing already has a demo.'
    if(!saved&&b.action==='edit')return 'Demo no longer exists.'
    if(upload){
      await run('INSERT INTO settings(key_name,key_value) VALUES (?,?) ON DUPLICATE KEY UPDATE key_value=VALUES(key_value)',[thumbKey,upload])
      demo.thumbnail='/api/demo-thumbnail?id='+id+'&v='+randomUUID()
    }else if(b.remove_thumbnail||!saved){
      await run('DELETE FROM settings WHERE key_name=?',[thumbKey])
    }else if(old.thumbnail)demo.thumbnail=old.thumbnail
    if(row)await run('UPDATE settings SET key_value=? WHERE key_name=?',[JSON.stringify(demo),key])
    else await run('INSERT INTO settings(key_name,key_value) VALUES (?,?)',[key,JSON.stringify(demo)])
    return saved?'Demo updated.':'Demo added.'
  })
  return notice(res,message,list)
}
