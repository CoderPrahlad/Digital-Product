import '../components/consent.css'
import {useEffect,useRef,useState} from 'react'
import {visit,consent,initialize,disconnect,trackPage} from '../components/analytics.mjs'

function Analytics({view,page,route}){
  const [choice,setChoice]=useState(null)
  const [open,setOpen]=useState(false)
  const [ready,setReady]=useState(false)
  const last=useRef(null)
  const lastVisit=useRef(null)
  useEffect(()=>{
    if(choice!=='yes'||lastVisit.current===route)return
    lastVisit.current=route
    visit(view==='product'?'product':'page')
  },[choice,route,view])
  useEffect(()=>{
    if(location.hostname!=='coderprahlad.vercel.app')return
    const saved=consent()
    setChoice(saved)
    setOpen(!saved)
    function reopen(){
      setOpen(true)
      requestAnimationFrame(()=>document.getElementById('cookie-title')?.focus({preventScroll:true}))
    }
    window.addEventListener('store:privacy',reopen)
    return ()=>{
      window.removeEventListener('store:privacy',reopen)
      disconnect()
    }
  },[])
  useEffect(()=>{
    if(!ready || choice!=='yes'||last.current===route)return
    last.current=route
    trackPage(view,page)
  },[ready,choice,route,view,page])

  function choose(value){
    document.cookie='store_metrics='+value+'; Path=/; Max-Age=15552000; SameSite=Lax; Secure'
    if(value==='no'){
      document.cookie='store_browser=; Path=/; Max-Age=0; Secure'
      disconnect()
      setReady(false)
      for(const name of ['_ga','_ga_5R8C82925B']){
        document.cookie=name+'=; Path=/; Max-Age=0'
      }
      try{
        for(const key of Object.keys(localStorage))if(key.startsWith('store:order:'))localStorage.removeItem(key)
      }catch{}
    }
    setChoice(value)
    setOpen(false)
  }
  if(!choice&&!open)return null
  return <>
    {choice==='yes'&&<iframe hidden title="Store analytics" referrerPolicy="no-referrer" src="/analytics.html"
      onLoad={e=>{initialize(e.currentTarget.contentWindow);setReady(true)}}/>}
    {open&&<aside className="store-consent" aria-labelledby="cookie-title">
      <div className="consent-heading">
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <path d="M21 4a16 16 0 1 0 15 16c-5 1-9-2-9-7-5 0-8-4-6-9Z" fill="#ffc882" stroke="#ffe1ae" strokeWidth="1.6"/>
          <g fill="#80462e"><circle cx="13" cy="16" r="2.4"/><circle cx="23" cy="23" r="2.7"/><circle cx="14" cy="28" r="2"/></g>
          <path d="M31 2l1.6 4.4L37 8l-4.4 1.6L31 14l-1.6-4.4L25 8l4.4-1.6Z" fill="#c4b5fd"/>
        </svg>
        <h2 id="cookie-title" tabIndex={-1}>Cookie preferences</h2>
      </div>
      <p>Can we use analytics cookies with Google Analytics to measure visits, product views, clicks, signups and purchases?</p>
      <small>Change your choice anytime in the footer.</small>
      <div className="consent-actions">
        <button type="button" onClick={()=>choose('no')}>Decline</button>
        <button type="button" onClick={()=>choose('yes')}>Accept</button>
      </div>
    </aside>}
  </>
}

export default function App({Component,pageProps,router}){
  const view=pageProps.view || ({'/checkout.php':'checkout','/usdt_checkout.php':'usdt_checkout','/404':'404'})[router.pathname]
  const enabled=view && !router.pathname.startsWith('/coder') && !pageProps.site?.maintenance

  return <><Component {...pageProps}/>{enabled&&<Analytics view={view} page={pageProps} route={router.asPath.split('#')[0]}/>}</>
}
