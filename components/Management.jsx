import WebsiteAnalytics from './WebsiteAnalytics'
import {Orders,Gateways} from './CommerceAdmin'
import {Line} from './Overview'
import {icons} from './Icons'
import {useState} from 'react'
import Settings from './Settings'

const titles={users:'Users',user_view:'User Profile',orders:'Orders',marketplace:'Marketplace',payouts:'Vendor Payouts',reviews:'Product Reviews',messages:'Messages',coupons:'Coupon Codes',gateways:'Payment Gateways',analytics:'Sales Analytics',newsletter:'Newsletter Subscribers'}
const fields={
  gateways:['name','type','key_id','key_secret','upi_id','upi_name','sort_order'],
  coupons:['code','type','value','min_order','max_uses','expires_at'],
  user_view:['name','email','phone','password']
}
const commands={
  reviews:['approve','reject','delete'],messages:['read','delete'],newsletter:['unsubscribe','delete'],
  payouts:['paid','rejected'],coupons:['toggle','delete'],gateways:['toggle','delete']
}
const columns={
  vendors:'vendor payout_upi total_products total_sales total_earned unpaid',
  users:'id name email phone role orders_paid joined',
  orders:'order_ref email title amount payment_method status created_at',
  reviews:'product name rating title body status',
  messages:'name email phone subject message created_at is_read',
  marketplace:'id title email price approval_status status',
  payouts:'email payout_upi payout_note amount note status created_at',
  coupons:'code type value min_order usage expires_at active',
  gateways:'name type details enabled',
  newsletter:'email name subscribed_at status',
  history:'order_ref title amount payment_method status created_at',
  saved:'title price created_at',
  analytics:'day orders_count revenue',
  top:'title sales revenue'
}
const labels={total_products:"Products",total_sales:"Sales",id:'ID',orders_paid:'Paid Orders',order_ref:'Order Ref',title:'Product',payment_method:'Method',usage:'Used / Max',active:'Status',enabled:'Status',is_read:'Status',joined:'Joined',created_at:'Date',subscribed_at:'Subscribed',key_id:'Key ID',key_secret:'Secret key',upi_id:'UPI ID / Wallet address',upi_name:'Payee / Network',payout_upi:'UPI ID',expires_at:'Expires',orders_count:'Orders',approval_status:'Approval'}
const label=k=>labels[k]||k.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase())
const money=v=>'₹'+Number(v||0).toLocaleString('en-IN',{maximumFractionDigits:2})
function badge(value){
  return <span className="manage-badge" data-state={value}>{value==='buyer'?'🛒 ':value==='seller'?'🏪 ':''}{value}</span>
}
function cell(k,r){
  const v=r[k]
  if(k==='vendor')return <><strong>{r.name}</strong><small>{r.email}</small></>
  if(k==='payout_upi'&&!v)return <span style={{color:'var(--danger)'}}>Not set</span>
  if(k==='unpaid'||k==='total_earned')return <span style={k==='unpaid'?{color:'var(--success)',fontWeight:700}:undefined}>&#8377;{Number(v).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</span>
  if(k==='joined')return new Date(r.created_at.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'2-digit',month:'short',year:'numeric'})
  if(k==='details')return r.upi_id||r.key_id||'—'
  if(k==='usage')return r.used_count+' / '+(r.max_uses||'∞')
  if(k==='active'||k==='enabled')return badge(v?'active':'disabled')
  if(k==='is_read')return badge(v?'read':'unread')
  if(k==='orders_paid')return <strong className="manage-good">{v}</strong>
  if(k==='value')return r.type==='percent'?v+'%':money(v)
  if(v==null||v==='')return '—'
  if(k==='role'&&['buyer','seller'].includes(v))return <span className="user-role" data-role={v}>{v==='buyer'?<>&#128722; Buyer</>:<>&#127978; Seller</>}</span>
  if(['role','status','approval_status'].includes(k))return badge(v)
  if(['unpaid','total_earned','amount','price','min_order','revenue'].includes(k))return <strong>{money(v)}</strong>
  if(k==='name'||k==='code')return <strong>{v}</strong>
  if(k==='rating')return <span className="manage-rating">{'★'.repeat(Math.max(0,Math.min(5,+v)))}</span>
  if(k==='phone'&&/^[+0-9 ()-]+$/.test(v))return <a href={'https://wa.me/'+v.replace(/\D/g,'')} target="_blank" rel="noreferrer">{v}</a>
  if(k==='payment_method')return <>{v.replaceAll('_',' ')}{r.crypto_amount&&<small>{r.crypto_amount} USDT</small>}{(r.utr_number||r.razorpay_order_id)&&<small>{r.utr_number||r.razorpay_order_id}</small>}{r.payment_proof&&<a href={'/uploads/proofs/'+encodeURIComponent(r.payment_proof)} target="_blank" rel="noreferrer">View proof</a>}</>
  return String(v)
}
function Editor({section,item={},token}){
  return <form method="post" action="/coder/manage.php">
    {token}<input type="hidden" name="id" value={item.id||0}/>
    <div className="form-row">{fields[section].map(k=><div key={k} className="form-group"><label htmlFor={k}>{label(k)}</label>
      {k==='type'?<select className="form-control" id={k} name={k} defaultValue={item[k]}>
        {(section==='coupons'?['percent','fixed']:['upi','crypto','razorpay','watchpays']).map(t=><option key={t} value={t}>{label(t)}</option>)}
      </select>:<input className="form-control" id={k} defaultValue={item[k]??''} name={k} required={['name','email','value','code'].includes(k)}
        placeholder={item.id&&['password','key_secret'].includes(k)?'Leave blank to keep current value':''}
        autoComplete={['key_secret','password'].includes(k)?'new-password':'off'} type={['key_secret','password'].includes(k)?'password':k==='expires_at'?'datetime-local':k==='email'?'email':'text'}/>}
    </div>)}</div>
    <button className="btn btn-primary" name="action" value="save">{section==='coupons'?'Create Coupon':section==='user_view'?'Save Changes':'Save Gateway'}</button>
  </form>
}
function Actions({section,item,token,edit}){
  if(section==='vendors')return <a className="btn btn-primary btn-sm" href={'/coder/user_view.php?id='+item.id}>Manage &rarr;</a>
  if(section==='users')return <a className="btn btn-outline btn-sm" href={'/coder/user_view.php?id='+item.id}>View</a>
  if(section==='marketplace')return <a className="btn btn-outline btn-sm" href={'/coder/products.php?edit='+item.id+'#product-form'}>View Product</a>
  let buttons=commands[section]||[]
  if(section==='orders')buttons=item.status==='pending'?(item.payment_method==='razorpay'?['reject']:['approve','reject']):['paid','delivered'].includes(item.status)?['resend','refund']:[]
  if(section==='payouts'&&item.status!=='pending')buttons=[]
  if(!buttons.length)return '—'
  return <form className="manage-actions" method="post" action="/coder/manage.php">
    {token}<input type="hidden" name="id" value={item.id}/><input type="hidden" name="order_ref" value={item.order_ref||''}/>
    {section==='gateways'&&<button type="button" className="btn btn-sm btn-outline" onClick={()=>edit(item)}>Edit</button>}
    {['orders','payouts'].includes(section)&&<input name="note" className="form-control" aria-label="Note" placeholder="Note" onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}}/>}
    {buttons.map(a=>{
      const text=a==='refund'?'Refund to wallet':a==='paid'?'Mark paid':a==='toggle'?((item.enabled||item.active)?'Disable':'Enable'):label(a)
      return section==='payouts'||(section==='orders'&&a!=='resend')?<details key={a}>
        <summary className="btn btn-sm btn-outline">{text}</summary>

        <button className="btn btn-sm btn-primary" name="action" value={a}>Confirm {text} · {money(item.amount)}</button>
      </details>:<button key={a} className={'btn btn-sm '+(a==='delete'?'btn-danger':'btn-outline')} name="action" value={a}>{text}</button>
    })}
  </form>
}
function Table({section,rows,token,edit}){
  const keys=columns[section].split(' ')
  return <div className="table-wrap manage-table"><table>
    <thead><tr>{keys.map(k=><th key={k}>{k==='title'&&section==='reviews'?'Title':label(k)}</th>)}{token&&<th>{section==='vendors'?'Action':'Actions'}</th>}</tr></thead>
    <tbody>
      {!rows.length&&<tr><td className="manage-empty" colSpan={keys.length+Number(!!token)}>No records found.</td></tr>}
      {rows.map((item,i)=><tr key={item.id||i}>
        {keys.map(k=><td key={k} data-field={k}>{cell(k,item)}</td>)}
        {token&&<td><Actions section={section} item={item} token={token} edit={edit}/></td>}
      </tr>)}
    </tbody>
  </table></div>
}
function Profile({site,token}){
  const u=site.records[0]
  if(!u)return <a href="/coder/users.php">Back to users</a>
  const paid=site.orders.filter(o=>['paid','delivered'].includes(o.status))
  return <><div className="admin-topbar"><h1>User: {u.name}</h1><a href="/coder/users.php" className="btn btn-outline">← Users</a></div>
    <div className="s2col"><section className="section-card"><h3>Profile</h3><Editor section="user_view" item={u} token={token}/></section>
    <section className="section-card"><h3>Summary</h3>{Object.entries({Role:badge(u.role),Joined:cell('joined',u),'Paid orders':paid.length,'Total spent':money(paid.reduce((sum,o)=>sum+Number(o.amount),0)),'Wallet balance':money(u.wallet_balance)}).map(([k,v])=><div className="summary-row" key={k}>{k}<b>{v}</b></div>)}</section></div>
    <section className="section-card"><h3>Order History</h3><Table section="history" rows={site.orders}/></section>
    <section className="section-card"><h3>Wishlist</h3><Table section="saved" rows={site.saved}/></section>
  </>
}
function Marketplace({site}){
  const {vendors,withdrawals,records}=site
  const [tab,set]=useState(withdrawals.length?0:records.length?1:2)
  const sum=k=>vendors.reduce((n,v)=>n+Number(v[k]),0)
  const tabs=['Pending Withdrawals','Pending Approvals','All Vendors']
  const lists=[withdrawals,records,vendors]
  return <>
    <div className="admin-topbar"><h1>Marketplace</h1></div>
    <div className="stat-grid">{[vendors.length,money(sum('unpaid')),withdrawals.length+records.length,sum('total_sales')].map((n,i)=><div key={i} className="stat-card"><div className="stat-icon" style={{color:['#a78bfa','#10d499',n?'#fbbf24':'#10d499','#60a5fa'][i],background:['#a78bfa20','#10d49920',n?'#fbbf2420':'#10d49920','#60a5fa20'][i]}}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={['M15 21v-2a6 6 0 00-12 0v2M9 3a4 4 0 100 8 4 4 0 100-8M16 4a4 4 0 010 7M17 14q5 1 5 7','M5 4h14M5 9h14M6 4h4a5 5 0 010 10H6l8 8',n?'M12 6v6l4 2M22 12a10 10 0 11-20 0 10 10 0 0120 0':'M8 12l3 3 6-7M22 12a10 10 0 11-20 0 10 10 0 0120 0','M2 3h4l3 13h10l3-10H7M11 20a1 1 0 11-2 0 1 1 0 012 0M20 20a1 1 0 11-2 0 1 1 0 012 0'][i]}/></svg></div><div><h3>{n}</h3><p>{['Total Vendors','Total Unpaid',n?'Pending':'All caught up!','Total Sales'][i]}</p></div></div>)}</div>
    <nav className="stabs-wrap">{tabs.map((name,i)=>(i===2||lists[i].length>0)&&<button key={name} className={'stab-btn'+(tab===i?' active':'')} onClick={()=>set(i)}>{name} ({lists[i].length})</button>)}</nav>
    <section className="section-card"><h3>{tabs[tab]} ({lists[tab].length})</h3>
      {tab===1&&<a className="btn btn-primary btn-sm" href="/coder/products.php?vendor=pending">Review seller listings</a>}
      <Table section={['payouts','marketplace','vendors'][tab]} rows={lists[tab]} token={<><input type="hidden" name="csrf_token" value={site.csrf}/><input type="hidden" name="section" value={tab===0?'payouts':'marketplace'}/></>}/>
    </section>
  </>
}
function Analytics({site}){
  const [period,set]=useState(0)
  const {stats,statuses,top,records,today}=site
  const end=new Date(today+'T00:00Z')
  const values=Array(period?12:30).fill(0)
  const labels=values.map((_,i)=>{
    const date=new Date(end),offset=values.length-1-i
    if(period===2)date.setUTCMonth(date.getUTCMonth()-offset,1)
    else date.setUTCDate(date.getUTCDate()-offset*(period?7:1))
    return date.toISOString().slice(5,period===2?7:10)
  })
  for(const row of records){
    const date=new Date(row.day+'T00:00Z')
    const age=period===2?(end.getUTCFullYear()-date.getUTCFullYear())*12+end.getUTCMonth()-date.getUTCMonth():Math.floor((end-date)/(86400000*(period?7:1)))
    if(age>=0&&age<values.length)values[values.length-1-age]+=Number(row.revenue)
  }
  const total=statuses.reduce((n,s)=>n+Number(s.count),0)
  const colors=['#8054ff','#10b981','#38bdf8','#f59e0b','#f87171','#ec4899']
  let start=0
  const ring=statuses.map((s,i)=>{
    const from=start
    start+=360*s.count/total
    return colors[i%colors.length]+' '+from+'deg '+start+'deg'
  })
  const max=Math.max(1,...top.map(p=>p.sales))
  return <><WebsiteAnalytics/><div className="an-topbar"><h1>Sales Analytics</h1><div className="period-tabs">{['Daily','Weekly','Monthly'].map((p,i)=><button key={p} onClick={()=>set(i)} className={'period-tab'+(i===period?' active':'')}>{p}</button>)}</div></div>
    <div className="an-stat-grid">{[money(stats.revenue),money(stats.monthly),money(stats.weekly),stats.paid,statuses.find(s=>s.status==='pending')?.count||0].map((n,i)=><div key={i} className="an-stat" style={{'--accent-grad':'linear-gradient(90deg,'+colors[i]+','+colors[i]+'99)'}}><span className="an-stat-icon" style={{color:colors[i]}}>{icons[[6,8,8,5,5][i]]}</span><div className="an-stat-val">{n}</div><div className="an-stat-label">{['All-Time Revenue','This Month','This Week','Paid Orders','Pending Orders'][i]}</div></div>)}</div>
    <section className="an-chart-card"><h3>📊 Revenue Over Time <small style={{marginLeft:'auto',color:'var(--muted)'}}>{['Last 30 days','Last 12 weeks','Last 12 months'][period]}</small></h3>
      <div style={{maxWidth:820,margin:'auto'}}><Line labels={labels} values={values}/></div>
    </section>
    <div className="an-bottom"><section className="an-chart-card"><h3>🏆 Best-Selling Products</h3>{top.map((p,i)=><div className="product-bar" key={i}><div className="product-bar-header"><strong>{p.title}</strong><span>{p.sales} sold · {money(p.revenue)}</span></div><div className="product-bar-track"><div className="product-bar-fill" style={{width:p.sales/max*100+'%'}}/></div></div>)}</section>
    <section className="an-chart-card"><h3>🍩 Order Status</h3><div className="status-ring" style={{background:ring.length?'conic-gradient('+ring.join(',')+')':'var(--border)'}}/><div className="donut-legend">{statuses.map((s,i)=><div key={s.status} className="donut-legend-item"><span className="donut-legend-dot" style={{background:colors[i%colors.length]}}/>{label(s.status)} · {s.count}</div>)}</div></section></div>
  </>
}
export default function Management({section,site}){
  const {records,page,counts,filter}=site
  const [editing,edit]=useState(null)
  const token=<><input type="hidden" name="csrf_token" value={site.csrf}/><input type="hidden" name="section" value={section}/></>
  if(section==='orders')return <Orders site={site} token={token} Actions={Actions}/>
  if(section==='gateways')return <Gateways site={site} token={token}/>
  if(section==='settings')return <Settings site={site} token={token}/>
  if(section==='user_view')return <Profile site={site} token={token}/>
  if(section==='marketplace')return <Marketplace site={site}/>
  if(section==='analytics')return <Analytics site={site}/>
  const filterKey=section==='users'?'role':'status'
  const visible=records
  const pager=n=>'?page='+n+(filter?'&'+filterKey+'='+encodeURIComponent(filter):'')
  return <>
    <div className="admin-topbar"><h1>{titles[section]}</h1>
      {section==='newsletter'?<a className="btn btn-primary" href="/api/store/admin-export">Export CSV</a>:
       fields[section]?<button className="btn btn-primary" onClick={()=>edit({})}>+ {section==='gateways'?'Add Gateway':'Create Coupon'}</button>:
       <span className="manage-muted">{visible.length} shown</span>}
    </div>
    {editing&&<section className="section-card" key={editing.id||'new'}><h3>{editing.id?'Edit Gateway':section==='gateways'?'Add Gateway':'Create Coupon'}<button className="btn btn-sm btn-outline" style={{float:'right'}} onClick={()=>edit(null)}>Close</button></h3><Editor section={section} item={editing} token={token}/></section>}
    {counts&&<nav className="role-filter">
      {Object.entries({all:Object.values(counts).reduce((n,c)=>n+c,0),...(section==='users'?{buyer:0,seller:0}:{}),...counts}).map(([k,n])=><a key={k} href={'?'+filterKey+'='+encodeURIComponent(k)} className={'btn btn-sm '+(filter===k?'btn-primary':'btn-outline')}>{k==='buyer'?'Buyers':k==='seller'?'Sellers':label(k)} ({n})</a>)}
    </nav>}
    <Table section={section} rows={visible} token={token} edit={item=>{edit(item);window.scrollTo(0,0)}}/>
    <div className="manage-between">{page>0&&<a href={pager(page-1)}>← Previous</a>} {records.length===50&&<a href={pager(page+1)}>Next →</a>}</div>
  </>
}
