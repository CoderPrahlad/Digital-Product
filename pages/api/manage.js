import {current,valid,notice} from '../../server/session.mjs'
import {manage} from '../../server/management.mjs'
import {settings} from '../../server/context.mjs'
export default async function handler(req,res){
  if(!valid(req)||!await current(req,true))return res.status(403).end()
  const ok=await manage(req.body,await settings())
  notice(res,ok?'Saved.':'Cannot update this record. Check the order status and product download URL.',ok?'/admin/'+req.body.section+'.php':'/admin/dashboard.php')
}
