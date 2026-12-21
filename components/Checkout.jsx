import {useState} from 'react'
import Script from 'next/script'
export default function Checkout({site,data}){
  const o=data.pending
  if(!o)return <Purchase site={site} data={data}/>
  return <form action="/api/submit_usdt.php" method="post" className="page-card react-page">
    <h1>{o.title}</h1><p>Send {o.crypto_amount} USDT via {o.crypto_network} to {o.crypto_address}</p>
    <input type="hidden" name="csrf_token" value={site.csrf}/><input type="hidden" name="order_ref" value={o.order_ref}/>
    <label>Transaction ID<input className="form-control" name="txid" required/></label>
    <button className="btn btn-primary">Submit for verification</button>
  </form>
}
function Purchase({site,data:{product:p,methods,rate}}){
  const [gateway,select]=useState(methods[0]?.id)
  const [amount,setAmount]=useState(p.amount)
  const [code,setCode]=useState('')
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
    setBusy(true);tell('')
    try{
      if(preview){
        const d=await send(new URLSearchParams({preview:'1',code,product_id:p.id,csrf_token:site.csrf}))
        setAmount(d.amount);tell('Updated total ₹'+d.amount);return
      }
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
    }catch(error){tell(error.message)}finally{setBusy(false)}
  }
  return <section className="container react-page" style={{maxWidth:640}}>
    <h1>Checkout</h1><h2>{p.title}</h2>
    {!g?<p>No payment method is currently available. <a href="/contact.php">Contact support</a></p>:
    <form className="ac-card" onSubmit={submit}>
      <input type="hidden" name="csrf_token" value={site.csrf}/><input type="hidden" name="product_id" value={p.id}/><input type="hidden" name="amount" value={amount}/><input type="hidden" name="rate" value={rate}/>
      <label>Coupon<input className="form-control" name="code" value={code} onChange={e=>{setCode(e.target.value);setAmount(p.amount)}}/></label>
      <button className="btn btn-outline" formNoValidate value="preview" disabled={busy}>Apply coupon</button>
      <label>Payment method<select className="form-control" name="gateway" value={gateway} onChange={e=>select(+e.target.value)}>
        {methods.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
      </select></label>
      <h2>Total ₹{amount}</h2>
      {g.type==='razorpay'&&<Script src="https://checkout.razorpay.com/v1/checkout.js"/>}
      {manual&&<div key={g.id} style={{overflowWrap:'anywhere'}}>
        <p>Send {g.type==='crypto'?(amount/rate).toFixed(2)+' USDT':'₹'+amount} to {g.address} ({g.network}).</p>
        <label>UTR / transaction ID<input className="form-control" name="utr" required minLength={6}/></label>
        <label>Payment screenshot<input className="form-control" type="file" name="proof" accept="image/png,image/jpeg,image/webp"/></label>
      </div>}
      <p role="status">{message}</p><button value="pay" className="btn btn-primary" disabled={busy}>{manual?'Submit for verification':'Proceed to payment'}</button>
    </form>}
  </section>
}
