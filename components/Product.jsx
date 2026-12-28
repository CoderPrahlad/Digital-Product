import {buy} from './analytics.mjs'
import {useState,useRef,useEffect} from 'react'
import {Card,Countdown,Features,Price,imageURL,productURL} from './Catalog'
import {safeURL} from './Shell'

function Related({items}){
  const track=useRef(null)
  const direction=useRef(1)
  const [paused,pause]=useState(false)
  const [hover,setHover]=useState(false)
  useEffect(()=>{if(matchMedia('(prefers-reduced-motion:reduce)').matches)pause(true)},[])
  function move(step){
    const el=track.current
    const end=el.scrollWidth-el.clientWidth
    const positions=Array.from(el.children,c=>Math.min(end,c.offsetLeft-el.firstElementChild.offsetLeft))
    const x=step>0?positions.find(n=>n>el.scrollLeft+2)??0:positions.reverse().find(n=>n<el.scrollLeft-2)??end
    direction.current=x>=end-2?-1:x<=2?1:step
    el.scrollTo({left:x,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})
  }
  useEffect(()=>{
    if(paused||hover||items.length<2)return
    const timer=setInterval(()=>{if(!document.hidden&&!track.current.matches(':focus-within'))move(direction.current)},3600)
    return ()=>clearInterval(timer)
  },[paused,hover,items.length])
  if(!items.length)return null
  return <section className="container related">
    <div className="related-head"><h2>You May Also Like</h2>
      {items.length>1&&<div><button className="btn btn-outline" aria-label="Previous" onClick={()=>move(-1)}>←</button>
        <button className="btn btn-outline" aria-label={paused?'Play':'Pause'} onClick={()=>pause(!paused)}>{paused?'▶':'Ⅱ'}</button>
        <button className="btn btn-outline" aria-label="Next" onClick={()=>move(1)}>→</button></div>}
    </div>
    <div ref={track} className="related-track" data-count={items.length} tabIndex={0} onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}>
      {items.map(p=><Card p={p} related key={p.id}/>)}
    </div>
  </section>
}
function Gallery({p,site,images,rights}){
  const [current,set]=useState(images[0])
  const [liked,like]=useState(!!rights.liked)
  const [busy,loading]=useState(false)
  const [message,tell]=useState('')
  const dialog=useRef(null)
  async function wishlist(){
    if(!site.role){location.assign('/login.php?next='+encodeURIComponent(productURL(p).slice(1)));return}
    loading(true)
    try{
      const body=new URLSearchParams({action:'toggle',product_id:p.id,csrf_token:site.csrf})
      const r=await fetch('/api/wishlist.php',{method:'POST',body})
      const d=await r.json()
      if(d.ok)like(d.in_wishlist)
      tell(d.msg)
    }catch{tell('Unable to update wishlist.')}finally{loading(false)}
  }
  return <div><div className="gallery-wrap">
    <div className="detail-img">{current?<button style={{display:'block',border:0,width:'100%',cursor:'zoom-in'}} onClick={()=>dialog.current.showModal()}><img alt={p.title} src={imageURL(current)}/></button>:<div style={{display:'grid',placeItems:'center',height:320,fontSize:80}}>💻</div>}</div>
    <button aria-label="Wishlist" aria-pressed={liked} disabled={busy} className={'wish-float-btn '+(liked?'active':'')} onClick={wishlist}>{liked?'❤️':'🤍'}</button>
    </div><span role="status">{message}</span>
    {images.length>1&&<div className="gallery-thumbs">{images.map((img,i)=><button key={i} className={'gallery-thumb '+(img===current?'active':'')} onClick={()=>set(img)}><img alt={'Preview '+(i+1)} src={imageURL(img)}/></button>)}</div>}
    {(p.hasDemo||safeURL(p.demo_url))&&<div className="demo-under-gallery"><a className="btn btn-outline btn-block" target="_blank" rel="noreferrer" href={safeURL(p.demo_url)||'/demo.php#demo-'+p.id}>🔗 Live Demo</a></div>}
    {current&&<dialog ref={dialog} className="zoom" onClick={()=>dialog.current.close()}><button aria-label="Close" className="lightbox-close">×</button><img alt={p.title} src={imageURL(current)}/></dialog>}
  </div>
}
function Reviews({p,site,rights,reviews}){
  const avg=reviews.length?(reviews.reduce((n,r)=>n+r.rating,0)/reviews.length).toFixed(1):null
  return <section><h2>Reviews {avg&&' · '+avg+' ★'} ({reviews.length})</h2>
    {rights.orderId&&<details><summary>Write a Review</summary>
      <form method="post" className="review" action="/api/submit_review.php">
        <input type="hidden" name="csrf_token" value={site.csrf}/><input type="hidden" name="product_id" value={p.id}/><input type="hidden" name="order_id" value={rights.orderId}/>
        <label>Rating<select className="form-control" name="rating">{[5,4,3,2,1].map(v=><option key={v} value={v}>{'★'.repeat(v)}</option>)}</select></label>
        <label>Title<input className="form-control" name="title"/></label><label>Your review<textarea name="body" className="form-control" required/></label>
        <button className="btn btn-primary">Submit Review</button>
      </form>
    </details>}
    {reviews.map((r,i)=><article key={i} className="review"><b>{r.name}</b> · <strong>{'★'.repeat(r.rating)}</strong> · {r.created_at.slice(0,10)}<h3>{r.title}</h3><p>{r.body}</p></article>)}
  </section>
}
export default function Product({site,data:{product:p,images,reviews,rights,related}}){
  const [more,expand]=useState(false)
  const description=(p.description||'').replace(/<[^>]+>/g,'').split(/\s+/)
  return <div className="react-page"><div className="container">
    <div className="detail-navigation"><a href="/">← Back</a></div>
    <div className="detail-grid">
      <Gallery {...{p,site,images,rights}}/>
      <div><h1>{p.title}</h1><p>{p.short_desc}</p>
        <p className="description">{(more?description:description.slice(0,40)).join(' ')}</p>
        {description.length>40&&<button className="btn btn-outline btn-sm" onClick={()=>expand(!more)}>{more?'Show less':'Read more'}</button>}
        <Features p={p}/>
        <div className="countdown" style={{padding:14,background:'var(--bg-card2)',justifyContent:'space-between',flexWrap:'wrap'}}><strong style={{color:'var(--success)'}}>{p.cat_name}</strong>⏱ Offer expires in: <Countdown end={p.end}/></div>
        <Price p={p}/>
        <div className="alert alert-success">⚡ Instant Automatic Delivery — Download link &amp; license key sent to your email immediately after payment.</div>
        {site.role==='seller'?<div className="alert alert-error">Seller accounts cannot buy products. <a href="/dashboard.php">Seller Dashboard →</a></div>:
        <a className="btn btn-primary btn-block" onClick={site.role?()=>buy(p.id):undefined} href={site.role?'/checkout.php?product_id='+p.id:'/login.php?next='+encodeURIComponent(productURL(p).slice(1))}>{site.role?'Buy Now':'Login to Buy'} →</a>}
        {!site.role&&<p style={{textAlign:'center',marginTop:10}}>New user? <a href="/register.php">Register free</a></p>}
      </div>
    </div>
    {(!!reviews.length||!!rights.orderId)&&<Reviews {...{p,site,rights,reviews}}/>}
    </div><Related items={related}/>
  </div>
}
