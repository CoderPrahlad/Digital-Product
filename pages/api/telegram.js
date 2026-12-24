import {validWebhook,decide} from '../../server/telegram-actions.mjs'
import {rows} from '../../server/db.mjs'
import {fulfill,reject} from '../../server/commerce.mjs'

export default async function telegram(req,res){
  if(req.method!=='POST')return res.status(405).end()
  const token=process.env.TG_BOT_TOKEN?.trim(),chat=process.env.TG_CHAT_ID?.trim()
  if(!validWebhook(req.headers['x-telegram-bot-api-secret-token'],token))return res.status(403).end()
  const callback=req.body?.callback_query
  if(!callback?.id)return res.status(200).end()
  async function call(method,body){
    try{
      const response=await fetch('https://api.telegram.org/bot'+token+'/'+method,{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(4000)
      })
      if(!response.ok)console.warn('Telegram callback response',method,response.status)
    }catch{console.warn('Telegram callback response failed',method)}
  }
  const answer=text=>call('answerCallbackQuery',{callback_query_id:callback.id,text})
  try{
    const result=await decide(callback,chat,token,{rows,fulfill,reject})
    if(!result)await answer('Unauthorized or invalid button')
    else await Promise.all([answer(result),call('editMessageText',{
      chat_id:chat,message_id:callback.message.message_id,
      text:result+'\n'+(callback.message.text||'').split('\n').slice(1,-1).join('\n'),
      link_preview_options:{is_disabled:true},reply_markup:{inline_keyboard:[]}
    })])
  }catch{
    console.error('Telegram order decision failed')
    await answer('Could not confirm status. Check the order and retry.')
  }
  return res.status(200).end()
}
