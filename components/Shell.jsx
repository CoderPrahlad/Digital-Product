import {createContext,useEffect,useRef,useState} from 'react'
import Head from 'next/head'
import Script from 'next/script'

export const Rate=createContext(null)
export function safeURL(url){
  try{const target=new URL(url);return ['https:','http:'].includes(target.protocol)?target.href:null}catch{return null}
}
function Navigation({site:s,q}){
  const [menu,open]=useState(false)
  const [search,find]=useState(!!q)
  const input=useRef()
  useEffect(()=>{
    if(search)input.current?.focus()
    const escape=e=>{if(e.key==='Escape'){open(false);find(false)}}
    document.addEventListener('keydown',escape)
    return ()=>document.removeEventListener('keydown',escape)
  },[search])
  function theme(){
    const html=document.documentElement
    const light=html.dataset.theme!=='light'
    if(light)html.dataset.theme='light'
    else delete html.dataset.theme
    try{localStorage.theme=light?'light':'dark'}catch{}
  }
  return <header className="site-header"><div className="header-inner">
    <a href="/" className="logo">{s.logo?<img src={s.logo} alt={s.site} className="logo-img"/>:'⚡ '+s.site}</a>
    <nav className={'main-nav'+(menu?' open':'')} onClick={e=>{if(e.target.closest('a'))open(false)}}>
      <div className="mobile-nav-head"><span className="mobile-nav-title">⚡ {s.site}</span><button className="mobile-nav-close" onClick={()=>open(false)}>✕</button></div>
      {s.role?<><a href="/dashboard.php">Dashboard</a>{s.role==='buyer'&&<a href="/wishlist.php">Wishlist</a>}<a href="/logout.php">Logout</a></>:<>
        <a href="/">Home</a><a href="/#products">Products</a><a href="/contact.php">Contact</a><a href="/login.php" className="nav-cta nav-cta-login btn">Login</a>
      </>}
      <a href="/demo.php">DEMO</a><div className="mobile-nav-divider"/><a className="mobile-nav-support" href={'https://wa.me/'+s.wa}>WhatsApp Support</a>
    </nav>
    <div className={'mobile-nav-backdrop'+(menu?' open':'')} onClick={()=>open(false)}/>
    <div className="header-actions">
      <form className={'search-box'+(search?' active':'')} action="/search.php"><input type="search" ref={input} tabIndex={search?0:-1} name="q" defaultValue={q} placeholder="Search products..."/></form>
      <button className="search-toggle" aria-label="Search" onClick={()=>find(!search)}>{search?'✕':<svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" strokeWidth="2" fill="none"><circle cx="10" cy="10" r="7"/><path d="M15 15l7 7"/></svg>}</button>
      <button className="theme-toggle" aria-label="Toggle theme" onClick={theme}><span className="theme-toggle-track"><span className="theme-toggle-knob"><span className="theme-icon-dark">☾</span><span className="theme-icon-light">☀</span></span></span></button>
      <button className="hamburger" aria-label="Menu" aria-expanded={menu} onClick={()=>open(!menu)}>☰</button>
    </div>
  </div></header>
}
function Footer({site:s,account}){
  const [privacy,showPrivacy]=useState(false)
  useEffect(()=>{showPrivacy(location.hostname==='coderprahlad.vercel.app')},[])
  const [message,set]=useState('')
  async function subscribe(e){
    e.preventDefault()
    const form=e.currentTarget
    set('Subscribing…')
    try{
      const result=await fetch('/api/newsletter_subscribe.php',{method:'POST',body:new FormData(form)})
      const data=await result.json()
      set(data.msg)
      if(data.ok)form.reset()
    }catch{set('Subscription unavailable. Please try again.')}
  }
  return <>
    {!account&&<section className="newsletter-section"><div className="container" style={{maxWidth:760}}><div className="newsletter-box">
      <div style={{fontSize:32}}>📬</div><h3>Stay in the loop</h3>
      <p style={{color:'var(--muted)',fontSize:13,marginBottom:18}}>Get notified when new products drop — no spam, unsubscribe anytime.</p>
      <form className="nl-form-wrap" onSubmit={subscribe}><input className="nl-input" name="email" type="email" placeholder="your@email.com" required/><button className="btn btn-primary nl-btn">Subscribe</button></form>
      <div role="status">{message}</div>
    </div></div></section>}
    <footer className="site-footer"><div className="container">
      <p><a href="/">Home</a> · <a href="/#products">Products</a> · <a href="/contact.php">Contact</a> · <a href={'https://wa.me/'+s.wa}>WhatsApp Support</a> · <a href={safeURL(s.telegram)}>Telegram</a> {s.youtube&&<a href={safeURL(s.youtube)}> · YouTube</a>}</p>
      <p>© {new Date().getFullYear()} {s.site} — All Rights Reserved</p><p>Owned &amp; developed by <a href={safeURL(s.ownerUrl)}>{s.owner}</a></p>
      {privacy&&<button className="store-privacy-link" type="button" onClick={()=>window.dispatchEvent(new Event('store:privacy'))}>Cookie settings</button>}
    </div></footer>
  </>
}
export default function Shell({site:s,view,children,q,title}){
  const [rate,setRate]=useState(93),[usdt,toggle]=useState(false)
  useEffect(()=>{
    if(!s.crypto)return
    try{toggle(sessionStorage.ds_currency_mode==='usdt')}catch{}
    fetch('/api/get_usdt_rate.php').then(r=>r.json()).then(d=>{if(Number(d.rate)>0)setRate(Number(d.rate))}).catch(()=>{})
  },[s.crypto])
  function currency(){
    toggle(!usdt)
    try{sessionStorage.ds_currency_mode=usdt?'inr':'usdt'}catch{}
  }
  const account=view==='dashboard'||view==='wishlist'
  const listing=['home','demo','search'].includes(view)
  const styles=process.env.STORE_BASE_CSS
    ?[process.env.STORE_BASE_CSS,listing&&process.env.STORE_LIST_CSS,view==='product'&&process.env.STORE_CARD_CSS]
    :['/assets/css/style.css','/newsletter.css','/react.css',listing&&'/assets/css/storefront.css',
      ...(listing||view==='product'?['/assets/css/store-cards.css','/assets/css/store-light.css']:[])]
  const actions=[['yt',s.youtube,'YouTube'],['tg',s.telegram,'Telegram'],['demo','/demo.php','DEMO'],['wa','https://wa.me/'+s.wa,'WhatsApp']]
  return <Rate.Provider value={usdt?rate:null}>
    <Head>
      {styles.filter(Boolean).map(href=><link key={href} rel="stylesheet" href={href}/>)}
      <title>{title+' — '+s.site}</title>
      {view==='demo'&&<link rel="stylesheet" href="/assets/css/demo.css"/>}
      {['checkout','usdt_checkout'].includes(view)&&<link rel="stylesheet" href="/checkout.css"/>}
      {view==='product'&&<link rel="stylesheet" href="/detail.css"/>}
    </Head>
    {s.maintenance?<div className="maintenance"><div style={{fontSize:52}}>🛠️</div><h1>We'll be right back</h1><p>{s.site} is currently undergoing scheduled maintenance.<br/>Please check back again shortly.</p></div>:<>
      {!account&&<><canvas id="circuit-canvas" className={view==='home'?'home-circuit':undefined}/><div className="video-overlay"/>
      <Script src="/circuit.js" strategy="afterInteractive"/></>}
      <Navigation site={s} q={q}/>
      {!account&&<div className="floating-actions">
        {actions.map(([id,url,label])=>url&&<a key={id} className={'fab fab-'+id} href={id==='demo'?url:safeURL(url)} target={id==='demo'?'_self':'_blank'} rel="noopener noreferrer" title={label}>{id==='demo'?label:<img width="20" src={'/'+id+'.svg'} alt={label}/>}</a>)}
        {s.crypto&&<button className={'fab fab-usdt'+(usdt?' active':'')} aria-label="Switch display currency" onClick={currency}><span className="fab-usdt-label">{usdt?'INR':'USDT'}</span></button>}
      </div>}
      <main>{s.messages.map((m,i)=><div className="container alert" role="status" key={i}>{m}</div>)}{children}</main>
      <Footer site={s} account={account}/>
    </>}
  </Rate.Provider>
}
