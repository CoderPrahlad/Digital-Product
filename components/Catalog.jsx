import {getImageProps} from 'next/image'
import {useContext,useEffect,useState} from 'react'
import {Rate,safeURL} from './Shell'
export const imageURL=file=>/^https:\/\//i.test(file)?file:'/uploads/products/'+encodeURIComponent(file)
export const productURL=p=>'/product.php?slug='+encodeURIComponent(p.slug)
const clocks=new Set()
let timer
function refreshClocks(){
  clearInterval(timer)
  if(document.hidden)return
  const tick=()=>clocks.forEach(update=>update())
  tick()
  if(clocks.size)timer=setInterval(tick,1000)
}
function subscribeClock(update){
  clocks.add(update)
  if(clocks.size===1){
    document.addEventListener('visibilitychange',refreshClocks)
    refreshClocks()
  }else update()
  return ()=>{
    clocks.delete(update)
    if(!clocks.size){
      clearInterval(timer)
      document.removeEventListener('visibilitychange',refreshClocks)
    }
  }
}
export function Countdown({end}){
  const [clock,set]=useState('00:00:00')
  useEffect(()=>{
    function tick(){
      const sec=Math.max(0,Math.floor((end-Date.now())/1000))
      set([Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':'))
    }
    return subscribeClock(tick)
  },[end])
  return <span className="countdown-timer">{clock}</span>
}
export function Price({p}){
  const rate=useContext(Rate)
  const money=n=>rate?(n/rate).toFixed(2)+' USDT':'₹'+Number(n).toLocaleString('en-US')
  const save=p.discount_price&&p.price?Math.round(100*(1-p.discount_price/p.price)):0
  return <div className="price-row">
    {!!p.discount_price&&<span className="price-old">{money(p.price)}</span>}
    <span className="price-new">{money(p.discount_price||p.price)}</span>
    {save>0&&<span className="price-save">{save}% OFF</span>}
  </div>
}
export function Features({p,limit}){
  const lines=(p.features||'').split('\n').filter(Boolean).slice(0,limit)
  return lines.length?<ul className="card-features">{lines.map((t,i)=><li key={i}>{t}</li>)}</ul>:null
}
function Thumbnail({p,preview}){
  const [failed,setFailed]=useState([])
  const original=p.image&&imageURL(p.image)
  const local=original?.startsWith('/uploads/products/')&&!/\.gif$/i.test(original)
  const optimized=local?getImageProps({src:original,alt:p.title,width:420,height:260}).props:null
  const src=[preview,optimized?.src,original].find(url=>url&&!failed.includes(url))
  return (
    <div className="card-img-wrap"><span className="card-badge">⚡ Instant</span>
      {src?<img src={src} srcSet={src===optimized?.src?optimized?.srcSet:undefined} decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(previous=>[...previous,src])} alt={p.title} loading="lazy"/>:<div style={{width:'100%',display:'grid',placeItems:'center',background:'linear-gradient(135deg,var(--bg2),var(--bg-card2))',fontSize:48}}>💻</div>}
    </div>

  )
}
export function Card({p,related=false}){
  if(p.previewOnly)return <a className="product-card store-card" href={'/demo.php#demo-'+p.id} style={{color:'var(--text)'}}>
    <Thumbnail p={p}/>
    <div className="card-body"><h3>{p.title}</h3><p className="short-desc">Source code coming soon</p>
      <span className="btn btn-outline btn-block">View Demo →</span>
    </div>
  </a>
  return <a className="product-card store-card" href={productURL(p)} aria-label={'View product — '+p.title} style={{color:'var(--text)'}}>
    <Thumbnail p={p}/>
    <div className="card-body">
      {!related&&p.cat_name&&<p style={{color:'var(--primary)',fontSize:11,fontWeight:600,textTransform:'uppercase',letterSpacing:'.03em',marginBottom:4}}>{p.cat_name}</p>}
      <h3>{p.title}</h3>{p.short_desc&&<p className="short-desc">{p.short_desc}</p>}<Features p={p} limit={3}/>
      {!related&&<div className="countdown">⏱ Offer ends: <Countdown end={p.end}/></div>}
      <Price p={p}/><span className="btn btn-primary btn-block">{related?'View Product':'Buy Now'} <span className="store-arrow">→</span></span>
    </div>
  </a>
}
export function Intro({site}){
  return <div className="store-intro">
    <div className="hero-badge">🚀 Premium Store</div>
    <h1>{site} <em>STORE</em></h1>
    <p>High-quality source code with <b>Instant Automatic Delivery</b>.</p>
    <div className="store-benefits">
      <span><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 0 3 14h7L8 24 21 9h-8Z"/></svg>Instant Delivery</span>
      <span><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1 2 5v7q0 6 10 11 10-5 10-11V5Z"/><path d="m7 12 3 3 7-7" stroke="white" strokeWidth="2" fill="none"/></svg>Secure &amp; Verified</span>
      <span><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M3 15v-4a9 9 0 0 1 18 0v5q0 5-8 5M3 11h3v6H3zM21 11h-3v6h3z"/></svg>24/7 Support</span>
    </div>
  </div>
}
function Grid({products}){
  return <div className="product-grid">{products.length?products.map(p=><Card key={p.id} p={p}/>):<p>No products found.</p>}</div>
}
const benefits=[['⚡','Instant Delivery','Auto delivered to your email after payment'],['🔐','Secure Payment','Razorpay encrypted checkout'],['🐛','Bug Free Code','Tested & production ready'],['💬','24/7 Support','WhatsApp support anytime'],['🚀','Fast Setup','Deploy in minutes'],['🛡️','Lifetime Access','Buy once, download forever']]
export function Home({site,data:{products,stats}}){
  return <>
    <Intro site={site.site}/>
    <section className="section" id="products"><div className="container">
      <Grid products={products}/>
    </div></section>
    <section className="store-extras"><div className="container"><div className="hero-stats" style={{marginTop:40}}>
      {[[stats.sold+'+','Orders Delivered'],[stats.total+'+','Products'],['100%','Automatic'],['24/7','Support']].map(([n,t])=><div key={t} className="hero-stat"><span>{n}</span><small>{t}</small></div>)}
    </div></div></section>
    <div className="features-marquee-wrap"><div className="features-marquee">{[...benefits,...benefits].map(([icon,title,note],i)=><div className="feature-card-slide" key={i}><span>{icon}</span><div><strong>{title}</strong><p style={{fontSize:12,color:'var(--muted)'}}>{note}</p></div></div>)}</div></div>
  </>
}
export function Search({data:{products,categories,f}}){
  const [show,set]=useState(false)
  const url=patch=>'/search.php?'+new URLSearchParams({...f,...patch})
  function filter(key,value,label){
    return <li key={value}><a className={'filter-item '+(f[key]===value?'active':'')} href={url({[key]:value})}>{label}</a></li>
  }
  return <div className="container react-page">
    <h1>{f.q?'Results for “'+f.q+'”':'Browse products'}</h1>
    <button className="btn btn-outline mobile-filters" onClick={()=>set(!show)}>Filters</button>
    <div className="search-layout">
      <aside className={'search-sidebar '+(show?'open':'')}>
        <a className="filter-clear" href={'/search.php?q='+encodeURIComponent(f.q)}>Clear filters</a>
        <div className="filter-group"><h3>Categories</h3><ul className="filter-list">
          {filter('cat',0,'All Categories')}{categories.map(c=>filter('cat',c.id,c.name+' ('+c.count+')'))}
        </ul></div>
        <div className="filter-group"><h3>Price</h3><ul className="filter-list">
          {Object.entries({'':'Any price',under2k:'Under ₹2,000','2kto5k':'₹2,000 – ₹5,000','5kto10k':'₹5,000 – ₹10,000',above10k:'Above ₹10,000'}).map(([k,v])=>filter('price',k,v))}
        </ul></div>
      </aside>
      <div className="search-results"><div className="search-toolbar"><span>{products.length} products</span>
        <select aria-label="Sort" className="sort-select" value={f.sort} onChange={e=>location.assign(url({sort:e.target.value}))}>
          {Object.entries({relevance:'Relevance',newest:'Newest',name_az:'Name A–Z',price_low:'Price low to high',price_high:'Price high to low'}).map(([v,t])=><option key={v} value={v}>{t}</option>)}
        </select>
      </div><Grid products={products}/></div>
    </div>
  </div>
}
export function Demos({site,data}){
  return <><Intro site={site.site}/><div className="demo-page container">
    <div className="demo-grid">{data.map(p=>{
      return <article className="product-card store-card" id={'demo-'+p.id} style={{scrollMarginTop:96}} key={p.id}>
        <Thumbnail p={p} preview={safeURL(p.preview)}/>
        <div className="card-body"><div className="demo-title"><svg viewBox="0 0 24 24"><path fill="white" fillRule="evenodd" d="M2 5 12 1 22 5V19L12 23 2 19ZM5 6 12 9 19 6 12 3.5ZM13 11V20L20 17V8Z"/></svg><div><h2>{p.title}</h2>{p.title} Demo</div></div>
          <ul className="card-features"><li>Premium Source Code</li><li>Bug Free &amp; Clean</li><li>Easy Installation</li></ul>
          {p.slug&&<a className="btn btn-primary btn-block" href={productURL(p)}>Buy Now</a>}
          {p.links.map(l=><div className="demo-login" data-role={l.role} key={l.role}><strong>{l.role==='user'?'User':'Admin'} Demo</strong>
            {l.role==='user'&&!l.login&&!l.password&&<div>Register Yourself</div>}<a href={safeURL(l.url)} target="_blank" rel="noreferrer">{l.url}</a>
            {l.login&&<div>ID: {l.login}</div>}{l.password&&<div>Pass: {l.password}</div>}
          </div>)}
          <div className="demo-actions">{p.links.map(l=><a className="btn btn-primary" key={l.role} href={safeURL(l.url)} target="_blank" rel="noreferrer">{l.label||(l.role==='user'?'User Demo':'Admin Demo')}</a>)}</div>
        </div>
      </article>
    })}</div>
    {!data.length&&<p>No demos available yet.</p>}
  </div></>
}
