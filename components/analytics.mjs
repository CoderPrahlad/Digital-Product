export const measurementId='G-5R8C82925B'
export const consent=()=>document.cookie.match(/(?:^|; *)store_metrics=(yes|no)(?:;|$)/)?.[1]
let target

// Keep automatic measurement away from forms, private URLs and outbound links.
export function initialize(frame){
  if(target===frame || consent()!=='yes')return
  target=frame
  frame.dataLayer=[]
  frame.gtag=function(){frame.dataLayer.push(arguments)}
  frame.gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'})
  frame.gtag('js',new Date())
  try{if(sessionStorage.getItem('store:debug')==='1')frame.gtag('set',{debug_mode:true})}catch{}
  frame.gtag('config',measurementId,{send_page_view:false,allow_google_signals:false,
    allow_ad_personalization_signals:false,cookie_domain:'none',page_referrer:''})
  const script=frame.document.createElement('script')
  script.async=true
  script.src='https://www.googletagmanager.com/gtag/js?id='+measurementId
  frame.document.head.appendChild(script)
}
export function disconnect(){target=null}

function event(name,params={}){
  if(target && consent()==='yes')target.gtag('event',name,params)
}
function items(id){
  return [{item_id:String(Number(id)),quantity:1}]
}
export function visit(type){
  if(location.hostname!=='coderprahlad.vercel.app'||consent()!=='yes'||navigator.webdriver)return
  try{
    if(!/(?:^|; *)store_browser=[a-f0-9]{32}(?:;|$)/.test(document.cookie)){
      document.cookie='store_browser='+crypto.randomUUID().replaceAll('-','')+'; Path=/; Max-Age=15552000; SameSite=Lax; Secure'
    }
    fetch('/api/visits',{method:'POST',body:type,keepalive:true,referrerPolicy:'no-referrer'}).catch(()=>{})
  }catch{}
}
export function buy(id){
  visit('buy')
  event('buy_now_click',{items:items(id),product_id:Number(id)})
}

function purchase(order,receipt){
  const key='store:order:'+order.transactionId
  if(!order.transactionId)return
  try{
    const state=localStorage.getItem(key)
    if(state==='sent'||(!receipt && state!=='pending'))return
    if(order.status==='pending'){
      if(receipt)localStorage.setItem(key,'pending')
      return
    }
    if(!['paid','delivered'].includes(order.status))return
    const value=Number(order.amount)
    if(!(value>0 && Number.isFinite(value)))return
    event('purchase',{transaction_id:order.transactionId,currency:'INR',value,
      items:[{...items(order.product_id)[0],price:value}]})
    localStorage.setItem(key,'sent')
  }catch{/* Storage may be disabled. */}
}

export function trackPage(view,{data,site}){
  if(!target || consent()!=='yes')return
  const path=view==='home'?'/':'/'+view+'.php'
  target.gtag('set',{page_location:location.origin+path,page_title:view,page_referrer:''})
  event('page_view')
  if(view==='product' && data?.product){
    const p=data.product
    const value=Number(p.discount_price)||Number(p.price)
    event('view_item',{currency:'INR',value,items:[{...items(p.id)[0],price:value}]})
  }
  if(['email','google'].includes(site?.signup))event('sign_up',{method:site.signup})
  if(view==='success' && data?.order)purchase(data.order,true)
  if(view==='dashboard'||view==='wishlist')data?.orders?.forEach(order=>purchase(order,false))
}
