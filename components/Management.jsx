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
const labels={id:'ID',orders_paid:'Paid Orders',order_ref:'Order Ref',title:'Product',payment_method:'Method',usage:'Used / Max',active:'Status',enabled:'Status',is_read:'Status',joined:'Joined',created_at:'Date',subscribed_at:'Subscribed',key_id:'Key ID',key_secret:'Secret key',upi_id:'UPI ID / Wallet address',upi_name:'Payee / Network',payout_upi:'UPI ID',expires_at:'Expires',orders_count:'Orders',approval_status:'Approval'}
const label=k=>labels[k]||k.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase())
const money=v=>'₹'+Number(v||0).toLocaleString('en-IN',{maximumFractionDigits:2})
function badge(value){
  return <span className="manage-badge" data-state={value}>{value==='buyer'?'🛒 ':value==='seller'?'🏪 ':''}{value}</span>
}
function cell(k,r){
  const v=r[k]
  if(k==='joined')return new Date(r.created_at.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'2-digit',month:'short',year:'numeric'})
  if(k==='details')return r.upi_id||r.key_id||'—'
  if(k==='usage')return r.used_count+' / '+(r.max_uses||'∞')
  if(k==='active'||k==='enabled')return badge(v?'active':'disabled')
  if(k==='is_read')return badge(v?'read':'unread')
  if(k==='orders_paid')return <strong className="manage-good">{v}</strong>
  if(k==='value')return r.type==='percent'?v+'%':money(v)
  if(v==null||v==='')return '—'
  if(['role','status','approval_status'].includes(k))return badge(v)
  if(['amount','price','min_order','revenue'].includes(k))return <strong>{money(v)}</strong>
  if(k==='name'||k==='code')return <strong>{v}</strong>
  if(k==='rating')return <span className="manage-rating">{'★'.repeat(Math.max(0,Math.min(5,+v)))}</span>
  if(k==='phone'&&/^[+0-9 ()-]+$/.test(v))return <a href={'https://wa.me/'+v.replace(/\D/g,'')} target="_blank" rel="noreferrer">{v}</a>
  if(k==='payment_method')return <>{v.replaceAll('_',' ')}{r.crypto_amount&&<small>{r.crypto_amount} USDT</small>}{(r.utr_number||r.razorpay_order_id)&&<small>{r.utr_number||r.razorpay_order_id}</small>}{r.payment_proof&&<a href={'/uploads/proofs/'+encodeURIComponent(r.payment_proof)} target="_blank" rel="noreferrer">View proof</a>}</>
  return String(v)
}
function Editor({section,item={},token}){
  return <form method="post" action="/admin/manage.php">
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
  if(section==='users')return <a className="btn btn-outline btn-sm" href={'/admin/user_view.php?id='+item.id}>View / Edit</a>
  if(section==='marketplace')return <a className="btn btn-outline btn-sm" href={'/admin/products.php?edit='+item.id+'#product-form'}>View Product</a>
  let buttons=commands[section]||[]
  if(section==='orders')buttons=item.status==='pending'?(item.payment_method==='razorpay'?['reject']:['approve','reject']):['paid','delivered'].includes(item.status)?['resend','refund']:[]
  if(section==='payouts'&&item.status!=='pending')buttons=[]
  if(!buttons.length)return '—'
  return <form className="manage-actions" method="post" action="/admin/manage.php">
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
    <thead><tr>{keys.map(k=><th key={k}>{k==='title'&&section==='reviews'?'Title':label(k)}</th>)}{token&&<th>Actions</th>}</tr></thead>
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
  if(!u)return <a href="/admin/users.php">Back to users</a>
  const paid=site.orders.filter(o=>['paid','delivered'].includes(o.status))
  return <><div className="admin-topbar"><h1>User: {u.name}</h1><a href="/admin/users.php" className="btn btn-outline">← Users</a></div>
    <div className="s2col"><section className="section-card"><h3>Profile</h3><Editor section="user_view" item={u} token={token}/></section>
    <section className="section-card"><h3>Summary</h3>{Object.entries({Role:badge(u.role),Joined:cell('joined',u),'Paid orders':paid.length,'Total spent':money(paid.reduce((sum,o)=>sum+Number(o.amount),0)),'Wallet balance':money(u.wallet_balance)}).map(([k,v])=><div className="summary-row" key={k}>{k}<b>{v}</b></div>)}</section></div>
    <section className="section-card"><h3>Order History</h3><Table section="history" rows={site.orders}/></section>
    <section className="section-card"><h3>Wishlist</h3><Table section="saved" rows={site.saved}/></section>
  </>
}
function Analytics({site}){
  const values=site.records.slice(0,30).reverse()
  const max=Math.max(1,...values.map(v=>v.revenue))
  const total=site.statuses.reduce((n,s)=>n+s.count,0)
  return <><div className="admin-topbar"><h1>Sales Analytics</h1></div>
    <section className="section-card"><h3>Revenue Over Time</h3>
      <div className="manage-chart">{values.map(v=><div key={v.day} title={v.day+' · '+money(v.revenue)} style={{height:Math.max(1,100*v.revenue/max)+'%'}}/>)}</div>
      <div className="manage-between">{values[0]?.day}<span>{values.at(-1)?.day}</span></div>
    </section>
    <div className="s2col"><section className="section-card"><h3>Best-Selling Products</h3><Table rows={site.top} section="top"/></section>
    <section className="section-card"><h3>Order Status</h3>{site.statuses.map(s=><div key={s.status} className="summary-row">{badge(s.status)}<progress max={total} value={s.count}/>{s.count}</div>)}</section></div>
    <Table rows={site.records} section="analytics"/>
  </>
}
export default function Management({section,site}){
  const {records,page,counts,filter}=site
  const [editing,edit]=useState(null)
  const [search,find]=useState('')
  const token=<><input type="hidden" name="csrf_token" value={site.csrf}/><input type="hidden" name="section" value={section}/></>
  if(section==='settings')return <Settings site={site} token={token}/>
  if(section==='user_view')return <Profile site={site} token={token}/>
  if(section==='analytics')return <Analytics site={site}/>
  const filterKey=section==='users'?'role':'status'
  const visible=search?records.filter(r=>Object.values(r).join(' ').toLowerCase().includes(search.toLowerCase())):records
  const pager=n=>'?page='+n+(filter?'&'+filterKey+'='+encodeURIComponent(filter):'')
  return <>
    <div className="admin-topbar"><h1>{titles[section]}</h1>
      {section==='newsletter'?<a className="btn btn-primary" href="/api/store/admin-export">Export CSV</a>:
       section==='marketplace'?<a className="btn btn-primary" href="/admin/products.php?vendor=pending">Review seller listings</a>:
       fields[section]?<button className="btn btn-primary" onClick={()=>edit({})}>+ {section==='gateways'?'Add Gateway':'Create Coupon'}</button>:
       <span className="manage-muted">{visible.length} shown</span>}
    </div>
    {editing&&<section className="section-card" key={editing.id||'new'}><h3>{editing.id?'Edit Gateway':section==='gateways'?'Add Gateway':'Create Coupon'}<button className="btn btn-sm btn-outline" style={{float:'right'}} onClick={()=>edit(null)}>Close</button></h3><Editor section={section} item={editing} token={token}/></section>}
    {counts&&<nav className="role-filter">
      {Object.entries({all:Object.values(counts).reduce((n,c)=>n+c,0),...(section==='users'?{buyer:0,seller:0}:{}),...counts}).map(([k,n])=><a key={k} href={'?'+filterKey+'='+encodeURIComponent(k)} className={'btn btn-sm '+(filter===k?'btn-primary':'btn-outline')}>{k==='buyer'?'Buyers':k==='seller'?'Sellers':label(k)} ({n})</a>)}
    </nav>}
    {section==='orders'&&<div className="order-search"><input className="form-control" type="search" placeholder="Search orders on this page" aria-label="Search orders" value={search} onChange={e=>find(e.target.value)}/></div>}
    <Table section={section} rows={visible} token={token} edit={item=>{edit(item);window.scrollTo(0,0)}}/>
    <div className="manage-between">{page>0&&<a href={pager(page-1)}>← Previous</a>} {records.length===50&&<a href={pager(page+1)}>Next →</a>}</div>
  </>
}
