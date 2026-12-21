import {rows,transaction} from './db.mjs'
import {redirect} from './session.mjs'
import {listing,demo,removeListing} from './listings.mjs'
const paid="status IN ('paid','delivered')"
export async function chart(p){
  if(p.type==='sales')return (await rows("SELECT COALESCE(SUM(IF(MONTH(created_at)=? AND YEAR(created_at)=?,amount,0)),0) month,COALESCE(SUM(IF(created_at>=NOW()-INTERVAL 7 DAY,amount,0)),0) week,COALESCE(SUM(IF(DATE(created_at)=CURDATE(),amount,0)),0) today FROM orders WHERE "+paid,[+p.month,+p.year]))[0]
  const start=Date.parse(p.start),end=Date.parse(p.end)
  if(!Number.isFinite(start+end)||end-start>366*86400000)return {}
  const series=await rows('SELECT DATE(created_at) d,SUM(amount) n FROM orders WHERE '+paid+' AND DATE(created_at) BETWEEN ? AND ? GROUP BY DATE(created_at)',[p.start,p.end])
  const labels=[],values=[]
  for(let day=start;day<=end;day+=86400000){
    const date=new Date(day).toISOString().slice(0,10)
    labels.push(date.slice(5));values.push(series.find(r=>r.d===date)?.n||0)
  }
  return {labels,values}
}
async function metrics(p){
  const today=new Date(Date.now()+19800000).toISOString().slice(0,10)
  const fYear=p.fy||+today.slice(0,4),fMonth=p.fm||+today.slice(5,7),fMode=p.mode||'month'
  const period=fMode==='alltime'?'1':fMode==='year'?'YEAR(created_at)=?':'YEAR(created_at)=? AND MONTH(created_at)=?'
  const args=fMode==='alltime'?[]:fMode==='year'?[fYear]:[fYear,fMonth]
  const [[counts],statuses,topProds,recentOrders,users,sales]=await Promise.all([
    rows("SELECT COUNT(*) totalUsers,COUNT(IF(role='seller',1,NULL)) totalSellers,COUNT(IF(role='buyer',1,NULL)) totalBuyers,(SELECT COUNT(*) FROM products WHERE id NOT IN (SELECT product_id FROM store_archived_products)) totalProducts FROM users"),
    rows('SELECT status,COUNT(*) n,SUM(amount) rev FROM orders WHERE '+period+' GROUP BY status',args),
    rows('SELECT p.title,COUNT(*) sales,SUM(o.amount) rev FROM orders o JOIN products p ON p.id=o.product_id WHERE o.'+paid+' AND '+period.replaceAll('created_at','o.created_at')+' GROUP BY p.id,p.title ORDER BY sales DESC LIMIT 6',args),
    rows('SELECT u.name uname,p.title ptitle,o.order_ref,o.amount,o.status,o.created_at FROM orders o JOIN users u ON u.id=o.user_id JOIN products p ON p.id=o.product_id ORDER BY o.created_at DESC LIMIT 8'),
    rows('SELECT DATE(created_at) d,COUNT(*) n FROM users WHERE '+period+' GROUP BY DATE(created_at) ORDER BY d',args),
    chart({type:'sales',year:fYear,month:fMonth})
  ])
  const count=s=>statuses.find(r=>r.status===s)?.n||0
  return {...counts,today,fYear,fMonth,fMode,monthName:new Date(fYear,fMonth-1,1).toLocaleString('en',{month:'long'}),topProds,recentOrders,
    thisWeekRev:sales.week,todayRev:sales.today,totalRevenue:statuses.reduce((a,r)=>a+(['paid','delivered'].includes(r.status)?r.rev:0),0),
    totalOrders:statuses.reduce((a,r)=>a+r.n,0),pendingOrders:count('pending'),deliveredOrders:count('delivered'),cancelledOrders:count('rejected'),refundedOrders:count('refunded'),
    statusLabels:statuses.map(r=>r.status),statusData:statuses.map(r=>r.n),statusColors:['#6366f1','#f59e0b','#10b981','#ef4444','#3b82f6'],
    userLabels:users.map(r=>r.d),userData:users.map(r=>r.n)}
}
export async function staffData(p,s){
  if(p.staff==='dashboard')return {metrics:await metrics(p)}
  if(p.staff==='categories')return {categories:await rows('SELECT c.id,c.name,COUNT(p.id) product_count FROM categories c LEFT JOIN products p ON p.category_id=c.id AND p.id NOT IN (SELECT product_id FROM store_archived_products) GROUP BY c.id,c.name ORDER BY c.name')}
  if(p.staff==='products'){
    const items=await rows("SELECT p.id,p.title,p.image,p.price,p.discount_price,p.view_count,p.seller_base_price,IF(COALESCE(p.file_path,'')<>'',1,0) has_file,p.slug,p.status,p.approval_status,p.seller_id,p.created_at,c.name cname,u.name sname,u.email semail FROM products p LEFT JOIN categories c ON c.id=p.category_id LEFT JOIN users u ON u.id=p.seller_id WHERE p.id NOT IN (SELECT product_id FROM store_archived_products) ORDER BY p.sort_order,p.created_at DESC")
    for(const i of items)if(i.seller_id)i.earning=(i.seller_base_price||i.price)*(1-(+s.vendor_commission_percent||20)/100)
    const categories=await rows('SELECT id,name FROM categories ORDER BY name')
    const [edit]=p.edit?await rows('SELECT * FROM products WHERE id=? AND id NOT IN (SELECT product_id FROM store_archived_products)',[p.edit]):[]
    const gallery=edit?await rows('SELECT id,image FROM product_images WHERE product_id=? ORDER BY sort_order,id',[p.edit]):[]
    return {items,categories,edit:edit||null,gallery}
  }
  if(p.staff==='demos'){
    const items=[{id:-1,title:'Khevle Coder',status:'standalone'},...await rows('SELECT id,title,status,image FROM products WHERE id NOT IN (SELECT product_id FROM store_archived_products) ORDER BY title')]
    const saved=new Map((await rows("SELECT key_name,key_value FROM settings WHERE key_name LIKE 'product_demo_%'")).map(r=>[r.key_name,r.key_value]))
    const result={items}
    for(const i of items){
      let d={}
      try{d=JSON.parse(saved.get('product_demo_'+i.id)||'{}')||{}}catch{}
      Object.assign(i,{saved:!!Object.keys(d).length,demo_name:d.display_name||i.title,thumbnail:d.thumbnail||null,preview:d.preview||''})
      if(i.id===p.id)Object.assign(result,{selected:i,demo:d})
    }
    return result
  }
  return {}
}
export async function staffAction(req,res,action,b,files){
  if(action==='staff-demo')return demo(req,res,b,files)
  if(action==='staff-category'){
    if(b.action==='delete')await transaction(async q=>{
      await q('UPDATE products SET category_id=NULL WHERE category_id=?',[b.id])
      await q('DELETE FROM categories WHERE id=?',[b.id])
    })
    else if(b.name?.trim())await rows(b.action==='add'?'INSERT INTO categories(name) VALUES(?)':'UPDATE categories SET name=? WHERE id=?',b.action==='add'?[b.name.trim()]:[b.name.trim(),b.id])
    return redirect(res,'/admin/categories.php','Categories updated.')
  }
  if(action==='staff-product'){
    if(b.delete)return redirect(res,'/admin/products.php',await removeListing(b.delete))
    else if(b.delete_image)await rows('DELETE FROM product_images WHERE id=? AND product_id=?',[b.delete_image,b.pid])
    else if(b.approve_vendor||b.reject_vendor)await rows('UPDATE products SET approval_status=?,status=?,reject_reason=? WHERE id=? AND seller_id IS NOT NULL AND id NOT IN (SELECT product_id FROM store_archived_products)',[b.approve_vendor?'approved':'rejected',b.approve_vendor?'active':'inactive',b.reject_reason||'',b.approve_vendor||b.reject_vendor])
    else return listing(res,b,files)
    return redirect(res,'/admin/products.php')
  }
  res.status(404).end()
}
