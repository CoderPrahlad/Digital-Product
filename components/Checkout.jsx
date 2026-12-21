import {useState} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {imageURL,productURL} from './Catalog'
import Script from 'next/script'
export default function Checkout({site,data}){
  const o=data.pending
  if(!o)return <Purchase site={site} data={data}/>
  return <form action="/api/submit_usdt.php" method="post" className="checkout-wrap"><section className="checkout-summary">
    <h1>{o.title}</h1><p>{o.order_ref}</p><h2>{o.crypto_amount} USDT</h2><p>Network: {o.crypto_network}</p></section>
    <section className="checkout-form"><h2>Pay with USDT</h2>
    <div className="upi-qr-card"><QRCodeSVG value={o.crypto_address} size={220} title="Wallet address"/></div>
    <p style={{overflowWrap:'anywhere'}}>{o.crypto_address}</p>
    <input type="hidden" name="csrf_token" value={site.csrf}/><input type="hidden" name="order_ref" value={o.order_ref}/>
    <label className="form-group">Transaction ID<input className="form-control" name="txid" required/></label>
    <button className="btn btn-primary">Submit for verification</button></section>
  </form>
}
function Purchase({site,data:{product:p,methods,rate}}){
  const [copied,copy]=useState('')
  const [gateway,select]=useState(methods[0]?.id)
  const [amount,setAmount]=useState(p.amount)
  const [code,setCode]=useState('')
  const [couponMessage,showCoupon]=useState('')
  const [message,tell]=useState('')
  const [busy,setBusy]=useState(false)
  const g=methods.find(m=>m.id===gateway)
  const manual=g&&['upi','crypto'].includes(g.type)
  async function send(body,action='purchase'){
    const r=await fetch('/api/store/'+action,{method:'POST',body})
    const d=await r.json()
    if(!d.ok)throw Error(d.msg||'Payment not confirmed. Check your dashboard before retrying.')
    return d
  }
  async function submit(e){
    e.preventDefault()
    const preview=e.nativeEvent.submitter?.value==='preview'
    const fields=new FormData(e.currentTarget)
    setBusy(true);tell('');showCoupon('')
    try{
      if(preview){
        const d=await send(new URLSearchParams({preview:'1',code,product_id:p.id,csrf_token:site.csrf}))
        setAmount(d.amount);showCoupon('Updated total ₹'+d.amount);return
      }
      if(!g)return
      if(g.type==='razorpay'&&!window.Razorpay)throw Error('Payment window is still loading.')
      const d=await send(fields)
      const receipt='/success.php?ref='+encodeURIComponent(d.ref)
      if(d.order_id){
        new window.Razorpay({key:d.key,order_id:d.order_id,amount:d.amount,currency:'INR',name:site.site,description:p.title,
          handler:async result=>{
            try{await send(new URLSearchParams({...result,ref:d.ref,csrf_token:site.csrf}),'verify');location.assign(receipt)}
            catch(error){tell(error.message)}
          }
        }).open()
      }else location.assign(d.url||receipt+(manual?'&wa=1':''))
    }catch(error){(preview?showCoupon:tell)(error.message)}finally{setBusy(false)}
  }

  const money=n=>'\u20b9'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2})
  const crypto=g?.type==='crypto'
  const total=crypto?(amount/rate).toFixed(2)+' USDT':money(amount)
  const upi=g?.type==='upi'?'upi://pay?'+new URLSearchParams({pa:g.address,pn:g.network||site.site,am:Number(amount).toFixed(2),cu:'INR',tn:'Order '+p.title}).toString().replaceAll('+','%20'):''
  async function copyAddress(){
    try{await navigator.clipboard.writeText(g.address);copy(g.address);setTimeout(()=>copy(''),1800)}
    catch{tell('Select and copy the payment address above.')}
  }
  return <div className="container pay-page">
    <a className="btn btn-outline btn-sm" href={productURL(p)}>&larr; Back</a>
    <form className="checkout-wrap" onSubmit={submit} method="post">
      <input type="hidden" name="csrf_token" value={site.csrf}/><input type="hidden" name="product_id" value={p.id}/>
      <input type="hidden" name="amount" value={amount}/><input type="hidden" name="rate" value={rate}/>
      <input type="hidden" name="gateway" value={gateway??''}/>
      <section className="checkout-summary">
        <h3>Order Summary</h3>
        {p.image&&<img className="pay-cover" src={imageURL(p.image)} alt=""/>}
        <div className="summary-row"><strong>{p.title}</strong></div>
        {!!p.discount_price&&<>
          <div className="summary-row"><span>Original Price</span><s>{money(p.price)}</s></div>
          <div className="summary-row"><span>Discount</span><span className="pay-saving">-{money(p.price-p.amount)}</span></div>
        </>}
        {amount<p.amount&&<div className="summary-row"><span>Coupon</span><span className="pay-saving">-{money(p.amount-amount)}</span></div>}
        <div className="summary-row pay-total"><strong>Total</strong><strong>{money(amount)}</strong></div>
        <div className="pay-code">
          <input className="form-control" aria-label="Coupon code" name="code" placeholder="Coupon code (e.g. SAVE20)" value={code} readOnly={busy} onChange={e=>{setCode(e.target.value.toUpperCase());setAmount(p.amount);showCoupon('');tell('')}}/>
          <button className="btn btn-outline btn-sm" formNoValidate value="preview" disabled={busy||!code.trim()}>Apply</button>
        </div>
        {couponMessage&&<p role="status">{couponMessage}</p>}
        <div className="pay-delivery"><strong>&#9889; Digital Delivery</strong><br/>After payment verification, your download link and license key will be available in My Orders.{p.email&&<> Delivery email: <strong>{p.email}</strong></>}</div>
      </section>
      <section className="checkout-form">
        <h3>Payment</h3>
        {!g?<p>No payment method is available. <a href="/contact.php">Contact support</a></p>:<>
          {methods.length>1&&<div className="pay-choices">{methods.map(m=><button type="button" key={m.id} disabled={busy} aria-pressed={m.id===gateway} className={'btn btn-sm '+(m.id===gateway?'btn-primary':'btn-outline')} onClick={()=>{select(m.id);tell('')}}>{m.name}</button>)}</div>}
          {g.type==='razorpay'&&<Script src="https://checkout.razorpay.com/v1/checkout.js"/>}
          {manual?<div key={g.id}>
            <div className="upi-box">
              <p className="upi-send-label">Send <strong>{total}</strong> to this {crypto?'wallet':'UPI ID'}</p>
              <div className="upi-id-pill"><span className="upi-id">{g.address}</span>
                <button className="upi-copy-btn" type="button" onClick={copyAddress}>{copied===g.address?'Copied':'Copy'}</button>
              </div>
              <p className="upi-name-text">{crypto?'Network':'Name'}: {g.network||site.site}</p>
              <div className="upi-qr-card"><QRCodeSVG value={upi||g.address} size={220} level="M" title={crypto?'Wallet address':'Scan to pay via UPI'}/></div>
              <p className="upi-scan-hint">{crypto?'Check the network before sending.':'Scan with any UPI app to auto-fill payment'}</p>
              {!!upi&&<><div className="upi-app-divider">On this phone</div><a className="upi-app-btn" href={upi}>Pay {total} with UPI App</a></>}
            </div>
            <label className="form-group">{crypto?'Transaction ID':'UTR / Transaction Reference Number'} *
              <input className="form-control" name="utr" placeholder={crypto?'Enter TXID':'Enter UTR number'} required minLength={6} maxLength={128}/>
              <small className="form-hint">Find this in your payment app under transaction details.</small>
            </label>
            <label className="form-group">Payment Screenshot (optional)<input className="form-control" type="file" name="proof" accept="image/png,image/jpeg,image/webp"/></label>
          </div>:<p className="pay-provider">Pay securely via {g.name}.{g.type==='razorpay'?' UPI, cards, net banking and wallets accepted.':''}</p>}
          <button type="submit" className="upi-submit-btn" value="pay" disabled={busy}>{busy?'Please wait...':manual?'Submit for verification':'Pay '+total+' via '+g.name}</button>
          {message&&<p role="status">{message}</p>}
        </>}
      </section>
    </form>
  </div>
}
