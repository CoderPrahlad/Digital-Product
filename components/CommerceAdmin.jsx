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
  if(site.order!==undefined)return <OrderDetails site={site} token={token}/>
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
        <td><a className="btn btn-sm btn-primary" href={'?id='+o.id}>Manage</a></td>
      </tr>{active&&<tr><td colSpan={9}><div className="manage-between"><div><strong>{o.email}</strong><p>{[o.utr_number,o.razorpay_order_id,o.razorpay_payment_id,o.crypto_amount&&o.crypto_amount+' USDT'].filter(Boolean).join(' · ')}</p>{o.payment_proof&&<a target="_blank" rel="noreferrer" href={'/uploads/proofs/'+encodeURIComponent(o.payment_proof)}>View proof</a>}</div><Actions section="orders" item={o} token={token}/></div></td></tr>}</Fragment>
    })}</tbody></table></div><Pager site={site}/></>
}

function PaymentProof({file}){
  const [open,setOpen]=useState(false)
  const [failed,setFailed]=useState(false)
  return <div style={{marginTop:16}}>
    <p>Payment Proof:</p>
    <button type="button" className="btn btn-sm btn-outline" aria-expanded={open} aria-controls="order-proof" onClick={()=>{setFailed(false);setOpen(!open)}}>
      {open?'Hide Screenshot':'View Screenshot'}
    </button>
    <div id="order-proof" hidden={!open} style={{marginTop:12}}>
      {open&&(failed?<p role="alert">Could not load the screenshot. Close and reopen to retry.</p>:
        <img src={'/uploads/proofs/'+encodeURIComponent(file)} alt="Payment screenshot" onError={()=>setFailed(true)}
          style={{display:'block',maxWidth:'100%',height:'auto',borderRadius:10,margin:'auto'}}/>)}
    </div>
  </div>
}
function OrderDetails({site,token}){
  const o=site.order
  const back=<a className="btn btn-outline btn-sm" href="/admin/orders.php">← Back to Orders</a>
  if(!o)return <div className="admin-topbar"><h1>Order not found</h1>{back}</div>
  const paid=['paid','delivered'].includes(o.status)
  const date=new Date(String(o.created_at).slice(0,16).replace(' ','T')+':00Z')
  const fields=[
    ['User',o.name+' ('+o.email+')'],['Product',o.title],['Amount','₹'+Number(o.amount).toLocaleString('en-IN',{maximumFractionDigits:2})],
    ['Method',o.payment_method],['UTR',o.utr_number],['Razorpay ID',o.razorpay_payment_id||o.razorpay_order_id],
    ...(o.crypto_amount?[['USDT',o.crypto_amount]]:[]),
    ['Status',<span className="manage-badge" data-state={o.status}>{o.status}</span>],
    ['License Key',<code>{o.license_key||'—'}</code>],['Downloads',(o.download_count||0)+'/'+o.max_downloads],
    ['Date',date.toLocaleString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).replace(',','')]
  ]
  function action(value,title,warning){
    const danger=['delete','refund','reject'].includes(value)
    const button='btn btn-block '+(danger?'btn-danger':value==='approve'?'btn-success':'btn-outline')
    return <form method="post" action="/admin/manage.php">{token}
      <input type="hidden" name="id" value={o.id}/><input type="hidden" name="order_ref" value={o.order_ref}/>
      <input type="hidden" name="detail" value="1"/><input type="hidden" name="status" value={o.status}/>
      <input type="hidden" name="action" value={value}/>
      {warning?<details open={site.decision===value||undefined}><summary className={button}>{title}</summary>
        <p>{warning}</p>
        {value==='refund'&&<input className="form-control" name="note" aria-label="Refund reason" placeholder="Reason (optional)"/>}
        <button className={button} name="confirm_delete" value={value==='delete'?'yes':'no'}>Confirm {value==='approve'?'approval':value==='reject'?'rejection':value==='refund'?'refund':'deletion'}</button>
      </details>:<button className={button}>{title}</button>}
    </form>
  }
  return <>
    <div className="admin-topbar"><h1 style={{overflowWrap:'anywhere'}}>Order: {o.order_ref}</h1>{back}</div>
    <div className="s2col order-detail">
      <section className="section-card"><h3>Order Details</h3>
        <dl>{fields.map(([key,val])=><div className="order-field" key={key}><dt>{key}</dt><dd>{val||'—'}</dd></div>)}</dl>
        {o.payment_proof&&<PaymentProof key={o.id} file={o.payment_proof}/>}
      </section>
      <section className="section-card order-controls"><h3>Actions</h3>
        {paid?<><div className="alert alert-success">Payment verified. {o.status==='delivered'||+o.email_sent?'File delivered.':'Delivery email not confirmed.'}</div>
          <a className="btn btn-outline btn-sm btn-block" href={'/admin/download_file.php?id='+o.product_id} target="_blank" rel="noreferrer">Test Download Link</a>
          {action('resend','📧 Resend Delivery Email')}
          {action('refund','↩️ Cancel Order & Refund','Credit ₹'+o.amount+' to the customer’s store wallet and revoke download access?')}
        </>:o.status==='pending'?<>
          <div className="alert">Payment pending verification.</div>
          {o.payment_method!=='razorpay'&&action('approve','Approve & Deliver','Confirm you have verified the payment of ₹'+o.amount+'.')}
          {action('reject','Reject Order','Reject this pending payment?')}
        </>:<div className="alert">Order status: {o.status}</div>}
        <hr/>{action('delete','🗑️ Delete Order','Permanently delete order '+o.order_ref+'? This cannot be undone and will not issue a refund.')}
      </section>
    </div>
  </>
}
