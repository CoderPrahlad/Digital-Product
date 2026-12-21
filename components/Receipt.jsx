import {useEffect,useState} from 'react'
export default function Receipt({site,data:{order:o,offer}}){
  const [show,set]=useState(false)
  useEffect(()=>{if(offer){const timer=setTimeout(()=>set(true),2500);return ()=>clearTimeout(timer)}},[offer])
  const usdt=o.payment_method==='usdt'
  const message="Hi, I've paid for order "+o.order_ref+" via "+(usdt?'USDT':'UPI')+".\nProduct: "+o.title+"\nAmount: "+(usdt?'USDT '+o.crypto_amount+' · ':'')+"₹"+o.amount+"\n"+(usdt?'TXID':'UTR')+": "+o.utr_number+"\nPlease confirm."
  const paid=['paid','delivered'].includes(o.status)
  return <div className="container"><div className="success-wrap"><div className="success-icon">{paid?'🎉':'⏳'}</div><h2>{paid?'Payment Successful!':'Order status · '+o.status}</h2>
  {o.status==='pending'&&<p>Payment verification is pending. Check your dashboard for downloads after confirmation.</p>}
  <div className="ac-card">{Object.entries({'Order Ref':o.order_ref,Product:o.title,Amount:'₹'+o.amount,'License Key':o.license_key}).map(([key,v])=>v&&<div key={key} style={{display:'flex',justifyContent:'space-between',padding:12,gap:10}}>{key}<b>{v}</b></div>)}</div>
  {o.download_token&&<a className="btn btn-primary btn-block" href={'/download.php?'+new URLSearchParams({ref:o.order_ref,token:o.download_token})}>Download Now</a>}
  <a className="btn btn-outline btn-block" href="/dashboard.php">View All Orders</a></div>
  {show&&<div role="dialog" aria-label="Payment confirmation" className="wa-popup-backdrop show" onClick={()=>set(false)}><div className="wa-popup-card"><h2>Confirm payment on WhatsApp</h2><div className="wa-popup-actions"><button className="btn btn-outline">Cancel</button><a className="btn btn-primary" target="_blank" rel="noopener noreferrer" href={'https://wa.me/'+site.wa+'?text='+encodeURIComponent(message)}>Open WhatsApp</a></div></div></div>}</div>
}