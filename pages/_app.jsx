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
    return disconnect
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
    <aside style={{position:'fixed',left:10,bottom:10,zIndex:9999,maxWidth:'min(370px,94vw)',background:'#fff',color:'#222',padding:open?16:4,borderRadius:10,boxShadow:'0 2px 16px #0002',fontSize:13}}>
      {open?<><p>Allow this store and Google Analytics to use cookies to measure page and product views, Buy Now clicks, signups and purchases? You can change your choice in Cookie settings.</p>
        <button type="button" onClick={()=>choose('yes')}>Allow analytics</button>{' '}
        <button type="button" onClick={()=>choose('no')}>Decline</button></>:
        choice&&<button type="button" onClick={()=>setOpen(true)}>Cookie settings</button>}
    </aside>
  </>
}

export default function App({Component,pageProps,router}){
  const view=pageProps.view || ({'/checkout.php':'checkout','/usdt_checkout.php':'usdt_checkout','/404':'404'})[router.pathname]
  const enabled=view && !router.pathname.startsWith('/coder') && !pageProps.site?.maintenance

  return <><Component {...pageProps}/>{enabled&&<Analytics view={view} page={pageProps} route={router.asPath.split('#')[0]}/>}</>
}
