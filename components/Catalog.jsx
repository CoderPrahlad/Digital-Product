import {useContext,useEffect,useState} from 'react'
import {Rate,safeURL} from './Shell'
export const imageURL=file=>/^(https:\/\/|\/api\/demo-thumbnail\?id=-\d+$)/i.test(file)?file:'/uploads/products/'+encodeURIComponent(file)
export const productURL=p=>'/product.php?slug='+encodeURIComponent(p.slug)
export function Countdown({end}){
  const [clock,set]=useState('00:00:00')
  useEffect(()=>{
    function tick(){
      const sec=Math.max(0,Math.floor((end-Date.now())/1000))
      set([Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':'))
    }
    tick()
    const timer=setInterval(tick,1000)
    return ()=>clearInterval(timer)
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
export function Card({p,related=false}){
  return <a className="product-card store-card" href={productURL(p)} aria-label={'View product — '+p.title} style={{color:'var(--text)'}}>
    <div className="card-img-wrap"><span className="card-badge">⚡ Instant</span>
      {p.image?<img src={imageURL(p.image)} alt={p.title} loading="lazy"/>:<div style={{width:'100%',display:'grid',placeItems:'center',background:'linear-gradient(135deg,var(--bg2),var(--bg-card2))',fontSize:48}}>💻</div>}
    </div>
    <div className="card-body">
      {!related&&p.cat_name&&<p style={{color:'var(--primary)',fontSize:11,fontWeight:600,textTransform:'uppercase',letterSpacing:'.03em',marginBottom:4}}>{p.cat_name}</p>}
      <h3>{p.title}</h3>{p.short_desc&&<p className="short-desc">{p.short_desc}</p>}<Features p={p} limit={3}/>
      {!related&&<div className="countdown">⏱ Offer ends: <Countdown end={p.end}/></div>}
      <Price p={p}/><span className="btn btn-primary btn-block">{related?'View Product':'Buy Now'} <span className="store-arrow">→</span></span>
    </div>
  </a>
}
export function Intro({site,demo}){
  return <div className="store-intro"><div className="hero-badge">🚀 Premium Store</div><h1>{site} <em>STORE</em></h1><p>High-quality {demo?'game source codes':'source code'} with <b>Instant Automatic Delivery</b>.</p></div>
}
function Grid({products}){
  return <div className="product-grid">{products.length?products.map(p=><Card key={p.id} p={p}/>):<p>No products found.</p>}</div>
}
const benefits=[['⚡','Account Downloads','Download from your account after approval'],['🔐','Secure Payment','Payment verification before delivery'],['🐛','Bug Free Code','Tested & production ready'],['💬','24/7 Support','WhatsApp support anytime'],['🚀','Fast Setup','Deploy in minutes'],['🛡️','Lifetime Access','Buy once, download forever']]
export function Home({site,data:{products,categories,stats,f}}){
  return <>
    <Intro site={site.site}/>
    <section className="section" id="products"><div className="container">
      {!!categories.length&&<nav className="catalog-filters" aria-label="Product categories">
        <a href="/#products" aria-current={!f.cat?'page':undefined}>▦ All products <span>{stats.total}</span></a>
        {categories.map(c=><a key={c.id} href={'/?cat='+c.id+'#products'} aria-current={f.cat===c.id?'page':undefined}>{c.name}<span>{c.count}</span></a>)}
      </nav>}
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
  return <div className="demo-page"><Intro site={site.site} demo/>
    <div className="demo-grid">{data.map(p=>{
      const img=p.thumbnail||safeURL(p.preview)||(p.image?imageURL(p.image):null)
      return <article className="product-card store-card" key={p.id}>
        <div className="card-img-wrap"><span className="card-badge">⚡ Instant</span>
          {img?<img src={img} alt={p.title} referrerPolicy="no-referrer"/>:<div className="demo-phone"><b>&lt;/&gt;</b><span>{p.title}</span></div>}
        </div>
        <div className="card-body"><div className="demo-title"><svg viewBox="0 0 24 24"><path fill="white" fillRule="evenodd" d="M2 5 12 1 22 5V19L12 23 2 19ZM5 6 12 9 19 6 12 3.5ZM13 11V20L20 17V8Z"/></svg><div><h2>{p.title}</h2>{p.title} Demo</div></div>
          <ul className="card-features"><li>Premium Source Code</li><li>Bug Free &amp; Clean</li><li>Easy Installation</li></ul>
          {p.slug&&<a className="btn btn-primary btn-block" href={productURL(p)}>Buy Now</a>}
          {p.links.map(l=><div className="demo-login" key={l.role}><strong>{l.role==='user'?'User':'Admin'} Demo</strong>
            {l.role==='user'&&!l.login&&!l.password&&<div>Register Yourself</div>}<a href={safeURL(l.url)} target="_blank" rel="noreferrer">{l.url}</a>
            {l.login&&<div>ID: {l.login}</div>}{l.password&&<div>Pass: {l.password}</div>}
          </div>)}
          <div className="demo-actions">{p.links.map(l=><a className="btn btn-primary" key={l.role} href={safeURL(l.url)} target="_blank" rel="noreferrer">{l.label||(l.role==='user'?'User Demo':'Admin Demo')}</a>)}</div>
        </div>
      </article>
    })}</div>
    {!data.length&&<p>No demos available yet.</p>}
  </div>
}
