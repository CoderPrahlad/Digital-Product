import {context} from '../server/context.mjs'
import {rows} from '../server/db.mjs'
import Shell from '../components/Shell'
export async function getServerSideProps({req,res,query}){
  const site=await context(req,res)
  if(!site.uid||site.maintenance||typeof query.ref!=='string')return {notFound:true}
  const [order]=await rows("SELECT order_ref,crypto_amount,crypto_address,crypto_network FROM orders WHERE order_ref=? AND user_id=? AND payment_method='usdt' AND status='pending' AND utr_number IS NULL",[query.ref,site.uid])
  if(!order)return {notFound:true}
  delete site.uid
  return {props:{site,order}}
}
export default function Crypto({site,order}){
  return <Shell site={site} title="USDT payment"><form action="/api/usdt" method="post" className="page-card react-page">
    <h2>{order.crypto_amount} USDT</h2><p>Network: {order.crypto_network}</p>
    <p style={{overflowWrap:'anywhere'}}>{order.crypto_address}</p>
    <input name="csrf_token" type="hidden" value={site.csrf}/>
    <input name="ref" type="hidden" value={order.order_ref}/>
    <label>Transaction ID<input className="form-control" required name="txid" pattern="(0x)?[a-fA-F0-9]{64}"/></label>
    <button className="btn btn-primary">Submit for manual verification</button>
  </form></Shell>
}
