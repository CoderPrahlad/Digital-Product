import {rows,transaction} from './db.mjs'
import {upload} from './storage.mjs'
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
export async function listing(res,b,files,seller=null){
  const back=seller?'/dashboard.php?tab=listings':'/admin/products.php'
  const id=Number(seller?b.edit_product:b.edit_id)||0
  const title=b.title?.trim()
  const price=Number(seller?b.base_price:b.price)
  const discount=Number(b.discount_price)||null
  if(!title||(!seller||!id)&&(!Number.isFinite(price)||price<1||discount&&(discount<0||discount>=price)))return redirect(res,back,'Check title and price.')
  const image=await upload(files.image?.[0],'products')||(!seller&&link(b.image_url))||null
  const file=seller&&id?null:await upload(files.product_file?.[0],'secure_downloads')||(!seller&&link(b.product_file_url))||null
  if(seller&&!id&&!file)return redirect(res,back,'A product file is required.')
  const gallery=[]
  for(const f of files['gallery_images[]']||[])if(f.size)gallery.push(await upload(f,'products'))
  if(!seller)gallery.push(...(b.gallery_image_urls||'').split(/\s+/).map(link).filter(Boolean))
  const data={title,short_desc:b.short_desc||'',description:b.description||'',features:b.features||'',demo_url:link(b.demo_url)}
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
    if(!seller||!id)for(const [index,img] of gallery.entries())await q('INSERT INTO product_images(product_id,image,sort_order) VALUES(?,?,?)',[id||result.insertId,img,index])
  })
  redirect(res,back,seller?'Submitted for review.':'Product saved.')
}
export async function demo(req,res,b,files){
  const id=Number(req.query.id)
  if(!Number.isInteger(id))return res.status(400).end()
  const key='product_demo_'+id
  if(b.action==='delete_demo')await rows('DELETE FROM settings WHERE key_name=?',[key])
  else{
    const [old]=await rows('SELECT key_value FROM settings WHERE key_name=?',[key])
    const thumbnail=await upload(files.thumbnail?.[0],'products')||(b.remove_thumbnail?null:JSON.parse(old?.key_value||'{}').thumbnail)||null
    const data={display_name:b.display_name||'',preview:link(b.preview),thumbnail}
    for(const role of ['user','admin']){
      data[role]={url:link(b[role+'[url]'])}
      for(const k of ['login','password','label'])data[role][k]=b[role+'['+k+']']||''
    }
    await rows('INSERT INTO settings(key_name,key_value) VALUES(?,?) ON DUPLICATE KEY UPDATE key_value=VALUES(key_value)',[key,JSON.stringify(data)])
  }
  redirect(res,'/admin/demos.php?id='+id,'Demo updated.')
}
