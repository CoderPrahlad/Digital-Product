import {catalog} from '../../server/catalog.mjs'
import {context} from '../../server/context.mjs'
export default async function handler(req,res){
  if(req.method!=='GET')return res.status(405).end()
  const site=await context(req,res,{api:'1'})
  if(site.maintenance)return res.status(503).json({maintenance:true})
  res.json(await catalog(req.query))
}