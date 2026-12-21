import {auth} from '../../../server/auth.mjs'
import {validPost,redirect} from '../../../server/session.mjs'
export const config={api:{bodyParser:{sizeLimit:'32kb'}}}
export default async function form(req,res){
  const {action}=req.query
  res.setHeader('Cache-Control','private, no-store')
  if(!['contact','login','register','forgot_password','reset_password'].includes(action))return res.status(404).end()
  if(!validPost(req,req.body)||Object.values(req.body).some(v=>typeof v!=='string'))return res.status(403).end()
  try{await auth(req,res,action,req.body)}catch(e){
    if(e.code==='ER_DUP_ENTRY')return redirect(res,'/login.php','Account already exists.')
    console.error('Form failed',action,e.code||e.name)
    res.status(500).send('Unable to process your request.')
  }
}
