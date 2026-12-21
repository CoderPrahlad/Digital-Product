import {useState,Fragment} from 'react'

const types={upi:'Manual — UPI ID (customer pays & submits UTR)',razorpay:'Automatic — Razorpay-compatible (UPI/Card/Netbanking via API)',watchpays:'Automatic — WatchPays',crypto:'Crypto — USDT (customer pays & submits TXID)'}
const names={upi:'Manual UPI',crypto:'Crypto',razorpay:'Automatic — Razorpay',watchpays:'Automatic — WatchPays'}
function GatewayForm({item,token,cancel}){
  const [type,set]=useState(item.type||'upi')
  const manual=type==='upi'||type==='crypto'
  const same=type===item.type
  function field(name,label,placeholder,kind='text'){
    const secret=name==='key_secret'
    return <div className="form-group" key={name}><label htmlFor={name}>{label}</label>
      <input className="form-control" id={name} name={name} type={kind} required={!(secret&&same)} autoComplete={secret?'new-password':'off'}
        defaultValue={same&&!secret?item[name]||'':''} placeholder={secret&&same?'Leave blank to keep existing secret':placeholder}/></div>
  }
  return <section className="section-card gateway-editor"><h3>{item.id?'Edit Gateway':'Add New Gateway'}</h3>
    <form method="post" action="/admin/manage.php">{token}<input type="hidden" name="id" value={item.id||0}/>
      <div className="form-row">
        <div className="form-group"><label htmlFor="gateway-name">Gateway Name *</label><input id="gateway-name" className="form-control" name="name" required defaultValue={item.name||''} placeholder="Gateway name"/></div>
        <div className="form-group"><label htmlFor="gateway-type">Gateway Type *</label><select id="gateway-type" className="form-control" name="type" value={type} onChange={e=>set(e.target.value)}>{Object.entries(types).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
      </div>
      <div className="form-row" key={type}>{manual?<>{field('upi_id',type==='upi'?'UPI ID':'Wallet address',type==='upi'?'yourname@upi':'USDT address')}{field('upi_name',type==='upi'?'Payee Name (shown to customer)':'Network',type==='upi'?'Your Business Name':'TRC20 (Tron)')}</>:<>{field('key_id',type==='watchpays'?'Merchant ID':'Key ID','Enter ID')}{field('key_secret',type==='watchpays'?'Merchant Secret':'Key Secret','Enter secret','password')}</>}</div>
      <div className="form-group"><label htmlFor="sort_order">Sort Order</label><input id="sort_order" className="form-control" type="number" name="sort_order" defaultValue={item.sort_order??0}/><p className="form-hint">Lower numbers show first at checkout when multiple UPI methods are enabled.</p></div>
      <button className="btn btn-primary" name="action" value="save">{item.id?'Save Changes':'Add Gateway'}</button> {item.id&&<button type="button" className="btn btn-outline" onClick={cancel}>Cancel</button>}
    </form>
  </section>
}
export function Gateways({site,token}){
  const [item,edit]=useState({})
  return <><div className="admin-topbar"><h1>Payment Gateways</h1></div>
    <GatewayForm key={item.id||0} item={item} token={token} cancel={()=>edit({})}/>
    <div className="table-wrap commerce-list"><table><thead><tr>{['Name','Type','Details','Status','Actions'].map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{site.records.map(g=><tr key={g.id}>
      <td><strong>{g.name}</strong></td><td><strong style={{fontSize:12,textTransform:'uppercase'}}>{names[g.type]||g.type}</strong></td>
      <td className="gateway-detail">{['upi','crypto'].includes(g.type)?g.upi_id:g.key_id}{g.type==='crypto'&&' · '+g.upi_name}</td>
      <td><form method="post" action="/admin/manage.php">{token}<input type="hidden" name="id" value={g.id}/><button className={'btn btn-sm '+(+g.enabled?'btn-success':'btn-outline')} name="action" value="toggle">{+g.enabled?'✅ Enabled':'Disabled'}</button></form></td>
      <td><form method="post" action="/admin/manage.php">{token}<input type="hidden" name="id" value={g.id}/>
        <button type="button" className="btn btn-sm btn-outline" onClick={()=>{edit(g);document.querySelector('.gateway-editor').scrollIntoView({block:'start'})}}>Edit</button> <button name="action" value="delete" className="btn btn-sm btn-danger">Delete</button></form></td>
    </tr>)}</tbody></table></div>
    <Pager site={site}/>
  </>
}
function Pager({site}){
  const link=n=>'?'+new URLSearchParams({page:n,status:site.filter||'all',q:site.search||''})
  return <div className="manage-between">{site.page>0&&<a href={link(site.page-1)}>← Previous</a>}{site.records.length===50&&<a href={link(site.page+1)}>Next →</a>}</div>
}
export function Orders({site,token,Actions}){
  const {records,counts={},filter='all',search=''}=site
  const [selected,select]=useState([])
  const [opened,open]=useState([])
  const ids=records.map(o=>o.id)
  const total=Object.values(counts).reduce((a,b)=>a+Number(b),0)
  return <><div className="admin-topbar"><h1>Orders <small>({total} total)</small> {!!+counts.pending&&<span className="manage-badge" data-state="pending">{counts.pending} pending</span>}</h1>
    <nav className="order-tabs">{['all','pending','paid','delivered','rejected','refunded'].map(k=><a key={k} className={'btn btn-sm '+(filter===k?'btn-primary':'btn-outline')} href={'?'+new URLSearchParams({status:k,q:search})}>{k[0].toUpperCase()+k.slice(1)}</a>)}</nav></div>
    <form className="order-search" method="get"><input type="hidden" name="status" value={filter}/><input className="form-control" name="q" type="search" aria-label="Search orders" defaultValue={search} placeholder="Search by ref, name, email, UTR, payment ID..."/><button className="btn btn-primary btn-sm">Search</button></form>
    {!!selected.length&&<div className="bulk-bar show"><span className="bulk-count">{selected.length} selected</span><button className="bulk-btn bulk-approve" onClick={()=>open(selected)}>Manage selected</button><button className="bulk-btn bulk-clear" onClick={()=>{select([]);open([])}}>Clear</button></div>}
    <div className="table-wrap commerce-list"><table><thead><tr><th className="cb-col"><input type="checkbox" className="order-cb" aria-label="Select all on page" checked={!!ids.length&&selected.length===ids.length} onChange={e=>select(e.target.checked?ids:[])}/></th>{['Ref','User','Product','Amount','Method','Status','Date','Action'].map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{!records.length&&<tr><td colSpan={9} className="manage-empty">No orders found.</td></tr>}
    {records.map(o=>{
      const active=opened.includes(o.id)
      const date=new Date(String(o.created_at).slice(0,16).replace(' ','T')+':00Z')
      return <Fragment key={o.id}><tr>
        <td className="cb-col"><input type="checkbox" className="order-cb" aria-label={'Select '+o.order_ref} checked={selected.includes(o.id)} onChange={e=>select(e.target.checked?[...selected,o.id]:selected.filter(id=>id!==o.id))}/></td>
        <td><code>{o.order_ref}</code></td><td>{o.name||o.email}</td><td>{o.title}</td><td><strong style={{color:'#a78bfa'}}>₹{Number(o.amount).toLocaleString('en-IN')}</strong></td><td style={{textTransform:'capitalize'}}>{o.payment_method}</td><td><span className="manage-badge" data-state={o.status}>{o.status}</span></td>
        <td>{date.toLocaleString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</td>
        <td><button className="btn btn-sm btn-primary" aria-expanded={active} onClick={()=>open(active?opened.filter(id=>id!==o.id):[...opened,o.id])}>{active?'Close':'Manage'}</button></td>
      </tr>{active&&<tr><td colSpan={9}><div className="manage-between"><div><strong>{o.email}</strong><p>{[o.utr_number,o.razorpay_order_id,o.razorpay_payment_id,o.crypto_amount&&o.crypto_amount+' USDT'].filter(Boolean).join(' · ')}</p>{o.payment_proof&&<a target="_blank" rel="noreferrer" href={'/uploads/proofs/'+encodeURIComponent(o.payment_proof)}>View proof</a>}</div><Actions section="orders" item={o} token={token}/></div></td></tr>}</Fragment>
    })}</tbody></table></div><Pager site={site}/></>
}

