export async function quote(query,productId,code='',lock=false){
  const suffix=lock?' FOR UPDATE':''
  const [p]=await query("SELECT id,title,COALESCE(NULLIF(discount_price,0),price) amount FROM products WHERE id=? AND status='active'"+suffix,[productId])
  if(!p||!code)return p||null
  const [c]=await query("SELECT id,type,value FROM coupons WHERE code=? AND active=1 AND (expires_at IS NULL OR expires_at>UTC_TIMESTAMP()+INTERVAL 330 MINUTE) AND COALESCE(min_order,0)<=? AND (COALESCE(max_uses,0)=0 OR used_count<max_uses)"+suffix,[code,p.amount])
  if(!c)return null
  const discount=c.type==='percent'?p.amount*c.value/100:c.value
  return {...p,amount:Math.max(0,Math.round((p.amount-discount)*100)/100),coupon:c.id}
}
