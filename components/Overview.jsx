import {useState,useEffect} from 'react'
import {icons} from './Icons'
const money=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2})
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
export function Line({labels,values}){
  const max=Math.max(1,...values),step=480/Math.max(values.length-1,1)
  const y=v=>175-v/max*150
  return <svg viewBox="0 0 540 208" style={{width:'100%',marginTop:20}} role="img" aria-label={'Chart, total '+values.reduce((a,b)=>a+b,0)}>
    {[0,.25,.5,.75,1].map(t=><g key={t}><path stroke="currentColor" opacity=".12" d={'M42 '+y(max*t)+'h480'}/><text x="0" y={y(max*t)+4} fill="currentColor" fontSize="11">{+(max*t).toFixed(2)}</text></g>)}
    <polyline fill="none" stroke="#818cf8" strokeWidth="3" points={values.map((v,i)=>[42+i*step,y(v)].join(',')).join(' ')}/>
    {values.map((v,i)=><g key={i}><circle cx={42+i*step} cy={y(v)} r="3" fill="#818cf8"><title>{`${labels[i]} · ${v}`}</title></circle>{i%Math.ceil(values.length/6)===0&&<text x={42+i*step} y="200" textAnchor="middle" fill="currentColor" fontSize="11">{labels[i]}</text>}</g>)}</svg>
}
function Panel({title,href,children}){
  return <section className="cc"><div className="cc-title">{href&&<a style={{float:'right',fontSize:12}} href={'/admin/'+href+'.php'}>View All</a>}{title}</div>{children}</section>
}
function Revenue({today}){
  const [days,set]=useState(30),[offset,move]=useState(0),[series,show]=useState(null)
  const date=n=>new Date(Date.parse(today)-n*86400000).toISOString().slice(0,10)
  const start=date(offset+days-1),end=date(offset)
  useEffect(()=>{
    const controller=new AbortController()
    show(null)
    fetch('/admin/dashboard_chart.php?start='+start+'&end='+end,{signal:controller.signal}).then(r=>r.json()).then(s=>show(s.labels?s:false)).catch(e=>{if(e.name!=='AbortError')show(false)})
    return ()=>controller.abort()
  },[start,end])
  return <Panel title="Revenue Overview"><div className="ac-period"><button aria-label="Previous period" onClick={()=>move(offset+days)}>‹</button><select value={days} onChange={e=>{set(+e.target.value);move(0)}}>{[30,60,120,180].map(n=><option value={n} key={n}>Last {n} Days</option>)}</select><button aria-label="Next period" disabled={!offset} onClick={()=>move(offset-days)}>›</button></div>
    <p className="cc-sub">{start} – {end}</p>{series?<Line {...series}/>:series===null?'Loading…':'Chart unavailable'}</Panel>
}
function Ring({background,value,label}){
  return <div className="ac-ring" style={{background:background||'var(--border)'}}><div><strong>{value}</strong>{label}</div></div>
}
export default function Overview({d}){
  const metrics=[['Total Users',d.totalUsers,d.userGrowth,7],['Total Vendors',d.totalSellers,'Active sellers',3],['Total Products',d.totalProducts,d.prodGrowth,1],['Total Orders',d.totalOrders,d.orderGrowth,5],['Sales',money(d.totalRevenue),d.fMode==='month'?d.monthName:d.fMode==='year'?String(d.fYear):'All time',8],
   ['Pending Orders',d.pendingOrders,'pending',5],['Delivered Orders',d.deliveredOrders,'delivered',5],['Total Sales',money(d.totalRevenue),d.revGrowth,6],['Cancelled Orders',d.cancelledOrders,'rejected',5],['Refunded Orders',d.refundedOrders,'refunded',5]]
  const [offset,month]=useState(0)
  const current=new Date(d.today)
  const date=new Date(Date.UTC(current.getUTCFullYear(),current.getUTCMonth()-offset,1))
  const m=date.getUTCMonth()+1,year=date.getUTCFullYear()
  const [sales,setSales]=useState(null)
  useEffect(()=>{
    const c=new AbortController()
    setSales(null)
    fetch('/admin/dashboard_chart.php?type=sales&month='+m+'&year='+year,{signal:c.signal})
      .then(r=>r.json()).then(s=>setSales(typeof s.month==='number'?s.month:false))
      .catch(e=>{if(e.name!=='AbortError')setSales(false)})
    return ()=>c.abort()
  },[m,year])
  const total=sales+d.thisWeekRev+d.todayRev
  const split=total?'conic-gradient(#818cf8 '+sales/total*100+'%,#10b981 0 '+(sales+d.thisWeekRev)/total*100+'%,#3b82f6 0)':null
  let sum=0
  const stops=d.statusData.map((n,i)=>{const start=sum;sum+=n*100/d.totalOrders;return d.statusColors[i]+' '+start+'% '+sum+'%'})
  return <div className="ds"><header className="ds-top"><div><h1>Dashboard</h1><p>Sales, orders and customer activity</p></div>
    <form className="ds-filter" onChange={e=>e.currentTarget.requestSubmit()}>
      <select name="mode" aria-label="Period" defaultValue={d.fMode}><option value="month">This Month</option><option value="year">This Year</option><option value="alltime">All Time</option></select>
      <select name="fm" aria-label="Month" defaultValue={d.fMonth}>{months.map((n,i)=><option key={n} value={i+1}>{n}</option>)}</select>
      <select name="fy" aria-label="Year" defaultValue={d.fYear}>{Array.from({length:Math.max(7,+d.today.slice(0,4)-d.fYear+1)},(_,i)=><option key={i}>{+d.today.slice(0,4)-i}</option>)}</select>
    </form></header>
    {[0,5].map(start=><div className="ds-grid5" key={start}>{metrics.slice(start,start+5).map(([label,val,n,icon],i)=><div className="ds-card" key={label}>
    <div className="ds-icon" style={{background:'#8080ff21',color:['#b69bfa','#2dd4bf','#60a5fa','#fbbf24','#22d3ee'][i]}}>{icons[icon]}</div><div className="ds-body"><div className="ds-label">{label}</div><div className="ds-val">{val}</div>
    {typeof n==='number'?<span className={'badge '+(n<0?'down':'up')}>{n}% vs last month</span>:start?<a className="ds-link" href={'/admin/orders.php?status='+n}>View all →</a>:<span className="badge info">{n}</span>}</div></div>)}</div>)}
    <div className="row3"><Revenue today={d.today}/><Panel title="Order Status Distribution"><Ring value={d.totalOrders} label="Total Orders" background={stops.length?'conic-gradient('+stops.join(',')+')':null}/>
    {d.statusLabels.map((s,i)=><div key={s} style={{color:d.statusColors[i]}}>{s} · {d.statusData[i]}</div>)}{!stops.length&&<p className="report-note">No orders in this period</p>}</Panel>
    <Panel title="Sales Overview"><div className="ac-period"><button aria-label="Previous month" onClick={()=>month(offset+1)}>‹</button>{months[m-1]} {year}<button aria-label="Next month" disabled={!offset} onClick={()=>month(offset-1)}>›</button></div>
    <Ring value={sales===null?'…':sales===false?'Unavailable':money(sales)} label="Total Sales" background={split}/><div className="ac-split"><span>{money(d.thisWeekRev)}<br/>This Week</span><span>{money(d.todayRev)}<br/>Today</span></div></Panel></div>
    <div className="row4"><Panel title="Top Selling Products" href="products">{!d.topProds.length&&<p className="report-empty">No sales yet.</p>}{d.topProds.map((p,i)=><div className="ac-line" key={i}><b>{p.title}</b>{p.sales} sales · {money(p.rev)}</div>)}</Panel>
    <Panel title="New Users" href="users"><Line labels={d.userLabels} values={d.userData}/><div className="ac-split"><span>{d.totalBuyers}<br/>Total Buyers</span><span>{d.totalSellers}<br/>Total Sellers</span></div></Panel>
    <Panel title="Recent Orders" href="orders">{!d.recentOrders.length&&<p className="report-empty">No orders yet.</p>}{d.recentOrders.map(o=><div className="ac-line" key={o.order_ref}><b>{o.uname} · {o.ptitle}</b>{money(o.amount)} · {o.status} · {o.created_at}</div>)}</Panel></div>
  </div>
}