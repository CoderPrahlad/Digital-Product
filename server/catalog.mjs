import {demoItems} from './demos.mjs'
import {rows} from './db.mjs'
const fields='p.id,p.title,p.slug,p.category_id,p.image,p.short_desc,p.price,p.discount_price,p.features,p.offer_ends_at,c.name cat_name'
const join=" FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.status='active' AND p.price>0"
const prices={under2k:[0,2000],'2kto5k':[2000,5000],'5kto10k':[5000,10000],above10k:[10000,null]}
const price='COALESCE(p.discount_price,p.price)'
const sorting={price_low:price+' ASC',price_high:price+' DESC',name_az:'p.title ASC',newest:'p.created_at DESC'}
export const text=v=>typeof v==='string'?v.trim():''
export function offerEnd(p,now=Date.now()){
  if(p.offer_ends_at){
    const ts=Date.parse(p.offer_ends_at.replace(' ','T')+'+05:30')
    if(Number.isFinite(ts))return ts
  }
  const offset=p.id*733000%21600000
  return (Math.floor((now+offset)/21600000)+1)*21600000-offset
}
export function filters(input){
  const cat=Number.parseInt(text(input.cat),10)
  return {q:text(input.q),cat:Number.isSafeInteger(cat)&&cat>0?cat:0,
    sort:Object.hasOwn(sorting,text(input.sort))?input.sort.trim():'relevance',
    price:Object.hasOwn(prices,text(input.price))?input.price.trim():''}
}
const timed=p=>({...p,end:offerEnd(p)})
export async function catalog(input,view='api'){
  const f=filters(input),args=[]
  let sql='SELECT '+fields+join
  if(f.q){
    sql+=' AND (p.title LIKE ? OR p.short_desc LIKE ? OR p.description LIKE ?)'
    args.push(...Array(3).fill('%'+f.q+'%'))
  }
  if(f.cat){sql+=' AND p.category_id=?';args.push(f.cat)}
  if(f.price){
    const [min,max]=prices[f.price]
    sql+=' AND '+price+'>=?';args.push(min)
    if(max!==null){sql+=' AND '+price+'<=?';args.push(max)}
  }
  sql+=' ORDER BY '+(sorting[f.sort]||'p.sort_order ASC,p.created_at DESC')
  const [products,categories,[stats]]=await Promise.all([
    rows(sql,args),
    view!=='home'?rows("SELECT c.id,c.name,COUNT(*) count FROM categories c JOIN products p ON p.category_id=c.id AND p.status='active' AND p.price>0 GROUP BY c.id,c.name ORDER BY c.name"):[],
    view!=='search'?rows("SELECT (SELECT COUNT(*) FROM products WHERE status='active' AND price>0) total,(SELECT COUNT(*) FROM orders WHERE status IN ('paid','delivered'))+100 sold"):[]
  ])
  if(view==='api')return {products:products.map(timed),categories,stats,f}
  const cards=products.map(({category_id,offer_ends_at,features,...p})=>({
    ...p,end:offerEnd({id:p.id,offer_ends_at}),
    features:(features||'').split('\n').filter(Boolean).slice(0,3).join('\n')
  }))
  if(view==='home'&&!f.cat){
    const previews=(await demoItems()).filter(p=>p.previewOnly).map(p=>({
      id:p.id,title:p.title,image:p.demo.thumbnail||p.image,previewOnly:true
    }))
    cards.push(...previews)
    stats.total+=previews.length
  }
  return view==='home'?{products:cards,stats}:{products:cards,categories,f}
}
export async function demos(){
  return (await demoItems()).flatMap(p=>{
    if(!p.published||p.demo.health?.hidden)return []
    const d=p.demo
    const links=['user','admin'].filter(k=>/^https?:\/\//i.test(d?.[k]?.url||'')).map(k=>({
      role:k,url:d[k].url,label:d[k].label||'',login:(k==='admin'||d.user?.publicCredentials===true)?d[k].login||'':'',password:(k==='admin'||d.user?.publicCredentials===true)?d[k].password||'':''
    }))
    return links.length?[{id:p.id,slug:p.slug,title:d.display_name||p.title,image:d.thumbnail||p.image,preview:d.thumbnail?'':d.preview||'',links}]:[]
  })
}
export async function detail(slug,uid){
  const [product]=await rows('SELECT '+fields+',p.description,p.demo_url'+join+' AND p.slug=? LIMIT 1',[slug])
  if(!product)return null
  const id=product.id
  const [demoRecord]=await rows('SELECT key_value FROM settings WHERE key_name=?',['product_demo_'+id])
  if(demoRecord){
    const demo=JSON.parse(demoRecord.key_value)
    product.hasDemo=demo.published!==false&&!demo.health?.hidden&&!!(demo.user?.url||demo.admin?.url)
    product.demo_url=product.hasDemo?demo.user?.url||'':''
  }
  const [gallery,reviews,related,rights]=await Promise.all([
    rows('SELECT image FROM product_images WHERE product_id=? ORDER BY sort_order,id',[id]),
    rows("SELECT u.name,r.rating,r.title,r.body,r.created_at FROM reviews r JOIN users u ON u.id=r.user_id WHERE r.product_id=? AND r.status='approved' ORDER BY r.created_at DESC",[id]),
    rows('SELECT '+fields+join+' AND p.id!=? AND p.category_id=? ORDER BY RAND() LIMIT 12',[id,product.category_id]),
    uid?rows("SELECT EXISTS(SELECT 1 FROM wishlist WHERE product_id=? AND user_id=?) liked, (SELECT id FROM orders WHERE product_id=? AND user_id=? AND status IN ('paid','delivered') AND NOT EXISTS(SELECT 1 FROM reviews WHERE user_id=? AND product_id=?) LIMIT 1) orderId",[id,uid,id,uid,uid,id]):[{}]
  ])
  return {product:timed(product),images:[product.image,...gallery.map(g=>g.image)].filter(Boolean),reviews,related,rights:rights[0]}
}
