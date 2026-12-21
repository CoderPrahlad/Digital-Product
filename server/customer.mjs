import {hash} from '@node-rs/argon2'
import {matches,emailOK,passwordOK} from './auth.mjs'
import {transaction,rows,nextId} from './db.mjs'
import {redirect,limited,session} from './session.mjs'
import {listing} from './listings.mjs'

export async function customer(req,res,u,action,b,files){
  const id=u.id,pid=Number(b.product_id)
  if(action==='wishlist'){
    const liked=await transaction(async q=>{
      await q('SELECT id FROM users WHERE id=? FOR UPDATE',[id])
      const removed=await q('DELETE FROM wishlist WHERE user_id=? AND product_id=?',[id,pid])
      if(removed.affectedRows)return false
      const result=await q("INSERT INTO wishlist(user_id,product_id) SELECT ?,id FROM products WHERE id=? AND status='active'",[id,pid])
      return !!result.affectedRows
    })
    return res.json({ok:true,in_wishlist:liked,msg:liked?'Added to wishlist':'Removed from wishlist'})
  }
  if(action==='submit_review'){
    if(!/^[1-5]$/.test(b.rating)||!b.body?.trim())return res.status(400).end()
    const slug=await transaction(async q=>{
      const [o]=await q("SELECT p.slug FROM orders o JOIN products p ON p.id=o.product_id WHERE o.id=? AND o.user_id=? AND o.product_id=? AND o.status IN ('paid','delivered') FOR UPDATE",[b.order_id,id,pid])
      if(!o)return null
      if(!(await q('SELECT id FROM reviews WHERE user_id=? AND product_id=?',[id,pid])).length)await q("INSERT INTO reviews(id,product_id,user_id,order_id,rating,title,body,status) VALUES(?,?,?,?,?,?,?,'pending')",[await nextId(q,'reviews'),pid,id,b.order_id,b.rating,b.title||'',b.body])
      return o.slug
    })
    if(!slug)return res.status(403).end()
    return redirect(res,'/product.php?slug='+encodeURIComponent(slug),'Review submitted.')
  }
  if(action!=='account-action')return res.status(404).end()
  if(b.update_account||b.update_password){
    const back='/dashboard.php?tab=account'
    const [old]=await rows('SELECT password FROM users WHERE id=?',[id])
    if(await limited(req,'profile:'+id)||!await matches(b.current_password,old.password))return redirect(res,back,'Check your current password.')
    if(b.update_password){
      if(!passwordOK(b.new_password)||b.new_password!==b.confirm_password)return redirect(res,back,'Use at least 8 characters and confirm your password.')
      const encoded=await hash(b.new_password)
      await transaction(async q=>{
        await q('UPDATE users SET password=? WHERE id=?',[encoded,id])
        await q('DELETE FROM store_sessions WHERE user_id=?',[id])
      })
      await session(req,res,null)
      return redirect(res,'/login.php','Sign in with your new password.')
    }
    if(!emailOK(b.email))return redirect(res,back,'Invalid email.')
    await rows('UPDATE users SET email=?,phone=? WHERE id=?',[b.email,b.phone||'',id])
    return redirect(res,back,'Account saved.')
  }
  if(u.role!=='seller')return res.status(403).end()
  if(b.submit_product||b.edit_product)return listing(res,b,files,id)
  if(b.delete_product){
    await rows('DELETE FROM products WHERE id=? AND seller_id=? AND NOT EXISTS(SELECT 1 FROM orders WHERE product_id=?)',[b.delete_product,id,b.delete_product])
    return redirect(res,'/dashboard.php?tab=listings')
  }
  if(b.save_payout)await rows('UPDATE users SET payout_upi=?,payout_note=? WHERE id=?',[b.payout_upi||'',b.payout_note||'',id])
  if(b.request_withdraw){
    const amount=Number(b.withdraw_amount)
    const ok=await transaction(async q=>{
      await q('SELECT id FROM users WHERE id=? FOR UPDATE',[id])
      const [r]=await q("SELECT SUM(seller_amount) balance FROM seller_earnings WHERE seller_id=? AND payout_status='unpaid'",[id])
      if(!(amount>=50&&amount<=r.balance)||(await q("SELECT id FROM withdraw_requests WHERE user_id=? AND status='pending'",[id])).length)return false
      await q("INSERT INTO withdraw_requests(user_id,amount,note,status) VALUES(?,?,?,'pending')",[id,amount,b.withdraw_note||''])
      return true
    })
    if(!ok)return redirect(res,'/dashboard.php?tab=earnings','Check available balance or pending requests.')
  }
  redirect(res,'/dashboard.php?tab=earnings','Saved.')
}
