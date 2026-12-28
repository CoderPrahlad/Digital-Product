import {newDemoId} from '../../server/demos.mjs'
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

async function productImage(run,data){
  const id=newDemoId()
  await run('INSERT INTO settings(key_name,key_value) VALUES (?,?)',['demoThumb:'+id,data])
  return '/api/demo-thumbnail?id='+id
}

export default async function handler(req,res){
  let id=Number(req.query.id)
  if(!Number.isSafeInteger(id))return res.status(400).end()
  let thumbKey='demoThumb:'+id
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
    if(size>32*1024*1024)return res.status(413).end()
    chunks.push(chunk)
  }
  let form
  try{
    form=await new Response(Buffer.concat(chunks),{headers:{'content-type':req.headers['content-type']}}).formData()
    req.body=Object.fromEntries(form)
  }catch{return res.status(400).end()}
  if(!valid(req))return res.status(403).end()
  const b=req.body
  const list='/admin/demos.php?view=manage'
  if(req.method!=='POST'||!Number.isSafeInteger(id)||!['add','edit','delete'].includes(b.action))return res.status(400).end()
  if((b.action==='add')!==(Number(req.query.id)===0))return res.status(400).end()
  let key='product_demo_'+id
  if(b.action==='delete'){
    const result=await rows('DELETE FROM settings WHERE key_name IN (?,?)',[key,thumbKey])
    return notice(res,result.affectedRows?'Demo deleted.':'Demo already removed.',list)
  }
  const field=name=>typeof b[name]==='string'?b[name].trim():''
  const demo={published:b.published==='1',display_name:field('display_name'),preview:field('preview'),user:{},admin:{}}
  for(const role of ['user','admin'])for(const k of ['url','login','password','label'])demo[role][k]=field(role+'['+k+']')
  demo.user.publicCredentials=!!(demo.user.login||demo.user.password)
  if(demo.user.publicCredentials&&!demo.user.url)return notice(res,'Enter a user demo link.',list)
  if(!demo.display_name||demo.display_name.length>120)return notice(res,'Enter a demo name of up to 120 characters.',list)
  const links=[demo.user.url,demo.admin.url]
  if(!links.some(Boolean)||[...links,demo.preview].some(url=>url&&(!/^https?:\/\//i.test(url)||!URL.canParse(url))))
    return notice(res,'Enter a valid HTTP or HTTPS demo link.',b.action==='add'?'/admin/demos.php':list)
  let upload
  if(b.thumbnail?.size){
    try{upload=await compress(b.thumbnail)}catch{
      return notice(res,'Choose a valid JPG, PNG or WebP up to 4 MB and 25 megapixels.',list)
    }
  }
  const adding=b.action==='add'
  const price=Number(field('price'))
  const discount=field('discount_price')?Number(field('discount_price')):null
  const gallery=field('gallery_image_urls').split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
  const download=field('product_file_url')
  const uploads=[]
  if(adding){
    const back='/admin/demos.php'
    if(!Number.isSafeInteger(price)||price<1||discount!==null&&(!Number.isSafeInteger(discount)||discount<1||discount>=price))
      return notice(res,'Enter a positive price and a lower optional discount price in whole rupees.',back)
    if([...gallery,download,upload?'':demo.preview].some(url=>url&&(url.length>255||!/^https:\/\//i.test(url)||!URL.canParse(url))))
      return notice(res,'Use valid HTTPS product image and download URLs up to 255 characters.',back)
    try{
      for(const file of form.getAll('gallery_images[]'))if(file.size)uploads.push(await compress(file))
    }catch{return notice(res,'Choose JPG, PNG or WebP gallery images up to 4 MB each.',back)}
  }
  const message=await transaction(async run=>{
    if(adding){
      const cover=upload?await productImage(run,upload):demo.preview||null
      const result=await run("INSERT INTO products(title,slug,category_id,price,discount_price,short_desc,description,features,image,file_path,demo_url,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,'active')",
        [demo.display_name,randomUUID(),field('category_id')||null,price,discount,field('short_desc'),field('description'),field('features'),cover,download||null,demo.published?demo.user.url:''])
      id=result.insertId
      key='product_demo_'+id
      thumbKey='demoThumb:'+id
      for(const data of uploads)gallery.push(await productImage(run,data))
      for(const image of gallery)await run('INSERT INTO product_images(product_id,image) VALUES (?,?)',[id,image])
    }
    const [row]=await run('SELECT key_value FROM settings WHERE key_name=? FOR UPDATE',[key])
    let old
    try{old=JSON.parse(row?.key_value||'null')}catch{}
    const saved=!!(old?.user?.url||old?.admin?.url)
    if(row&&adding)throw Error('Demo already exists')
    if(!saved&&b.action==='edit')return 'Demo no longer exists.'
    if(old?.user?.url===demo.user.url&&old?.health)demo.health=old.health
    if(upload){
      await run('INSERT INTO settings(key_name,key_value) VALUES (?,?) ON DUPLICATE KEY UPDATE key_value=VALUES(key_value)',[thumbKey,upload])
      demo.thumbnail='/api/demo-thumbnail?id='+id+'&v='+randomUUID()
    }else if(b.remove_thumbnail||!saved){
      await run('DELETE FROM settings WHERE key_name=?',[thumbKey])
    }else if(old.thumbnail)demo.thumbnail=old.thumbnail
    if(row)await run('UPDATE settings SET key_value=? WHERE key_name=?',[JSON.stringify(demo),key])
    else await run('INSERT INTO settings(key_name,key_value) VALUES (?,?)',[key,JSON.stringify(demo)])
    return saved?'Demo updated.':'Demo and product added.'
  }).catch(error=>{
    console.error('Demo save failed',error.code||error.name)
    return 'Could not save. Check product details and URL lengths.'
  })
  return notice(res,message,list)
}
