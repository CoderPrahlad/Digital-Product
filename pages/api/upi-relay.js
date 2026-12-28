import {authorized,credit,saveCredit} from '../../server/upi.mjs'

export const config={api:{bodyParser:{sizeLimit:'32kb'}}}
export default async function relay(req,res){
  if(req.method!=='POST')return res.status(405).end()
  if(!authorized(req.headers.authorization,process.env.UPI_RELAY_SECRET))return res.status(401).end()
  const event=credit(req.body)
  if(!event)return res.status(200).json({accepted:false})
  try{await saveCredit(event)}
  catch{return res.status(503).json({error:'Alert storage unavailable'})}
  return res.status(200).json({accepted:true})
}
