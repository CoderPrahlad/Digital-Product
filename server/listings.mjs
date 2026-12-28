import {sellerFile} from './seller-file.mjs'
import {rows,transaction} from './db.mjs'
import {upload,uploadExtension} from './storage.mjs'
import {random,redirect} from './session.mjs'
import {settings} from './context.mjs'
export const link=v=>/^https:\/\/[^\s]+$/i.test(v||'')?v:''
export async function removeListing(id,seller=null){
  if(!Number.isSafeInteger(Number(id))||Number(id)<1)return 'Invalid product.'
  return transaction(async q=>{
    const [product]=await q('SELECT id FROM products WHERE id=? AND id NOT IN (SELECT product_id FROM store_archived_products)'+(seller===null?'':' AND seller_id=?')+' FOR UPDATE',seller===null?[id]:[id,seller])
    if(!product)return 'Product not found.'
    const [order]=await q('SELECT id FROM orders WHERE product_id=? LIMIT 1 FOR UPDATE',[id])
    if(order){
      await q("UPDATE products SET status='inactive' WHERE id=?",[id])
      await q('INSERT INTO store_archived_products(product_id) VALUES(?)',[id])
      return 'Listing removed. Existing orders and downloads are preserved.'
    }
    await q('DELETE FROM products WHERE id=?',[id])
    return 'Product deleted.'
  })
}
export async function listing(res,b,files,seller=null,inline=false,newDemo=null){
  const back=newDemo?'/coder/demos.php':seller?'/dashboard.php?tab=listings':'/coder/products.php'
  const invalid=msg=>inline?res.status(422).json({ok:false,msg}):redirect(res,back,msg)
  const id=newDemo?0:Number(seller?b.edit_product:b.edit_id)||0
  const title=b.title?.trim()
  const price=Number(seller?b.base_price:b.price||0)
  const [linked]=!seller&&id?await rows('SELECT key_value FROM settings WHERE key_name=?',['product_demo_'+id]):[]
  const demoData=newDemo||(linked&&JSON.parse(linked.key_value))
  const discount=Number(b.discount_price)||null
  if(!title||(!seller||!id)&&(!Number.isFinite(price)||price<(demoData?0:1)||discount&&(discount<0||discount>=price)))return invalid('Check title and price.')
  const product=files.product_file?.[0],thumb=files.image?.[0]
  const pictures=(files['gallery_images[]']||[]).filter(f=>f.size)
  if(seller&&!id&&!product?.size&&!b.uploaded_product)return invalid('Select a product file up to 300 MB.')
  if(seller&&pictures.length>5)return invalid('Select up to 5 gallery screenshots.')
  try{
    if(product?.size)uploadExtension(product,'secure_downloads')
    for(const img of [thumb,...pictures])if(img?.size)uploadExtension(img,'products')
  }catch{return invalid('Use ZIP, RAR, 7z or PDF for the product and JPG, PNG or WebP for images.')}
  let image,file,stage='product file'
  const gallery=[]
  try{
    if(seller&&!id&&b.uploaded_product){
      file=await sellerFile(seller,b.uploaded_product,Number(b.uploaded_size))
      if(!file)return invalid('The uploaded file could not be verified. Select it again.')
    }else file=seller&&id?null:await upload(product,'secure_downloads')||(!seller&&link(b.product_file_url))||null
    stage='thumbnail'
    image=newDemo?.thumbnail||await upload(thumb,'products')||(!seller&&link(b.image_url))||null
    stage='gallery'
    for(const f of pictures)gallery.push(await upload(f,'products'))
  }catch(error){
    console.error('Listing upload failed',stage,error.constructor.name,error.code||error.cause?.code)
    if(!seller)throw error
    return invalid('Could not upload the '+stage+'. Check the file and retry.')
  }
  if(!seller)gallery.push(...(b.gallery_image_urls||'').split(/\s+/).map(link).filter(Boolean))
  const data={title,short_desc:b.short_desc||'',description:b.description||'',features:b.features||'',demo_url:link(demoData?.user?.url||b.demo_url)}
  if(id&&!seller&&b.description===undefined)delete data.description
  if(image)data.image=image
  if(file)data.file_path=file
  if(!seller||!id){
    data.category_id=+b.category_id||null
    data.slug=(!seller&&b.slug?.trim())||title.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,170)+'-'+random().slice(0,8)
    data.price=price
  }
  if(seller){
    Object.assign(data,{seller_id:seller,status:'inactive',approval_status:'pending'})
    if(!id){
      data.seller_base_price=price
      data.price=Math.round(price*(1+(+(await settings()).vendor_buyer_fee_percent||10)/100))
    }
  }else Object.assign(data,{discount_price:discount,sort_order:+b.sort_order||0,status:b.status==='active'?'active':'inactive',offer_ends_at:b.offer_ends_at||null})
  await transaction(async q=>{
    const fields=Object.keys(data).map(k=>k+'=?').join(',')
    const result=id?await q('UPDATE products SET '+fields+' WHERE id=? AND id NOT IN (SELECT product_id FROM store_archived_products)'+(seller?' AND seller_id=?':''),[...Object.values(data),id,...(seller?[seller]:[])]):await q('INSERT INTO products SET '+fields,Object.values(data))
    if(id&&seller&&!result.affectedRows)throw Error('Unavailable listing')
    if(newDemo)await q('INSERT INTO settings(key_name,key_value) VALUES(?,?)',['product_demo_'+result.insertId,JSON.stringify(newDemo)])
    if(!seller||!id)for(const [index,img] of gallery.entries())await q('INSERT INTO product_images(product_id,image,sort_order) VALUES(?,?,?)',[id||result.insertId,img,index])
  })
  if(newDemo)return redirect(res,'/coder/demos.php?view=manage','Demo and product added.')
  if(inline)return res.json({ok:true})
  redirect(res,linked?back+'?view=demos':back,seller?'Submitted for review.':'Product saved.')
}
export async function demo(req,res,b,files){
  const adding=b.action==='add'
  const id=Number(req.query.id)
  if(!Number.isSafeInteger(id)||adding!==(id===0))return res.status(400).end()
  const key='product_demo_'+id
  const list='/coder/demos.php?view=manage'
  if(!['delete_demo','add','edit'].includes(b.action))return res.status(400).end()
  if(b.action==='delete_demo')await rows('DELETE FROM settings WHERE key_name=?',[key])
  else{
    const [old]=adding?[]:await rows('SELECT key_value FROM settings WHERE key_name=?',[key])
    const previous=JSON.parse(old?.key_value||'{}')||{}
    const saved=!!(previous.user?.url||previous.admin?.url)
    if(saved!==(b.action==='edit'))return redirect(res,list,'Listing changed. Please reload.')
    if(!link(b['user[url]'])&&!link(b['admin[url]']))return redirect(res,list,'Enter an HTTPS demo link.')
    const publicCredentials=!!(b['user[login]']||b['user[password]'])
    if(publicCredentials&&!link(b['user[url]']))return redirect(res,list,'Enter an HTTPS user demo link.')
    const name=String(b.display_name||'').trim()
    if(!name||name.length>120)return redirect(res,list,'Enter a demo name of up to 120 characters.')
    if(b['user[url]']&&!link(b['user[url]']))return redirect(res,list,'Enter a valid HTTPS registration link.')
    if(adding){
      const price=Number(b.price||0),discount=Number(b.discount_price)
      if(!Number.isSafeInteger(price)||price<0||b.discount_price&&(!Number.isSafeInteger(discount)||discount<1||discount>=price))
        return redirect(res,'/coder/demos.php','Leave price blank or enter a price higher than the discount price.')
      const urls=[b.product_file_url,b.preview,...(b.gallery_image_urls||'').split(/\s+/)]
      if(urls.some(url=>url&&(!link(url)||!URL.canParse(url)||url.length>255)))
        return redirect(res,'/coder/demos.php','Use HTTPS image and download URLs up to 255 characters.')
    }
    const thumbnail=await upload(files.thumbnail?.[0],'products')||(b.remove_thumbnail?null:previous.thumbnail)||null
    const data={display_name:name,published:b.published==='1',preview:link(b.preview),thumbnail}
    for(const role of ['user','admin']){
      data[role]={url:link(b[role+'[url]'])}
      for(const k of ['login','password','label'])data[role][k]=b[role+'['+k+']']||''
    }
    data.user.publicCredentials=publicCredentials
    if(adding)return listing(res,{...b,title:name,status:'active',image_url:data.preview},files,null,false,data)
    if(previous.user?.url===data.user.url&&previous.health)data.health=previous.health
    if(old){
      const result=await transaction(async q=>{
        const updated=await q('UPDATE settings SET key_value=? WHERE key_name=? AND key_value=?',[JSON.stringify(data),key,old.key_value])
        if(updated.affectedRows&&id>0)await q('UPDATE products SET demo_url=? WHERE id=?',[data.user.url,id])
        return updated
      })
      if(!result.affectedRows)return redirect(res,list,'Listing changed. Please reload.')
    }else await rows('INSERT INTO settings(key_name,key_value) VALUES(?,?)',[key,JSON.stringify(data)])
  }
  redirect(res,list,b.action==='delete_demo'?'Demo deleted.':'Demo saved.')
}
