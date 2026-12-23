import {checkDemos} from '../../server/demo-health.mjs'

export const config={maxDuration:60}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store')
  const secret=process.env.CRON_SECRET
  if(req.method!=='GET'||!secret||req.headers.authorization!=='Bearer '+secret)return res.status(403).end()
  return res.json(await checkDemos())
}
