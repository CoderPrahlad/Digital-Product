import {context} from '../server/context.mjs'
import {rows} from '../server/db.mjs'
import {quote} from '../server/checkout.mjs'
import Shell from '../components/Shell'
import QRCode from 'qrcode'
export async function getServerSideProps({req,res,query}){
  const site=await context(req,res)
  if(site.maintenance)return {redirect:{destination:'/',permanent:false}}
  const id=Number(query.product_id)
  if(!Number.isSafeInteger(id))return {notFound:true}
  if(!site.uid)return {redirect:{destination:'/login.php?next='+encodeURIComponent('checkout.php?product_id='+id),permanent:false}}
  delete site.uid
  const code=String(query.code||'').trim().toUpperCase()
  const p=await quote(rows,id,code)
  if(!p)return code?{redirect:{destination:'/checkout.php?product_id='+id+'&invalid=1',permanent:false}}:{notFound:true}
  const gateways=await rows("SELECT id,type,name,upi_name,upi_id FROM payment_gateways WHERE enabled=1 AND type IN ('upi','crypto') AND upi_id<>'' ORDER BY sort_order")
  for(const g of gateways){
    if(g.type!=='upi'||p.amount<=0)continue
    const params=new URLSearchParams({pa:g.upi_id,pn:g.upi_name||g.name,am:p.amount.toFixed(2),cu:'INR'})
    g.link='upi://pay?'+params.toString().replaceAll('+','%20')
    g.qr=await QRCode.toDataURL(g.link,{width:240})
  }
  return {props:{site,p,gateways,code,invalid:!!query.invalid}}
}
export default function Checkout({site,p,gateways,code,invalid}){
  return <Shell site={site} title="Checkout"><section className="page-card react-page">
    <h1>{p.title}</h1><h2>INR {p.amount.toFixed(2)}</h2>
    <form><input type="hidden" name="product_id" value={p.id}/><label>Coupon<input className="form-control" name="code" defaultValue={code}/></label><button className="btn btn-outline">Apply</button></form>
    {invalid&&<p>Coupon unavailable</p>}
    {!gateways.length&&<p>No payment option available. Please contact support.</p>}
    {gateways.map(g=><form key={g.id} action="/api/checkout" method="post">
      <h3>{g.name}</h3>{g.type==='upi'&&<p>Pay {g.upi_name} using UPI ID <strong>{g.upi_id}</strong>. Delivery follows manual verification.</p>}
      {g.qr&&<div><img src={g.qr} width="240" height="240" alt={'Scan to pay '+g.upi_id}/><p><a className="btn btn-outline" href={g.link}>Pay ₹{p.amount.toFixed(2)} in UPI app</a></p>
        <p>After payment, enter the 12-digit UTR below. Pay only once.</p></div>}
      <input type="hidden" name="gateway" value={g.id}/><input type="hidden" name="csrf_token" value={site.csrf}/>
      <input type="hidden" name="id" value={p.id}/><input type="hidden" name="amount" value={p.amount}/><input type="hidden" name="code" value={code}/>
      {g.type==='crypto'?<button name="crypto" value="1" className="btn btn-primary">Get USDT payment details</button>:<><label>Transaction reference (UTR)<input className="form-control" name="utr" required pattern="[0-9]{12}"/></label>
      <button className="btn btn-primary btn-block">Submit for verification</button></>}
    </form>)}
  </section></Shell>
}
