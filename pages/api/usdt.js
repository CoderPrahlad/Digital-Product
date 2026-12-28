import {unavailable} from '../../server/context.mjs'
import {current,valid} from '../../server/session.mjs'
import {transaction} from '../../server/db.mjs'
import {notifyPayment} from '../../server/telegram.mjs'
export default async function submit(req,res){
  if(await unavailable(req,res))return
  if(!valid(req))return res.status(403).end()
  const user=await current(req)
  if(!user)return res.status(401).end()
  const {ref,txid}=req.body
  if(!/^(0x)?[a-f0-9]{64}$/i.test(txid))return res.status(400).end()
  const saved=await transaction(async q=>{
    if((await q('SELECT id FROM orders WHERE utr_number=? FOR UPDATE',[txid])).length)return false
    return (await q("UPDATE orders SET utr_number=? WHERE order_ref=? AND user_id=? AND payment_method='usdt' AND status='pending' AND utr_number IS NULL",[txid,ref,user.id])).affectedRows===1
  })
  if(!saved)return res.status(409).send('Already submitted or order unavailable.')
  await notifyPayment(ref)
  res.redirect(303,'/success.php?wa=1&ref='+encodeURIComponent(ref))
}
