import {rows} from './db.mjs'
import {randomInt} from 'node:crypto'

export const newDemoId=()=>-randomInt(2,2**46)

export function parseDemos(records,products){
  const legacy=new Map(products.map(p=>[Number(p.id),p]))
  legacy.set(-1,{title:'Khevle Coder',status:'active'})
  const items=[]
  for(const {key_name,key_value} of records){
    if(!/^product_demo_-?[0-9]+$/.test(key_name))continue
    const id=Number(key_name.slice(13))
    const product=legacy.get(id)
    let demo
    try{demo=JSON.parse(key_value)}catch{continue}
    if(!demo?.user?.url&&!demo?.admin?.url)continue
    const published=demo.published??(id < -1||product?.status==='active')
    const status=!published?'private':demo.health?.hidden?'hidden':demo.health?.failures?'retrying':'active'
    const previewOnly=product?.status==='active'&&product.price===0&&published&&!demo.health?.hidden
    items.push({id,previewOnly,title:demo.display_name||product?.title||'Untitled demo',slug:product?.status==='active'&&product.price>0?product.slug||null:null,image:product?.image||null,status,published,demo})
  }
  return items
}

export async function demoItems(){
  const records=await rows("SELECT key_name,key_value FROM settings WHERE key_name LIKE 'product_demo_%' ORDER BY key_name DESC")
  const ids=records.map(r=>Number(r.key_name.slice(13))).filter(n=>n>0&&Number.isSafeInteger(n))
  const products=ids.length?await rows('SELECT id,title,image,status,slug,price FROM products WHERE id NOT IN (SELECT product_id FROM store_archived_products) AND id IN ('+ids.map(()=>'?').join(',')+')',ids):[]
  return parseDemos(records,products)
}
