import dynamic from 'next/dynamic'
import {rows} from '../server/db.mjs'
import {createHash} from 'node:crypto'
import Shell from '../components/Shell'
import {Home,Demos,Search} from '../components/Catalog'
import {context} from '../server/context.mjs'
import {catalog,demos,detail,text} from '../server/catalog.mjs'

const Receipt=dynamic(()=>import('../components/Receipt'))
const Account=dynamic(()=>import('../components/Account'))
const Product=dynamic(()=>import('../components/Product'))
const Forms=dynamic(()=>import('../components/Forms'))

const titles={reset_password:'Reset Password',success:'Order details',dashboard:'Dashboard',wishlist:'My Wishlist',home:'Premium Store',demo:'Live Demos',search:'Browse Products',product:'Product',login:'Login',register:'Register',contact:'Contact',forgot_password:'Forgot Password'}
export async function getServerSideProps({req,res,params,query}){
  const view=(params?.path||[]).join('/').replace(/\.php$/,'')||'home'
  if(!Object.hasOwn(titles,view))return {notFound:true}
  const slug=text(query.slug)
  const account=['dashboard','wishlist'].includes(view)
  const site=await context(req,res,{account:account?'1':'',tab:account?(view==='wishlist'?'wishlist':text(query.tab)):'',pid:account?text(query.pid):'',ref:view==='register'?text(query.ref):'',slug:view==='product'?slug:''})
  if(site.maintenance){
    res.statusCode=503
    return {props:{view,site,data:null,title:'Under Maintenance'}}
  }
  if(site.role&&['login','register','forgot_password','reset_password'].includes(view))return {redirect:{destination:'/dashboard.php',permanent:false}}
  const uid=site.uid
  delete site.uid
  let data
  if(view==='reset_password'){
    const email=text(query.email),token=text(query.token)
    res.setHeader('Referrer-Policy','no-referrer')
    const now=new Date(Date.now()+19800000).toISOString().slice(0,19).replace('T',' ')
    const valid=email&&token&&(await rows('SELECT id FROM password_resets WHERE email=? AND token_hash=? AND used=0 AND expires_at>? LIMIT 1',[email,createHash('sha256').update(token).digest('hex'),now])).length
    data=valid?{email,token}:{}
  }else if(view==='success'){
    if(!uid)return {redirect:{destination:'/login.php',permanent:false}}
    const [order]=await rows('SELECT o.order_ref,o.status,o.amount,o.payment_method,o.crypto_amount,o.utr_number,o.license_key,o.download_token,p.title FROM orders o JOIN products p ON p.id=o.product_id WHERE o.order_ref=? AND o.user_id=? LIMIT 1',[text(query.ref),uid])
    if(!order)return {redirect:{destination:'/dashboard.php',permanent:false}}
    if(!['paid','delivered'].includes(order.status)){delete order.license_key;delete order.download_token}
    data={order,offer:order.status==='pending'&&query.wa==='1'}
  }else if(account){
    if(!site.role)return {redirect:{destination:'/login.php?next='+view+'.php',permanent:false}}
    data=site.account
    delete site.account
  }else if(view==='home')data=await catalog({cat:query.cat},'home')
  else if(view==='search')data=await catalog(query,'search')
  else if(view==='demo')data=await demos()
  else if(view==='product'){
    data=await detail(slug,uid)
    if(!data)return {notFound:true}
  }else{
    const next=text(query.next)
    data={role:query.role==='seller'?'seller':'buyer',next:/^[a-z_]+\.php(\?[^#]*)?$/.test(next)?next:''}
  }
  return {props:{site,view,data,title:data.product?.title||titles[view]}}
}
export default function Store(props){
  const Page=({success:Receipt,dashboard:Account,wishlist:Account,home:Home,search:Search,demo:Demos,product:Product})[props.view]||Forms
  if(props.view==="dashboard" && props.site.role==="seller" && props.data)return <Account {...props}/>
  return <Shell {...props} q={props.data?.f?.q||''}><Page {...props}/></Shell>
}