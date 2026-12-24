import {rows} from './db.mjs'
export async function configFor(keys){
  const list=await rows('SELECT key_name,key_value FROM settings WHERE key_name IN ('+keys.map(()=>'?').join(',')+')',keys)
  return Object.fromEntries(keys.map(k=>[k.toUpperCase(),list.find(r=>r.key_name===k)?.key_value||process.env[k.toUpperCase()]||'']))
}
import {callbackData} from './telegram-actions.mjs'
import {paymentText} from './payment-alert.mjs'
export const validReview=value=>typeof value==='string'&&/^(approve|reject)-[a-f0-9]{64}$/.test(value)
export function paymentAlert(ref,chat,token,text){
  const button=(text,action)=>({text,callback_data:callbackData(action,ref,chat,token)})
  return {chat_id:chat,text,protect_content:true,link_preview_options:{is_disabled:true},
    reply_markup:{inline_keyboard:[[button('Accept','approve'),button('Reject','reject')]]}}
}
export async function notify(ref){
  try{
    const token=process.env.TG_BOT_TOKEN?.trim(),chat=process.env.TG_CHAT_ID?.trim()
    const config=token&&chat?{TG_BOT_TOKEN:token,TG_CHAT_ID:chat}:await configFor(['tg_bot_token','tg_chat_id'])
    if(!/^[0-9]+:[a-zA-Z0-9_-]+$/.test(config.TG_BOT_TOKEN)||!(/^[0-9]+$/).test(config.TG_CHAT_ID))return console.warn('Private Telegram settings unavailable')
    const text=await paymentText(ref)
    if(!text)return
    const payload=paymentAlert(ref,config.TG_CHAT_ID,config.TG_BOT_TOKEN,text)
    const response=await fetch('https://api.telegram.org/bot'+config.TG_BOT_TOKEN+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(5000)})
    if(!response.ok||!(await response.json()).ok)console.warn('Telegram notification failed',response.status)
  }catch{console.error('Notification failed')}
}
let quote
export async function exchange(){
  if(+process.env.USDT_INR_RATE>0)return +process.env.USDT_INR_RATE
  if(quote&&Date.now()<quote.expires)return quote.value
  try{
    const r=await fetch('https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=inr',{signal:AbortSignal.timeout(3000)})
    const value=Number((await r.json()).tether?.inr)
    if(value>0&&Number.isFinite(value)){
      quote={value,expires:Date.now()+300000}
      return value
    }
  }catch{}
  return 0
}
