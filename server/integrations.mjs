import {rows} from './db.mjs'
export async function configFor(keys){
  const list=await rows('SELECT key_name,key_value FROM settings WHERE key_name IN ('+keys.map(()=>'?').join(',')+')',keys)
  return Object.fromEntries(keys.map(k=>[k.toUpperCase(),list.find(r=>r.key_name===k)?.key_value||process.env[k.toUpperCase()]||'']))
}
export async function notify(text){
  try{
    const {TG_BOT_TOKEN,TG_CHAT_ID}=await configFor(['tg_bot_token','tg_chat_id'])
    if(!TG_BOT_TOKEN||!TG_CHAT_ID)return
    await fetch('https://api.telegram.org/bot'+TG_BOT_TOKEN+'/sendMessage',{method:'POST',body:new URLSearchParams({chat_id:TG_CHAT_ID,text}),signal:AbortSignal.timeout(4000)})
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
