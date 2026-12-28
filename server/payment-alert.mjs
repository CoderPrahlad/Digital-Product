import {rows} from './db.mjs'

const line=value=>String(value??'').replace(/[\u0000-\u001f\u007f\u2028-\u202e\u2066-\u2069]/g,' ').trim().slice(0,250)

export async function paymentText(ref,query=rows){
  const [o]=await query(`SELECT o.order_ref,o.user_id,o.amount,o.payment_method,o.utr_number,
    o.crypto_amount,o.crypto_network,p.title,u.name,u.role
    FROM orders o JOIN products p ON p.id=o.product_id JOIN users u ON u.id=o.user_id
    WHERE o.order_ref=? AND o.status='pending' AND o.utr_number IS NOT NULL
    AND o.payment_method IN ('upi_manual','usdt') LIMIT 1`,[ref])
  if(!o)return null
  const crypto=o.payment_method==='usdt'
  return [
    'DevStore • Payment pending review',
    'Ref: '+line(o.order_ref),
    (crypto?'TXID: ':'UTR: ')+line(o.utr_number),
    'Amount: ₹'+Number(o.amount).toFixed(2),
    crypto?'Payment: '+line(o.crypto_amount)+' USDT • '+line(o.crypto_network):'Payment: UPI',
    'Product: '+line(o.title),
    'Buyer: '+line(o.name)+' (#'+o.user_id+', '+line(o.role)+')',
    'Verify the credit before accepting.'
  ].join('\n')
}
