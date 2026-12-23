import {management} from './management.mjs'
import {rows} from './db.mjs'
export async function staffData(site,p,s){
  site.management=await management(p.staff,s)
  if(p.staff==='categories')site.categories=await rows('SELECT c.id,c.name,COUNT(p.id) product_count FROM categories c LEFT JOIN products p ON p.category_id=c.id GROUP BY c.id,c.name ORDER BY c.name')
  if(p.staff==='demos'){
    site.items=[{id:-1,title:'Khevle Coder',status:'standalone'},...await rows('SELECT id,title,status,image FROM products ORDER BY title')]
    site.manage=p.manage
    for(const i of site.items){
      let demo
      try{demo=JSON.parse(s['product_demo_'+i.id]||'null')}catch{}
      i.saved=!!(demo?.user?.url||demo?.admin?.url)
      if(i.saved && p.manage)i.demo=demo
    }
    site.items=site.items.filter(i=>i.saved===p.manage)
  }
  if(p.staff==='products'){
    site.items=await rows("SELECT p.id,p.title,p.image,p.price,p.discount_price,p.view_count,p.seller_base_price,IF(COALESCE(p.file_path,'')<>'',1,0) has_file,p.slug,p.status,p.approval_status,p.seller_id,p.created_at,c.name cname,u.name sname,u.email semail FROM products p LEFT JOIN categories c ON c.id=p.category_id LEFT JOIN users u ON u.id=p.seller_id ORDER BY p.sort_order,p.created_at DESC")
    site.categories=await rows('SELECT id,name FROM categories ORDER BY name')
    for(const item of site.items)item.earning=(item.seller_base_price||item.price)*(1-Number(s.vendor_commission_percent||0)/100)
    if(p.edit){
      site.edit=(await rows('SELECT id,title,category_id,slug,short_desc,description,features,price,discount_price,offer_ends_at,demo_url,status,sort_order,image,file_path FROM products WHERE id=?',[p.edit]))[0]||null
      site.gallery=await rows('SELECT id,image FROM product_images WHERE product_id=?',[p.edit])
    }
  }
  if(p.staff!=='dashboard')return
  const today=new Date(Date.now()+19800000).toISOString().slice(0,10)
  const fYear=p.fy||Number(today.slice(0,4)),fMonth=p.fm||Number(today.slice(5,7)),fMode=p.mode
  const filter=fMode==='alltime'?'%':String(fYear)+(fMode==='year'?'':'-'+String(fMonth).padStart(2,'0'))+'%'
  const [statuses,[users],[products],topProds,recentOrders,daily,[rev]]=await Promise.all([
    rows('SELECT status,COUNT(*) n,SUM(amount) revenue FROM orders WHERE created_at LIKE ? GROUP BY status',[filter]),
    rows("SELECT COUNT(*) totalUsers,COUNT(IF(role='seller',1,NULL)) totalSellers,COUNT(IF(role='buyer',1,NULL)) totalBuyers FROM users"),
    rows('SELECT COUNT(*) totalProducts FROM products'),
    rows("SELECT title,COUNT(*) sales,SUM(amount) rev FROM orders o JOIN products p ON p.id=o.product_id WHERE o.status IN ('paid','delivered') AND o.created_at LIKE ? GROUP BY p.id,title ORDER BY sales DESC LIMIT 5",[filter]),
    rows('SELECT order_ref,u.name uname,p.title ptitle,o.amount,o.status,o.created_at FROM orders o JOIN users u ON o.user_id=u.id JOIN products p ON p.id=o.product_id ORDER BY o.created_at DESC LIMIT 10'),
    rows('SELECT DATE(created_at) day,COUNT(*) n FROM users WHERE created_at LIKE ? GROUP BY DATE(created_at) ORDER BY day',[filter]),
    rows("SELECT COALESCE(SUM(amount),0) thisWeekRev,COALESCE(SUM(IF(DATE(created_at)=?,amount,0)),0) todayRev FROM orders WHERE created_at>=DATE_SUB(?,INTERVAL 6 DAY) AND status IN ('paid','delivered')",[today,today])
  ])
  const count=k=>statuses.find(x=>x.status===k)?.n||0
  site.metrics={...users,...products,...rev,topProds,recentOrders,today,fMode,fMonth,fYear,monthName:new Date(fYear,fMonth-1,1).toLocaleString('en',{month:'long'}),
    userLabels:daily.map(r=>r.day),userData:daily.map(r=>r.n),totalOrders:statuses.reduce((n,r)=>n+r.n,0),
    pendingOrders:count('pending'),deliveredOrders:count('delivered'),cancelledOrders:count('rejected'),refundedOrders:count('refunded'),
    totalRevenue:statuses.reduce((n,r)=>n+(['paid','delivered'].includes(r.status)?r.revenue:0),0),
    statusLabels:statuses.map(x=>x.status),statusData:statuses.map(x=>x.n),statusColors:['#818cf8','#10b981','#f59e0b','#ef4444','#38bdf8','#aaa']}
}
