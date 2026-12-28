import {useEffect,useState} from 'react'
const valid=value=>/^https?:\/\//i.test(value||'')
function DemoThumbnail({item}){
  const [index,next]=useState(0)
  const preview=item.demo.preview
  const sources=[item.demo.thumbnail&&image(item.demo.thumbnail),valid(preview)&&preview,item.image&&image(item.image)].filter(Boolean)
  const src=sources[index]
  const style={width:68,height:42,borderRadius:10,background:'#19172d',border:'1px solid var(--de-edge)'}
  if(!src)return <span style={{...style,display:'grid',placeItems:'center',color:'#b5a4ff',fontSize:11}}>No image</span>
  return <a href={src} target="_blank" rel="noopener noreferrer">
    <img key={src} src={src} loading="lazy" decoding="async" referrerPolicy="no-referrer"
      alt={(item.demo.display_name||item.title)+' preview'} style={{...style,display:'block',objectFit:'contain'}}
      onError={()=>next(index+1)}/>
  </a>
}
function DemoEditor({site}){
  const {items,manage}=site
  const [selected,select]=useState(manage?null:{id:0,title:'',published:true})
  const p=selected
  const demo=p?.demo||{}
  const home='/coder/demos.php'
  const list=home+'?view=manage'
  const [draft,set]=useState(demo)
  const [bad,failed]=useState(false)
  const [local,setLocal]=useState('')
  const [remove,setRemove]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>()=>{if(local)URL.revokeObjectURL(local)},[local])
  const cover=local||(!remove&&demo.thumbnail&&image(demo.thumbnail))||(valid(draft.preview)&&draft.preview)||(p?.image&&image(p.image))
  function chooseThumbnail(e){
    const input=e.target,file=input.files[0]
    failed(false)
    setError('')
    if(file&&(file.size>4*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))){
      input.value=''
      setLocal('')
      setError('Choose a JPG, PNG or WebP up to 4 MB.')
      return
    }
    setLocal(file?URL.createObjectURL(file):'')
    if(file)setRemove(false)
  }
  const [price,setPrice]=useState('')
  const [discount,setDiscount]=useState('')
  const publicDemo=draft.published??p?.published
  const amount=+discount>0&&+discount<+price?+discount:+price
  const roles={user:'User Demo',admin:'Admin Demo'}
  const fields={user:{url:'Registration or login link',login:'Login ID',password:'Demo password'},admin:{url:'Admin login link',login:'Login ID',password:'Demo password',label:'Button text'}}
  const [query,setQuery]=useState('')
  const [open,setOpen]=useState(null)
  const term=query.trim().toLowerCase()
  const visible=manage&&!p?items.filter(i=>[i.title,i.demo.user?.url].some(name=>name?.toLowerCase().includes(term))):[]
  return <section className={manage&&!p?'demo-editor dm-manage':'demo-editor'}>
    <div className="de-heading"><div><div className="de-kicker">Storefront / Demos</div><h1>{manage?p?'Edit demo':'Manage demos':'Add new demo'}</h1></div>
      <div className="de-row">
        {(!manage||p)&&<a className="btn btn-primary" href={list}>Manage Demos</a>}
        {manage&&<a className="btn btn-primary" href={home}>+ Add new demo</a>}
        <a href="/demo.php" target="_blank" rel="noopener" className="btn btn-outline">View public demos</a>
      </div>
    </div>
    {manage&&!items.length&&<div className="de-block">No demos saved yet.</div>}
    {manage&&!p&&items.length>0&&<div className="dm-list">
      <div className="dm-tools">
        <input type="search" aria-label="Search demos" placeholder="Search demos or registration links" value={query} onChange={e=>setQuery(e.target.value)}/>
        <span role="status">{visible.length} of {items.length} demos</span>
      </div>
      {!visible.length&&<div className="dm-empty">No matching demos. <button type="button" onClick={()=>setQuery('')}>Clear search</button></div>}
      {visible.map(i=><section className="dm-item" key={i.id}>
        <div className="dm-line">
          <DemoThumbnail item={i}/>
          <div className="dm-name">
            <h2 title={i.demo.display_name||i.title}>{i.demo.display_name||i.title}</h2>
            {i.demo.display_name&&i.demo.display_name!==i.title&&<small title={i.title}>{i.title}</small>}
          </div>
          <span className="dm-status" data-status={i.status}>{i.status}</span>
          <div className="dm-actions">
            <button type="button" aria-expanded={open===i.id} aria-controls={'details-'+i.id} onClick={()=>setOpen(open===i.id?null:i.id)}>{open===i.id?'Hide details':'View details'}</button>
            <form className="dm-form" method="post" action={'/staff-demo.php?id='+i.id}
          onSubmit={e=>{if(!confirm('Delete demo '+(i.demo.display_name||i.title)+'?'))e.preventDefault()}}>
          <input type="hidden" name="csrf_token" value={site.csrf}/>
          <button type="button" onClick={()=>{select(i);set({...i.demo,display_name:i.title,published:i.published});window.scrollTo(0,0)}}>Edit</button>
          <button className="dm-delete" name="action" value="delete_demo">Delete</button>
        </form>
          </div>
        </div>
        <div className="dm-details" id={'details-'+i.id} hidden={open!==i.id}>
        {i.demo.health&&<p>Registration link: {i.demo.health.result} ? {i.demo.health.checkedAt.slice(0,16).replace('T',' ')} UTC{ i.demo.health.hidden?' ? Hidden until the link recovers':''}</p>}
        {i.demo.preview&&<p>Preview image URL: {i.demo.preview}</p>}
        {Object.keys(roles).map(role=>i.demo[role]?.url&&<div key={role}>
          <h3>{roles[role]}</h3>
          {Object.entries(fields[role]).map(([key,label])=>i.demo[role][key]&&<p key={key}>{label}: {key==='url'&&valid(i.demo[role][key])?<a className="de-test" href={i.demo[role][key]} target="_blank" rel="noopener noreferrer">{i.demo[role][key]}</a>:i.demo[role][key]}</p>)}
        </div>)}
      </div>
    </section>)}</div>}
    {p&&<form className="de-layout" encType="multipart/form-data" method="post" autoComplete="off" action={'/staff-demo.php?id='+p.id}>
      <input type="hidden" name="action" value={manage?'edit':'add'}/>
      <input name="csrf_token" type="hidden" value={site.csrf}/>
      <div className="de-fields">
      <section className="de-block de-wide de-identity">
        <div className="de-row"><h2><span className="de-icon">01</span>Demo details</h2>
          <label className="de-switch"><input type="checkbox" name="published" value="1" checked={!!publicDemo} onChange={e=>set({...draft,published:e.target.checked})}/>Show on public demos</label>
        </div>
        <label>Demo name<input required className="form-control" name="display_name" maxLength={120} placeholder="Enter demo name" value={draft.display_name||''} onChange={e=>set({...draft,display_name:e.target.value})}/></label>

      </section>
        {Object.keys(roles).map(role=><section key={role} className={"de-block de-access de-"+role}><div className="de-row"><h2><span className="de-icon">{role==='user'?'02':'03'}</span>{roles[role]}</h2>
        {valid(demo[role]?.url)&&<a className="de-test" href={demo[role].url} target="_blank" rel="noopener noreferrer">Test saved link ↗</a>}</div>
        <div className="de-inputs">{Object.entries(fields[role]).map(([key,label])=><label className={['url','label'].includes(key)?'de-wide':''} key={key}>{label}
        <input className="form-control" name={role+'['+key+']'} required={key==='url'&&(!draft[role==='user'?'admin':'user']?.url?.trim()||(role==='user'&&!!(draft.user?.login||draft.user?.password)))} type={key==='url'?'url':'text'} maxLength={key==='url'?2048:key==='label'?32:128}
        placeholder={key==='label'?roles[role]:key==='url'?'https://example.com/':'Optional'} value={draft[role]?.[key]||''}
        onChange={e=>set({...draft,[role]:{...draft[role],[key]:e.target.value}})}/></label>)}</div>
        {role==='user'&&<p>This link also fills the product Demo URL. Two failed checks hide the demo until the link works again.</p>}
        </section>)}
      <p className="de-wide de-notice"><strong>Public credentials</strong> &nbsp; Anyone can see the login details on a published demo. Use limited demo accounts only.</p>
      {!manage?<section className="de-block de-wide de-sale">
        <div className="de-wide"><h2><span className="de-icon">04</span>Product &amp; pricing</h2>
        <p>Saving creates a linked product. Leave the price blank to keep it off the storefront.</p></div>
        <label>Price (₹)<input className="form-control" placeholder="Set later" onChange={e=>setPrice(e.target.value)} name="price" type="number" min="1"/></label>
        <label>Discount price (₹)<input className="form-control" name="discount_price" placeholder="Optional" onChange={e=>setDiscount(e.target.value)} max={+price>0?+price-1:0} type="number" min="1"/></label>
        <label>Category<select className="form-control" name="category_id"><option value="">Uncategorized</option>{site.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="de-wide">Short description<input className="form-control" name="short_desc" maxLength={255}/></label>
        <label>Description<textarea className="form-control" name="description"/></label>
        <label>Features (one per line)<textarea className="form-control" name="features"/></label>
      </section>:null}
      {!manage?<section className="de-block de-wide de-sale">
        <h2 className="de-wide"><span className="de-icon">05</span>Gallery &amp; delivery</h2>
        <label>Gallery images<input className="form-control" type="file" multiple name="gallery_images[]" accept="image/jpeg,image/png,image/webp"/></label>
        <label>Gallery HTTPS URLs (one per line)<textarea className="form-control" name="gallery_image_urls"/></label>
        <label>Product file<input className="form-control" type="file" name="product_file" accept=".zip,.rar,.7z,.pdf"/></label>
        <label>Product download URL (HTTPS)<input className="form-control" name="product_file_url" type="url" pattern="https://.*" maxLength={255}/></label>
        <p className="de-wide">Add a file or HTTPS download link for automatic delivery. You can also add it later in Demo Products.</p>
      </section>:p.id>0&&<a className="btn btn-outline" href={'/coder/products.php?edit='+p.id+'#product-form'}>Edit product and pricing</a>}
      </div>
      <aside className="de-preview"><div className="de-block"><div className="de-row"><h2>Live preview</h2><span className="de-tag" data-public={!!publicDemo}>{publicDemo?'Public':'Private'}</span></div>
      <label className="de-cover" htmlFor="demo-cover"><svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-4 3 3 5-6 5 6"/></svg>Choose a thumbnail{cover&&!bad&&<img key={cover} src={cover} alt="" referrerPolicy="no-referrer" onError={()=>failed(true)}/>}</label>
      <div className="de-summary"><h3>{draft.display_name||p.title||'Untitled demo'}</h3>
      {!manage&&<output>{amount>0?'\u20b9'+amount.toLocaleString('en-IN'):'Price not set'}</output>}</div>
      <label>Thumbnail<input className="form-control" type="file" id="demo-cover" name="thumbnail" accept="image/jpeg,image/png,image/webp" onChange={chooseThumbnail}/></label>
      {error&&<p role="alert">{error}</p>}
      {demo.thumbnail&&!local&&<label><input type="checkbox" name="remove_thumbnail" checked={remove} onChange={e=>{failed(false);setRemove(e.target.checked)}}/> Remove saved thumbnail</label>}
      <p>JPG, PNG or WebP up to 4 MB. Upload overrides URL.</p>
      <label>Thumbnail URL<input className="form-control" type="url" name="preview" placeholder="https://" maxLength={manage?2048:255} value={draft.preview||''} onChange={e=>{failed(false);set({...draft,preview:e.target.value})}}/></label>
      {bad&&<p>Preview unavailable. Check the image or URL.</p>}
      <div className="de-buttons">{Object.keys(roles).map(role=>valid(draft[role]?.url)&&<span key={role}><a style={{color:'inherit'}} href={draft[role].url} target="_blank" rel="noopener noreferrer">{draft[role].label||roles[role]}</a></span>)}</div></div>
      <div className="de-save"><button className="btn btn-primary btn-block">{manage?'Save changes':'Add demo and product'}</button><p>{Object.keys(roles).some(role=>valid(draft[role]?.url))?'Review the preview before saving.':'Enter an HTTPS user or admin link to save.'}</p></div></aside>
    </form>}
  </section>
}
const image=name=>/^https:\/\//i.test(name)?name:'/uploads/products/'+encodeURIComponent(name)
function Products({site}){
  const {items,csrf,categories,gallery=[]}=site,p=site.edit||{}
  const [query,set]=useState('')
  const [tab,select]=useState(p.id?'product-form':site.demoTab?'demos':'list')
  useEffect(()=>{
    const update=()=>select(location.hash==='#product-form'||p.id?'product-form':new URLSearchParams(location.search).get('view')==='demos'?'demos':new URLSearchParams(location.search).get('vendor')==='pending'?'pending':'list')
    update()
    window.addEventListener('hashchange',update)
    return ()=>window.removeEventListener('hashchange',update)
  },[p.id])
  const pending=tab==='pending'
  const [preview,show]=useState(p.image?image(p.image):'')
  const [summary,updateSummary]=useState({title:p.title,price:p.price,discount_price:p.discount_price})
  const base=Number(summary.price)||0
  const sale=Number(summary.discount_price)||0
  const discounted=sale>0&&sale<base
  const action='/staff-product.php'
  const token=<input type="hidden" name="csrf_token" value={csrf}/>
  const command=(key,id,label,extra={})=><button className="btn btn-outline btn-sm" type="button" onClick={()=>{
    const form=document.createElement('form')
    form.method='post';form.action=action
    for(const [name,value] of Object.entries({[key]:id,csrf_token:csrf,...extra})){
      const input=document.createElement('input')
      input.type='hidden';input.name=name;input.value=value;form.append(input)
    }
    document.body.append(form);form.submit()
  }}>{key==='delete'?'Del':label}</button>
  function field(name,label,type='text',props={}){
    const options={className:'form-control',name,defaultValue:p[name]??'',...props}
    return <label className="form-group">{label}{type==='textarea'?<textarea {...options} rows={4}/>:<input {...options} type={type}/>}</label>
  }
  const waiting=i=>!!Number(i.seller_id)&&i.approval_status==='pending'
  const queue=items.filter(waiting)
  const demos=items.filter(i=>Number(i.linked_demo))
  const regular=items.filter(i=>!Number(i.linked_demo))
  const visible=(pending?queue:tab==='demos'?demos:regular).filter(i=>[i.title,i.cname,i.sname,i.slug].join(' ').toLowerCase().includes(query.toLowerCase()))
  const tabs={list:'Regular Products ('+regular.length+')',demos:'Demo Products ('+demos.length+')',...(queue.length||pending?{pending:'Pending Approval ('+queue.length+')'}:{}),'product-form':p.id?'Edit Product':'Add Product'}
  return <><header className="admin-topbar"><h1>Products</h1><a className="btn btn-primary" href="/coder/products.php#product-form">+ Add Product</a></header>
    <nav className="stabs-wrap">
      {Object.entries(tabs).map(([key,name])=><button key={key} className={'stab-btn '+(tab===key?'active':'')} onClick={()=>{select(key);set('');history.replaceState(history.state,'',location.pathname+(key==='product-form'?(p.id?'?edit='+p.id:'')+'#product-form':key==='demos'?'?view=demos':key==='pending'?'?vendor=pending':''))}}>{name}</button>)}
    </nav>
    <section className="section-card" style={{display:tab==='product-form'?'none':'block'}}>
      <div className="catalog-heading"><h2>{tabs[tab]}</h2>
        <input className="form-control" type="search" aria-label="Search products" placeholder="Search products..." value={query} onChange={e=>set(e.target.value)}/>
      </div>
      <div className="table-wrap"><table id="product-list" className="admin-table product-admin-table">
        <thead><tr>{['#','Thumbnail','Title','Category','Seller','Price',...(pending?['Seller price','Seller earns']:['Views','File']),'Status','Actions'].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{!visible.length&&<tr><td colSpan={10} className="product-empty">No products found</td></tr>}
        {visible.map(i=><tr key={i.id}>
          <td>{i.id}</td>
          <td>{i.image?<img loading="lazy" decoding="async" className="product-thumbnail" src={image(i.image)} alt=""/>:'\u2014'}</td>
          <td><a className="product-title" href={i.price?'/product.php?slug='+encodeURIComponent(i.slug):'?edit='+i.id+'#product-form'}><strong>{i.title}</strong></a>
            <div className="product-slug">/product/{i.slug}</div></td>
          <td>{i.cname||'\u2014'}</td>
          <td className="product-seller">{Number(i.seller_id)?<><span title={i.semail}>{i.sname||i.semail}</span><br/><span className="catalog-pill product-vendor">Vendor</span></>:'Admin'}</td>
          <td><strong>{i.price?'₹'+Number(+i.discount_price||i.price).toLocaleString('en-US'):'Set price'}</strong></td>
          {pending?<><td>&#8377;{+i.seller_base_price||i.price}</td><td>&#8377;{i.earning}</td></>:<>
            <td className="product-views"><svg width="13" height="10" viewBox="0 0 20 12" fill="none" stroke="currentColor" aria-hidden="true"><path d="M1 6Q10 -4 19 6Q10 16 1 6Z"/><circle cx="10" cy="6" r="3"/></svg> {i.view_count||0}</td>
            <td>{+i.has_file?<span className="product-file-ready" title="Ready">&#10003;</span>:<span className="product-file-missing" title="Missing">&times;</span>}</td></>}
          <td><span className="catalog-pill" data-status={waiting(i)?'pending':i.status}>{waiting(i)?'Pending':i.status}</span></td>
          <td><div className="product-actions"><a className="btn btn-primary btn-sm" href={'?edit='+i.id+'#product-form'}>Edit</a>
            <a className="btn btn-outline btn-sm" href={i.price?'/product.php?slug='+encodeURIComponent(i.slug):'/demo.php#demo-'+i.id}>View</a>
            {command('delete',i.id,'Delete product')}</div>
          {waiting(i)&&<>{command('approve_vendor',i.id,'Approve listing')}<form action={action} method="post">
        {token}<input type="hidden" name="reject_vendor" value={i.id}/><input className="form-control" name="reject_reason" aria-label="Reason for rejection" placeholder="Reason (optional)"/><button className="btn btn-danger btn-sm">Reject</button></form></>}</td>
    </tr>)}</tbody></table></div></section>
    <section className="section-card" id="product-form" style={{display:tab==='product-form'?'block':'none'}}><h2>{p.id?'Edit product':'Add product'}</h2>
    <form method="post" action={action} encType="multipart/form-data" className="pf-compact" onChange={e=>{
        const {name,value}=e.target
        if(['title','price','discount_price'].includes(name))updateSummary(prev=>({...prev,[name]:value}))
      }}>
      {token}<input type="hidden" name="edit_id" value={p.id||0}/><input type="hidden" name="existing_image" value={p.image||''}/><input type="hidden" name="existing_file" value={p.file_path||''}/>
      {p.id&&p.price===0&&<p role="note">Set a price to enable purchases. Add a file or download URL for automatic delivery.</p>}
      <div className="pf-grid"><section className="listing-group"><h4>Product details</h4>
      {field('title','Product name','text',{required:true})}
      <label>Category<select className="form-control" name="category_id" defaultValue={p.category_id||''}><option value="">Uncategorized</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Status<select name="status" className="form-control" defaultValue={p.status||'active'}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
      {field('demo_url','Demo URL','url',{readOnly:!!p.linked_demo&&!!p.demo_url})}{field('slug','Slug')}{field('sort_order','Sort order','number')}
      {field('short_desc','Short description','text',{placeholder:'A one-line summary for the store'})}
      {field('features','Features (one per line)','textarea',{placeholder:'Add one feature per line',rows:3})}</section>
      <section className="listing-group"><h4>Pricing and offer</h4>
      <div className="price-preview">
        {preview&&<img alt="" src={preview}/>}
        <div><small>STORE PRICE</small><strong>{summary.title||'New product'}</strong>
        <output>{base>0?'\u20b9'+(discounted?sale:base).toLocaleString('en-IN'):'Price not set'}
          {discounted&&<b>{Math.round((1-sale/base)*100)}% off</b>}
        </output></div>
      </div>
      {field('price','Price (₹)','number',{required:!p.linked_demo,step:1,min:p.linked_demo?0:1,defaultValue:p.price||''})}{field('discount_price','Discount price (₹)','number')}{field('offer_ends_at','Offer ends','datetime-local',{defaultValue:p.offer_ends_at?.replace(' ','T').slice(0,16)||''})}
      {sale>0&&!discounted&&<span role="alert">Discount price must be lower than the regular price.</span>}</section>
      <section className="listing-group"><h4>Product images</h4>
      {field('image','Thumbnail','file',{accept:'.jpg,.jpeg,.png,.webp',onChange:e=>{if(preview.startsWith('blob:'))URL.revokeObjectURL(preview);if(e.target.files[0])show(URL.createObjectURL(e.target.files[0]))}})}
      {field('image_url','Thumbnail URL','url')}
      {field('gallery_images[]','Gallery images','file',{multiple:true,accept:'.jpg,.jpeg,.png,.webp'})}
      {field('gallery_image_urls','Gallery URLs (one per line)','textarea')}
      {gallery.map(g=><div key={g.id}><img loading="lazy" decoding="async" alt="" src={image(g.image)} width="80"/>{command('delete_image',g.id,'Remove image',{pid:p.id})}</div>)}
      </section>
      <section className="listing-group"><h4>File delivery</h4>
      {field('product_file','Product file','file',{accept:'.zip,.rar,.7z,.pdf'})}
      {field('product_file_url','Download URL','url',{defaultValue:valid(p.file_path)?p.file_path:''})}
      {valid(p.file_path)?<a href={p.file_path} rel="noreferrer" target="_blank">Open existing file</a>:p.file_path&&<a href={'/coder/download_file.php?id='+p.id}>Download existing file</a>}
      <small>Upload a ZIP, RAR, 7z or PDF file, or enter an HTTPS download link.</small>
      </section></div>
      <div className="listing-actions"><button className="btn btn-primary">Save product</button><a className="btn btn-outline" href={p.linked_demo?"/coder/products.php?view=demos":"/coder/products.php"}>Cancel</a></div>
    </form></section></>
}
export default function Editors({site,section}){
  return section==='demos'?<DemoEditor site={site}/>:<Products site={site}/>
}
