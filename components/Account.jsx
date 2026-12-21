import {SellerReferral,SellerAccount,SellerEarnings} from './SellerPanels'
import Head from 'next/head'
import {submitListing} from './sellerUpload'
import {useRef,useState} from 'react'
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2})
const fileURL=f=>/^https:\/\//i.test(f)?f:'/uploads/products/'+encodeURIComponent(f)
const product=p=>'/product.php?slug='+encodeURIComponent(p.slug)
function Stats({values}){
  return <div className="ac-grid">{Object.entries(values).map(([label,value])=><div className="ac-card" key={label}>{label}<strong>{value}</strong></div>)}</div>
}
function Field({label,type='text',...props}){
  return <label>{label}{type==='textarea'?<textarea className="form-control" {...props}/>:<input className="form-control" type={type} {...props}/>}</label>
}
function Form({csrf,action,id=1,title,children,button,upload}){
  const cache=useRef(null)
  const [busy,progress]=useState('')
  const [error,report]=useState('')
  async function submit(e){
    e.preventDefault()
    if(busy)return
    report('')
    try{await submitListing(e.currentTarget,cache,progress)}
    catch(err){progress('');report(err.message)}
  }
  return <form className={upload?'section-card seller-editor':'ac-card'} onSubmit={upload?submit:undefined} method="post" action="/account-action.php" encType={upload?'multipart/form-data':undefined}>
    <input type="hidden" name="csrf_token" value={csrf}/><input type="hidden" name={action} value={id}/>
    {upload?<h3>{title}</h3>:<h2>{title}</h2>}{children}
    {error&&<p className="alert alert-error" role="alert">{error}</p>}
    <button disabled={!!busy} className={'btn '+(action==='save_payout'?'btn-outline btn-sm':action==='request_withdraw'?'btn-primary btn-sm':'btn-primary')}>{busy||button}</button>
    {upload&&!busy&&<> <a href="?tab=listings" className="btn btn-outline">Cancel</a></>}
  </form>
}
function Listing({d,csrf}){
  const [price,set]=useState(0)
  const p=d.edit||{}
  if(d.tab==='edit'&&!p.id)return <p>Product unavailable.</p>
  return <Form csrf={csrf} upload action={p.id?'edit_product':'submit_product'} id={p.id} title={p.id?'Edit Product':'Add Product'} button={p.id?'\uD83D\uDCBE Save & Resubmit':'Submit for Approval'}>
    <div className="ac-grid"><Field name="title" label="Title" defaultValue={p.title} required/>
    {!p.id&&<><label>Category<select name="category_id" className="form-control"><option value="">Select category</option>{d.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <div><Field type="number" name="base_price" min="1" label="Your Price (₹)" required onChange={e=>set(Number(e.target.value))}/>
    Buyer pays {money(Math.round(price*(1+d.buyerFeePct/100)))} · You earn {money(Math.round(price*(1-d.commissionPct/100)))}</div></>}
    <Field name="demo_url" type="url" label="Demo URL" defaultValue={p.demo_url}/></div>
    <Field name="short_desc" label="Short description" defaultValue={p.short_desc}/>
    <div className="ac-grid"><Field name="description" type="textarea" label="Full description" defaultValue={p.description}/><Field type="textarea" name="features" label="Features (one per line)" defaultValue={p.features}/></div>
    <div className="ac-grid"><Field type="file" accept=".png,.jpg,.jpeg,.webp,.gif" name="image" label="Thumbnail Image"/>
    {!p.id&&<Field name="product_file" type="file" label="Product File * (any format, up to 300 MB)" required/>}</div>
    {!p.id&&<Field name="gallery_images[]" type="file" accept=".png,.jpg,.jpeg,.webp,.gif" multiple label="Gallery Screenshots (optional, up to 5; 4 MB total including thumbnail)"/>}
  </Form>
}
function Wishlist({items,csrf}){
  const [list,set]=useState(items)
  const [error,show]=useState('')
  if(!list.length)return <Empty wishlist/>
  async function remove(id,e){
    e.currentTarget.disabled=true
    try{
      const r=await fetch('/api/wishlist.php',{method:'POST',body:new URLSearchParams({action:'toggle',product_id:id,csrf_token:csrf})})
      const data=await r.json()
      if(data.ok&&!data.in_wishlist)return set(list=>list.filter(p=>p.id!==id))
      throw Error()
    }catch{show('Could not remove this item. Refresh and try again.')}
  }
  return <>{error&&<p role="alert">{error}</p>}{!list.length&&<p>Your wishlist is empty. <a href="/#products">Browse Products</a></p>}
    {list.map(p=><div className="ac-line" key={p.id}><a href={product(p)}>{p.image&&<img loading="lazy" decoding="async" alt="" src={fileURL(p.image)}/>}{p.title}</a>{money(+p.discount_price||p.price)}<a className="btn btn-primary" href={product(p)}>View Product</a><button className="btn btn-outline" onClick={e=>remove(p.id,e)}>Remove</button></div>)}</>
}
const paths={
  orders:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5',
  wishlist:'M12 21 4 13C-2 6 6 0 12 6c6-6 14 0 8 7Z',
  referral:'M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M19 7v6 M16 10h6',
  account:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0',
  shop:'M4 8h16l1 13H3L4 8z M8 10V7a4 4 0 0 1 8 0v3'
}
function Icon({name}){
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}
function Buyer({d,tabs,tab,children}){
  const initials=d.name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase()
  const counts={orders:d.orders.length,wishlist:d.wishlist.length}
  return <div className="buyer">
    <Head><link rel="stylesheet" href="/account.css"/></Head>
    <div className="buyer-heading"><h1>My Dashboard</h1><a href="/#products"><Icon name="shop"/>Browse Products <span aria-hidden="true">&rarr;</span></a></div>
    <div className="buyer-layout">
      <aside className="buyer-sidebar">
        <div className="buyer-person"><span aria-hidden="true">{initials}</span><div><strong>{d.name}</strong><small>{d.me.email}</small></div></div>
        <nav aria-label="My dashboard">{Object.entries(tabs).map(([key,label])=><a href={'/dashboard.php?tab='+key} key={key} aria-current={tab===key?'page':undefined}>
          <Icon name={key}/>{label}{counts[key]!=null&&<small>{counts[key]}</small>}
        </a>)}</nav>
      </aside>
      <section className="buyer-content"><h2>{tabs[tab]}</h2>{children}</section>
    </div>
  </div>
}
function Empty({wishlist=false}){
  return <div className="buyer-empty">
    <span><Icon name={wishlist?'wishlist':'orders'}/></span>
    <h3>{wishlist?'Your wishlist is empty':'No orders yet'}</h3>
    <p>{wishlist?'Save products you like to find them here.':'Your purchases and download links will appear here.'}</p>
    <a className="btn btn-primary" href="/#products">Explore Products &rarr;</a>
  </div>
}
function Content({d,site,tab}){
  const {me}=d,{csrf}=site
  const [copied,copy]=useState(false)
  if(site.role==='seller'){
    if(tab==='account')return <SellerAccount d={d} site={site}/>
    if(tab==='referral')return <SellerReferral d={d} site={site}/>
    if(tab==='earnings')return <SellerEarnings d={d} site={site}/>
  }
  if(tab==='wishlist')return <Wishlist csrf={csrf} items={d.wishlist}/>
  if(tab==='account')return <div className="ac-grid">
    <Form csrf={csrf} action="update_account" title="Account details" button="Update details">
      <Field name="email" type="email" required label="Email address" defaultValue={me.email}/><Field name="phone" label="Phone / WhatsApp" defaultValue={me.phone}/>
      <Field name="current_password" type="password" label="Current password" required/>
    </Form>
    <Form csrf={csrf} action="update_password" title="Change password" button="Change password">
      <Field name="current_password" type="password" label="Current password" required/>
      <Field name="new_password" type="password" label="New password" required minLength={6}/><Field name="confirm_password" type="password" label="Confirm new password" required minLength={6}/>
    </Form></div>
  if(tab==='referral')return <><Stats values={{Referrals:d.refStats.total,Earned:money(d.refStats.earned),Wallet:money(me.wallet_balance)}}/>
    <div className="ac-line"><input className="form-control" readOnly aria-label="Referral link" value={d.refLink} onFocus={e=>e.target.select()}/><button className="btn btn-primary" onClick={async()=>{try{await navigator.clipboard.writeText(d.refLink);copy(true)}catch{copy(false)}}}>{copied?'Copied':'Copy link'}</button><a href={'https://wa.me/?text='+encodeURIComponent(d.refLink)}>Share on WhatsApp</a></div>
    <h2>Referrals</h2>{d.refUsers.map((u,i)=><div className="ac-line" key={i}><b>{u.name}</b>{u.created_at} · {money(u.earned)}</div>)}
    <h2>Wallet history</h2>{d.wallet.map((w,i)=><div className="ac-line" key={i}><b>{w.description||w.type}</b>{w.created_at} · {money(w.amount)}</div>)}</>
  if(tab==='orders')return <>{!d.orders.length&&<Empty/>}
    {d.orders.map(o=><div key={o.order_ref} className="ac-line buyer-order"><a href={product(o)}>{o.image&&<img loading="lazy" decoding="async" alt="" src={fileURL(o.image)}/>}{o.title}<br/><small>{o.order_ref} · {o.created_at}</small></a>
    <b>{money(o.amount)}</b><span className="buyer-status" data-status={o.status}>{o.status}</span>
    {o.download_token&&<a className="btn btn-primary" href={'/download.php?'+new URLSearchParams({token:o.download_token,ref:o.order_ref})}>Download</a>}
    {o.status==='rejected'&&<a href={'https://wa.me/'+site.wa+'?text='+encodeURIComponent('Order '+o.order_ref+' rejected')}>Support</a>}</div>)}</>
  if(tab==='edit'||tab==='sell')return <Listing d={d} csrf={csrf}/>
  const summary=<SellerStats d={d} earnings/>
  if(tab==='earnings')return <>{summary}<div className="ac-grid">
    <Form csrf={csrf} action="save_payout" title="Payout details" button="Save details"><Field label="UPI ID" name="payout_upi" defaultValue={me.payout_upi}/><Field name="payout_note" label="Bank details / note" defaultValue={me.payout_note}/></Form>
    {d.pending?<p className="ac-card">Withdrawal pending · {money(d.pending)}</p>:es.unpaid_balance>=50?<Form csrf={csrf} action="request_withdraw" title="Request withdrawal" button="Request withdrawal">
    <Field type="number" name="withdraw_amount" label="Amount (₹)" required min="50" max={Math.floor(es.unpaid_balance)} defaultValue={Math.floor(es.unpaid_balance)}/><Field name="withdraw_note" label="Note"/></Form>:<p className="ac-card">Minimum withdrawal ₹50</p>}</div>
    <h2>Withdrawal history</h2>{d.withdrawals.map((w,i)=><div key={i} className="ac-line"><b>{money(w.amount)}</b>{w.status} · {w.note} · {w.created_at}</div>)}</>
return null
}
function SellerProducts({d,overview,csrf}){
  const rows=overview?d.products.slice(0,5):d.products
  const columns=overview?['Thumbnail','Title','Price','Status','Actions']:['#','Thumbnail','Title','Base Price','Buyer Pays','You Earn','Status','Actions']
  return <section className="section-card">
    {overview&&<div className="admin-topbar" style={{marginBottom:14}}><h3>📦 My Products</h3><a className="btn btn-primary btn-sm" href="?tab=sell">+ Add Product</a></div>}
    {!rows.length?<p className="seller-empty">No products yet. <a href="?tab=sell">Add your first product →</a></p>:
      <div className="table-wrap"><table><thead><tr>{columns.map(c=><th key={c}>{c}</th>)}</tr></thead>
      <tbody>{rows.map((p,i)=>{
        const price=+p.seller_base_price||+p.price
        const live=p.approval_status==='approved'&&p.status==='active'
        const status=live?'Live':p.approval_status==='approved'?'Inactive':p.approval_status==='pending'?'Pending':'Rejected'
        return <tr key={p.id}>
          {!overview&&<td>{i+1}</td>}
          <td>{p.image?<img className="seller-thumb" src={fileURL(p.image)} loading="lazy" alt=""/>:'—'}</td>
          <td><strong>{p.title}</strong>{status==='Rejected'&&<small style={{display:'block'}}>{p.reject_reason}</small>}</td>
          <td>{money(price)}</td>
          {!overview&&<><td>{money(p.price)}</td><td>{money(price*(1-d.commissionPct/100))}</td></>}
          <td><span className={'badge '+(live?'badge-active':status==='Pending'?'seller-pending':'seller-off')}>{status}</span></td>
          <td><div className="seller-actions"><a className={overview?"btn btn-sm btn-outline":"btn btn-sm btn-primary"} href={'?tab=edit&pid='+p.id}>✏️ Edit</a>
            {live&&<a className="btn btn-sm btn-outline" href={product(p)} target="_blank" rel="noopener">👁 View</a>}
            {!overview&&<form method="post" action="/account-action.php"><input type="hidden" name="csrf_token" value={csrf}/><button className="btn btn-sm btn-danger" name="delete_product" value={p.id}>Delete</button></form>}
          </div></td>
        </tr>
      })}</tbody></table></div>}
    {overview&&d.products.length>5&&<p style={{textAlign:'center',marginTop:10}}><a href="?tab=listings">View all {d.products.length} products →</a></p>}
  </section>
}
const balance=n=>'₹'+Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})
function SellerStats({d}){
  const values=[balance(d.es.unpaid_balance),balance(d.es.total_earned),d.es.total_sales,d.products.length]
  return <div className="seller-stat-grid">{['Unpaid Balance','Total Earned','Total Sales','My Products'].map((name,i)=>
    <div className="section-card" key={name}><div style={{color:['#34d399','#a78bfa'][i]}}>{values[i]}</div><div>{name}</div></div>)}</div>
}
function Sales({items}){
  return <section className="section-card"><h3>&#128202; Sales Ledger</h3>{items.length?<div className="table-wrap"><table><thead><tr>{['Product','Buyer Paid','You Earned','Payout','Date'].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>
    {items.map((s,i)=><tr key={i}><td>{s.title}</td><td>{balance(s.buyer_amount)}</td><td style={{color:'#34d399'}}>{balance(s.seller_amount)}</td><td>{s.payout_status}</td><td>{s.created_at}</td></tr>)}
  </tbody></table></div>:<p className="seller-empty">No sales yet.</p>}</section>
}
export default function Account({site,data:d,view}){
  const [open,set]=useState(false)
  if(site.role!=='seller'||view!=='dashboard'){
    const tabs={orders:'My Orders',wishlist:'My Wishlist',referral:'Referral',account:'Account'}
    const tab=Object.hasOwn(tabs,d.tab)?d.tab:'orders'
    return <Buyer d={d} tabs={tabs} tab={tab}><Content site={site} d={d} tab={tab}/></Buyer>
  }
  const tabs={overview:'📊 Overview',listings:'📦 My Products',earnings:'💰 Earnings',referral:'🤝 Referral',account:'👤 Account'}
  const titles={...tabs,overview:'👋 Welcome, '+d.name+'!',sell:tabs.listings,edit:'✏️ Edit Product',earnings:'💰 Earnings & Payouts',referral:'🤝 Referral Program',account:'👤 Account Settings'}
  const tab=Object.hasOwn(titles,d.tab)?d.tab:'overview'
  const active=['sell','edit'].includes(tab)?'listings':tab
  return <div className="admin-layout seller-panel"><Head><title>Seller Dashboard — {site.site}</title>
    {['/assets/css/style.css','/admin/assets/admin.css','/assets/css/panels.css','/account.css','/seller.css'].map(href=><link key={href} rel="stylesheet" href={href}/>)}</Head>
    <div className="admin-mobile-bar"><a href="/" className="logo">⚡ {site.site}</a><button className="admin-hamburger" aria-expanded={open} aria-label="Menu" onClick={()=>set(!open)}>☰</button></div>
    {open&&<div className="admin-sidebar-overlay open" onClick={()=>set(false)}/>}
    <aside id="sellerSidebar" className={'admin-sidebar'+(open?' open ac-open':'')}><button className="ac-menu btn" onClick={()=>set(false)}>Close ×</button><a className="logo" href="/">⚡ {site.site}</a>
      <div className="panel-label">Seller dashboard</div><nav className="sidebar-nav">{Object.entries(tabs).map(([k,name])=><a href={'?tab='+k} key={k} className={active===k?'active':''}>{name}</a>)}</nav>
      <div className="seller-footer"><a href="/" target="_blank" rel="noopener">🌐 View Store</a><a href="/logout.php">🚪 Logout</a></div>
    </aside>
    <main className="admin-main">{site.messages.map((m,i)=><p key={i} className="alert" role="status">{m}</p>)}
      <div className="admin-topbar"><h1>{titles[tab]}</h1>
        {['overview','listings'].includes(tab)&&<a href="?tab=sell" className="btn btn-primary btn-sm">+ Add New Product</a>}
        {['sell','edit'].includes(tab)&&<a href="?tab=listings" className="btn btn-outline btn-sm">← My Products</a>}
      </div>
      {tab==='overview'&&<SellerStats d={d}/>}
      {['overview','listings'].includes(tab)?<SellerProducts d={d} overview={tab==='overview'} csrf={site.csrf}/>:<Content site={site} d={d} tab={tab}/>}
      {tab==='earnings'&&<Sales items={d.sales||[]}/>}
    </main>
  </div>
}

