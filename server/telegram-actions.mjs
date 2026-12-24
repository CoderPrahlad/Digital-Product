import {createHmac,timingSafeEqual} from 'node:crypto'

const sign=(key,value)=>createHmac('sha256',key).update(value).digest('hex')
export const webhookSecret=token=>sign(token,'devstore/telegram/webhook/v1')
export function validWebhook(header,token){
  return !!token&&typeof header==='string'&&/^[a-f0-9]{64}$/.test(header)&&
    timingSafeEqual(Buffer.from(header),Buffer.from(webhookSecret(token)))
}
export function callbackData(action,ref,chat,token){
  const value=action+':'+ref
  return value+':'+sign(token,'payment/'+chat+'/'+value).slice(0,24)
}
export async function decide(callback,chat,token,ops){
  const message=callback?.message
  if(!chat||message?.chat?.type!=='private'||String(message.chat.id)!==chat||
    String(callback.from?.id)!==chat||callback.from?.is_bot||!message.message_id||
    typeof callback.data!=='string')return null
  const match=/^(approve|reject):(DS[A-F0-9]{20}):[a-f0-9]{24}$/.exec(callback.data)
  if(!match)return null
  const [,action,ref]=match
  if(callbackData(action,ref,chat,token)!==callback.data)return null
  const getStatus=async()=> (await ops.rows(
    "SELECT status FROM orders WHERE order_ref=? AND payment_method IN ('upi_manual','usdt') AND COALESCE(utr_number,'')<>'' LIMIT 1",[ref]))[0]?.status
  let status=await getStatus()
  if(status==='pending'){
    if(action==='approve')await ops.fulfill(ref)
    else await ops.reject(ref)
    status=await getStatus()
  }
  if(!status)return 'Order unavailable'
  if(status==='pending')throw Error('Order still pending')
  return ['paid','delivered'].includes(status)?'✅ Accepted':status==='rejected'?'❌ Rejected':'Order: '+status
}
