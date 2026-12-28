import {createHmac} from 'node:crypto'
import {origin} from './session.mjs'
import {paymentText} from './payment-alert.mjs'

// Opaque navigation hint only. Admin login and CSRF are still required.
export function reviewTag(ref,key=process.env.SESSION_SECRET){
  return createHmac('sha256',key).update('admin-review/'+ref).digest('hex').slice(0,32)
}

export async function notifyPayment(ref,send=fetch,env=process.env,query){
  try{
    const token=env.TG_BOT_TOKEN?.trim()
    const chat=env.TG_CHAT_ID?.trim()
    if(!token||!/^\d+:[\w-]+$/.test(token)||!/^\d+$/.test(chat)){
      console.warn('Telegram alerts require TG_BOT_TOKEN and private TG_CHAT_ID')
      return false
    }
    const base=new URL(env.TG_ADMIN_URL||origin()).origin
    const tag=reviewTag(ref,env.SESSION_SECRET)
    const button=(text,action)=>({text,url:base+'/admin/orders.php?review='+action+'-'+tag})
    const text=await paymentText(ref,query)
    if(!text)return false
    const payload={chat_id:chat,text,protect_content:true,link_preview_options:{is_disabled:true}}
    if(base.startsWith('https://')){
      payload.reply_markup={inline_keyboard:[[button('✅ Accept','approve'),button('❌ Reject','reject')]]}
    }else payload.text+=' Open Admin → Orders on the local store.'
    const response=await send('https://api.telegram.org/bot'+token+'/sendMessage',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(5000)
    })
    if(response.ok&&(await response.json()).ok)return true
    console.warn('Telegram rejected payment alert',response.status)
  }catch{console.warn('Telegram payment alert failed')}
  return false
}
