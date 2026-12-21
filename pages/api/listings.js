import {unavailable} from '../../server/context.mjs'
import {current,valid,notice,random,origin} from '../../server/session.mjs'
import {transaction} from '../../server/db.mjs'
import {store} from '../../server/files.mjs'
import {settings} from '../../server/context.mjs'
export const config={api:{bodyParser:false}}
const https=v=>typeof v==='string'&&/^https:\/\//i.test(v)&&v.length<=255?v:null
export default async function handler(req,res){
  if(req.query.staff!=='1'&&await unavailable(req,res))return
  if(req.method!=='POST'||req.headers.origin!==origin())return res.status(403).end()
  const staff=req.query.staff==='1'
  const u=await current(req,staff)
  if(!u||(!staff&&u.role!=='seller'))return res.status(403).end()
  const chunks=[]
  let bytes=0
  for await(const chunk of req){
    bytes+=chunk.length
    if(bytes>32*1024*1024)return res.status(413).end()
    chunks.push(chunk)
  }
  const form=await new Response(Buffer.concat(chunks),{headers:{'content-type':req.headers['content-type']}}).formData()
  const b=Object.fromEntries(form)
  req.body=b
  if(!valid(req))return res.status(403).end()
  const back=staff?'/admin/products.php':'/dashboard.php?tab=listings'
  const s=await settings()
  try{
    await transaction(async q=>{
      if(staff&&b.delete_image)return q('DELETE FROM product_images WHERE id=?',[b.delete_image])
      if(staff&&b.approve_vendor)return q("UPDATE products SET status='active',approval_status='approved',reject_reason=NULL WHERE id=? AND seller_id IS NOT NULL",[b.approve_vendor])
      if(staff&&b.reject_vendor)return q("UPDATE products SET status='inactive',approval_status='rejected',reject_reason=? WHERE id=? AND seller_id IS NOT NULL",[b.reject_reason,b.reject_vendor])
      if(b.delete){
        const r=await q('DELETE FROM products WHERE id=? AND NOT EXISTS(SELECT 1 FROM orders WHERE product_id=?)'+(staff?'':' AND seller_id=?'),staff?[b.delete,b.delete]:[b.delete,b.delete,u.id])
        if(!r.affectedRows)throw Error('Cannot delete')
        return
      }
      const id=Number(staff?b.edit_id:b.edit_product)||0
      const [old]=id?await q('SELECT * FROM products WHERE id=? FOR UPDATE',[id]):[]
      if(id&&(!old||(!staff&&old.seller_id!==u.id)))throw Error('Not found')
      const price=Number(staff?b.price:old?.seller_base_price||b.base_price)
      if(!b.title?.trim()||!Number.isFinite(price)||price<=0)throw Error('Check price')
      const file=await store(b.product_file)||(staff&&https(b.product_file_url))||old?.file_path||null
      if(!file&&!staff)throw Error('Missing file')
      const image=await store(b.image,true)||(staff&&https(b.image_url))||old?.image||null
      const values={title:b.title.trim(),short_desc:b.short_desc||'',description:b.description||'',features:b.features||'',demo_url:https(b.demo_url)||'',image,file_path:file}
      if(staff||!id)Object.assign(values,{category_id:b.category_id||null,slug:staff&&b.slug||old?.slug||random().slice(0,14),price:staff?price:Math.round(price*(1+Number(s.vendor_buyer_fee_percent||10)/100))})
      if(staff)Object.assign(values,{discount_price:b.discount_price||null,offer_ends_at:b.offer_ends_at||null,status:b.status==='active'?'active':'inactive',sort_order:Number(b.sort_order)||0})
      else Object.assign(values,{seller_id:u.id,seller_base_price:price,status:'inactive',approval_status:'pending'})
      const keys=Object.keys(values)
      const result=id?await q('UPDATE products SET '+keys.map(k=>k+'=?').join(',')+' WHERE id=?',[...Object.values(values),id]):await q('INSERT INTO products('+keys.join(',')+') VALUES ('+keys.map(()=>'?').join(',')+')',Object.values(values))
      const images=staff?String(b.gallery_image_urls||'').split(/\r?\n/).map(https).filter(Boolean):[]
      for(const f of form.getAll('gallery_images[]'))if(f.size)images.push(await store(f,true))
      for(const item of images)await q('INSERT INTO product_images(product_id,image) VALUES (?,?)',[id||result.insertId,item])
    })
    notice(res,'Listing updated.',back)
  }catch(e){console.error('Listing failed',e.code||e.name);notice(res,'Check product details and file storage. Products with orders cannot be deleted.',back)}
}
