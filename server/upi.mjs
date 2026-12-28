import {createHash,timingSafeEqual} from 'node:crypto'
import {rows} from './db.mjs'

const sources=new Set(['com.phonepe.app','com.google.android.apps.nbu.paisa.user','net.one97.paytm'])
const digest=value=>createHash('sha256').update(value).digest()
export function authorized(header,key){
  return !!key&&key.length>=32&&typeof header==='string'&&timingSafeEqual(digest(header),digest('Bearer '+key))
}

export function credit(body,now=Date.now()){
  const source=body?.packageName||body?.package
  const posted=Date.parse(body?.postedAt||body?.post_time)
  if(!sources.has(source)||!Number.isFinite(posted)||posted<now-1800000||posted>now+60000)return
  const text=[body.title,body.text,body.big_text].filter(v=>typeof v==='string').join(' ')
  if(!/\b(received|credited|paid you|sent you)\b/i.test(text)||
    /\b(request\w*|pending|debited|failed|reversed|refund\w*|cashback|otp|collect|you paid|you sent)\b/i.test(text))return
  const amounts=new Set()
  for(const [,value] of text.matchAll(/(?:₹|\bINR|\bRs\.?)\s*(\d[\d,]*(?:\.\d{1,2})?)(?![\d,]|\.\d)/gi)){
    if(!/^(?:\d+|\d{1,3}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value))return
    amounts.add(Math.round(Number(value.replaceAll(',',''))*100))
  }
  const [paise]=amounts
  if(amounts.size!==1||!Number.isSafeInteger(paise)||paise<=0)return
  const refs=new Set([...text.matchAll(/\b(?:UTR|RRN|UPI\s*(?:Ref(?:erence)?|transaction ID))(?:\s*(?:no\.?|number|id))?[\s:#-]*(\d{12})\b/gi)].map(m=>m[1]))
  if(refs.size>1)return
  const utr=[...refs][0]||null
  return {paise,posted,utr,id:digest(JSON.stringify([source,posted,paise,utr])).toString('hex')}
}

export async function saveCredit(event,query=rows){
  await query(`CREATE TABLE IF NOT EXISTS upi_alerts (
    id CHAR(64) PRIMARY KEY, paise BIGINT NOT NULL, posted BIGINT NOT NULL,
    utr CHAR(12), INDEX(posted))`)
  await query('DELETE FROM upi_alerts WHERE posted < ?',[Date.now()-86400000])
  await query('INSERT INTO upi_alerts(id,paise,posted,utr) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE id=id',
    [event.id,event.paise,event.posted,event.utr])
}

export function review(order,events){
  const nearby=events.filter(e=>Number(e.paise)===Math.round(order.amount*100)&&
    e.posted>=order.submitted-1800000&&e.posted<=order.submitted+120000)
  if(nearby.some(e=>e.utr&&e.utr===String(order.utr_number)))return 'Amount + UTR match • check bank'
  if(nearby.some(e=>!e.utr))return 'Amount only • unverified'
  return nearby.length?'UTR mismatch':'No match'
}

export async function annotateOrders(records){
  let events=[]
  try{
    events=await rows('SELECT paise,posted,utr FROM upi_alerts WHERE posted >= ?',[Date.now()-86400000])
  }catch(error){
    if(error.code!=='ER_NO_SUCH_TABLE')events=null
  }
  for(const order of records){
    order.upi_alert=order.payment_method==='upi_manual'&&order.status==='pending'
      ?events?review(order,events):'Relay unavailable':'—'
    delete order.submitted
  }
}
