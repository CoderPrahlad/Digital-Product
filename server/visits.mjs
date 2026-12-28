import {rows} from './db.mjs'
import {digest} from './session.mjs'

let ready
async function ensureTable(){
  ready??=rows(`CREATE TABLE IF NOT EXISTS store_visit_days (
    visit_day DATE NOT NULL, visitor CHAR(64) CHARACTER SET ascii NOT NULL,
    views INT UNSIGNED DEFAULT 0, products INT UNSIGNED DEFAULT 0,
    clicks INT UNSIGNED DEFAULT 0, registrations INT UNSIGNED DEFAULT 0,
    last_view DATETIME, PRIMARY KEY(visit_day,visitor), KEY visitor_time(visitor,last_view)
  )`).catch(error=>{ready=null;throw error})
  await ready
}

export function visitorKey(req){
  const id=req.cookies.store_browser
  if(req.cookies.store_metrics!=='yes'||!/^([a-f0-9]{32})$/.test(id||''))return null
  const agent=req.headers['user-agent']
  if(!agent||/bot|spider|crawler|headless|lighthouse|curl|wget|preview|facebookexternalhit|python-requests/i.test(agent))return null
  return digest(id)
}

const today='DATE(UTC_TIMESTAMP()+INTERVAL 330 MINUTE)'
export async function recordVisit(key,type){
  const view=Number(type!=='buy')
  await ensureTable()
  await rows(`INSERT INTO store_visit_days(visit_day,visitor,views,products,clicks,last_view)
    VALUES (${today},?,?,?,?,IF(?,UTC_TIMESTAMP(),NULL))
    ON DUPLICATE KEY UPDATE views=views+?, products=products+?, clicks=clicks+?,
    last_view=IF(?,UTC_TIMESTAMP(),last_view)`,
    [key,view,Number(type==='product'),1-view,view,view,Number(type==='product'),1-view,view])
}

export async function attributeRegistration(req){
  const key=visitorKey(req)
  if(!key)return
  try{
    await ensureTable()
    const [visit]=await rows('SELECT 1 FROM store_visit_days WHERE visitor=? AND last_view>=UTC_TIMESTAMP()-INTERVAL 30 DAY LIMIT 1',[key])
    if(visit)await rows(`INSERT INTO store_visit_days(visit_day,visitor,registrations) VALUES (${today},?,1)
      ON DUPLICATE KEY UPDATE registrations=registrations+1`,[key])
  }catch{console.error('Registration analytics unavailable')}
}

export const periods={today:0,'7d':6,'30d':29,all:null}
export async function report(range){
  const days=periods[range]
  await ensureTable()
  const [totals]=await rows(`SELECT SUM(views) AS visits, COUNT(DISTINCT IF(views>0,visitor,NULL)) AS visitors,
    SUM(products) AS products,SUM(clicks) AS clicks,SUM(registrations) AS registrations
    FROM store_visit_days ${days===null?'':'WHERE visit_day >= '+today+' - INTERVAL ? DAY'}`,days===null?[]:[days])
  return totals
}
