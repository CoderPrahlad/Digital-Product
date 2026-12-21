import {unavailable} from '../../server/context.mjs'
import {rows} from '../../server/db.mjs'
import {current,valid,notice,random,origin} from '../../server/session.mjs'
import {limited,emailOK} from '../../server/auth.mjs'
export default async function handler(req,res){
  if(await unavailable(req,res))return
  const op=req.query.operation
  if(op==='get_usdt_rate.php'){
    res.setHeader('Cache-Control','public,s-maxage=300')
    let rate=93
    try{
      const r=await fetch('https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=inr',{signal:AbortSignal.timeout(3000)})
      const d=await r.json()
      if(d.tether?.inr>0)rate=d.tether.inr
    }catch{}
    return res.json({rate})
  }
  res.setHeader('Cache-Control','private, no-store')
  const b=req.body
  if(op==='newsletter_subscribe.php'&&req.method==='POST'&&req.headers.origin===origin()){
    const email=String(b.email||'').trim().toLowerCase()
    if(!emailOK(email)||await limited('newsletter:'+email))return res.status(400).json({msg:'Check your email or try later.'})
    await rows("INSERT INTO newsletter_subscribers(email,name,token) VALUES (?,'',?) ON DUPLICATE KEY UPDATE email=email",[email,random()])
    return res.json({ok:true,msg:'Thanks for subscribing.'})
  }
  if(!valid(req))return res.status(403).end()
  const u=await current(req)
  if(!u)return res.status(401).json({ok:false,msg:'Please sign in.'})
  const id=Number(b.product_id)
  if(!Number.isSafeInteger(id))return res.status(400).end()
  const [p]=await rows("SELECT slug FROM products WHERE id=? AND status='active'",[id])
  if(!p)return res.status(404).end()
  if(op==='wishlist.php'&&b.action==='toggle'){
    const deleted=await rows('DELETE FROM wishlist WHERE user_id=? AND product_id=?',[u.id,id])
    if(!deleted.affectedRows)await rows('INSERT INTO wishlist(user_id,product_id) VALUES (?,?)',[u.id,id])
    return res.json({ok:true,in_wishlist:!deleted.affectedRows,msg:deleted.affectedRows?'Removed from wishlist':'Added to wishlist'})
  }
  if(op==='submit_review.php'){
    const rating=Number(b.rating)
    if(!Number.isInteger(rating)||rating<1||rating>5||!b.body?.trim())return res.status(400).end()
    const r=await rows("INSERT INTO reviews(product_id,user_id,order_id,rating,title,body,status) SELECT product_id,user_id,id,?,?,?,'pending' FROM orders WHERE user_id=? AND product_id=? AND status IN ('paid','delivered') AND NOT EXISTS(SELECT 1 FROM reviews WHERE user_id=? AND product_id=?) LIMIT 1",[rating,b.title||'',b.body,u.id,id,u.id,id])
    return notice(res,r.affectedRows?'Review submitted for moderation.':'Review unavailable.','/product.php?slug='+encodeURIComponent(p.slug))
  }
  res.status(404).end()
}
