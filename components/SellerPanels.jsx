import {useRef,useState} from 'react'

const amount=n=>'₹'+Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})

function Metrics({values,referral=false}){
  return <div className={(referral?'seller-ref-grid':'seller-stat-grid')+' seller-metrics'}>
    {Object.entries(values).map(([label,value],i)=><div key={label} className="section-card">
      <div style={{color:(referral?['#a78bfa','#34d399','#fbbf24']:['#34d399','#a78bfa'])[i]}}>{value}</div>
      <div>{label}</div>
    </div>)}
  </div>
}
function Card({title,children}){
  return <section className="section-card seller-box"><h3>{title}</h3>{children}</section>
}
function Form({csrf,action,button,primary,children}){
  return <form method="post" action="/account-action.php">
    <input type="hidden" name="csrf_token" value={csrf}/>
    <input type="hidden" name={action} value="1"/>
    {children}
    <button className={'btn btn-sm '+(primary?'btn-primary':'btn-outline')}>{button}</button>
  </form>
}
function Input({label,...props}){
  return <label>{label}<input className="form-control" {...props}/></label>
}
function History({title,items}){
  if(!items?.length)return null
  return <Card title={title}>{items.map((w,i)=><div className="ac-line" key={i}><b>{amount(w.amount)}</b>{w.status||w.description||w.type} · {w.note} {w.created_at}</div>)}</Card>
}
export function SellerReferral({d,site}){
  const input=useRef(null)
  const [copy,setCopy]=useState('📋 Copy')
  async function copyLink(){
    try{await navigator.clipboard.writeText(d.refLink);setCopy('✓ Copied')}
    catch{input.current.select();setCopy('Copy manually')}
  }
  return <>
    <Metrics referral values={{'People Referred':d.refStats.total,'Total Earned':amount(d.refStats.earned),'Wallet Balance':amount(d.me.wallet_balance)}}/>
    <Card title="🔗 Your Referral Link">
      <div className="seller-share"><input ref={input} readOnly aria-label="Referral link" value={d.refLink} onFocus={e=>e.target.select()}/><button type="button" onClick={copyLink} className="btn btn-sm btn-primary">{copy}</button></div>
      <div className="seller-share"><a className="btn btn-sm btn-outline" href={'https://wa.me/?text='+encodeURIComponent(d.refLink)} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>
      <a className="btn btn-sm btn-outline" href={'https://t.me/share/url?'+new URLSearchParams({url:d.refLink,text:'Join '+site.site})} target="_blank" rel="noopener noreferrer">✈️ Telegram</a></div>
    </Card>
    <Card title="👥 Your Referrals">{d.refUsers.length?<div className="table-wrap"><table>
      <thead><tr><th>Name</th><th>Joined</th><th>Commission</th></tr></thead>
      <tbody>{d.refUsers.map((u,i)=><tr key={i}><td>{u.name}</td><td>{u.created_at}</td><td>{amount(u.earned)}</td></tr>)}</tbody>
    </table></div>:<p className="seller-no-ref">No referrals yet. Share your link!</p>}</Card>
    <History title="Wallet History" items={d.wallet}/>
  </>
}
export function SellerAccount({d,site}){
  return <div className="seller-two-grid">
    <Card title="✉️ Change Email / Phone"><Form csrf={site.csrf} action="update_account" button="Save Changes">
      <Input label="Email Address" type="email" name="email" required defaultValue={d.me.email}/>
      <Input label="Phone / WhatsApp" type="tel" name="phone" defaultValue={d.me.phone||''}/>
      <Input label="Current Password *" type="password" autoComplete="current-password" name="current_password" required/>
    </Form></Card>
    <Card title="🔒 Change Password"><Form csrf={site.csrf} action="update_password" button="Update Password" primary>
      <Input label="Current Password *" type="password" autoComplete="current-password" name="current_password" required/>
      <Input label="New Password" type="password" autoComplete="new-password" name="new_password" minLength={8} maxLength={256} required placeholder="Min 8 characters"/>
      <Input label="Confirm New Password" type="password" autoComplete="new-password" name="confirm_password" minLength={8} maxLength={256} required/>
    </Form></Card>
  </div>
}
export function SellerEarnings({d,site}){
  const {es,me}=d
  return <>
    <Metrics values={{'Unpaid Balance':amount(es.unpaid_balance),'Total Earned':amount(es.total_earned),'Paid Out':amount(es.paid_out),'Total Sales':es.total_sales}}/>
    <div className="seller-two-grid">
      <Card title="💳 Payout Details"><Form csrf={site.csrf} action="save_payout" button="Save Details">
        <Input label="UPI ID / Payment Address" name="payout_upi" defaultValue={me.payout_upi||''} placeholder="yourname@upi"/>
        <Input label="Bank Details / Note (optional)" name="payout_note" defaultValue={me.payout_note||''} placeholder="Account no, IFSC..."/>
      </Form></Card>
      <Card title="📤 Request Withdrawal">{d.pending?<p>Withdrawal pending · {amount(d.pending)}</p>:es.unpaid_balance>=50?
        <Form csrf={site.csrf} action="request_withdraw" button="Request Withdrawal" primary>
          <Input label="Amount (₹) *" type="number" name="withdraw_amount" required min="50" max={Math.floor(es.unpaid_balance)} defaultValue={Math.floor(es.unpaid_balance)}/>
          <Input label="Note (optional)" name="withdraw_note"/>
        </Form>:<p>{es.unpaid_balance>0?'Minimum withdrawal ₹50':'No unpaid balance yet.'}</p>}</Card>
    </div>
    <History title="Withdrawal History" items={d.withdrawals}/>
  </>
}

