const fields={
  gateways:['name','type','key_id','key_secret','upi_id','upi_name','sort_order'],
  coupons:['code','type','value','min_order','max_uses','expires_at'],
  user_view:['name','email','phone','password']
}
const commands={
  reviews:['approve','reject','delete'],messages:['read','delete'],newsletter:['unsubscribe','delete'],
  payouts:['paid','rejected'],coupons:['toggle','delete'],gateways:['toggle','delete']
}
function Editor({section,item={},token}){
  return <form method="post" action="/admin/manage.php" className="ac-card">
    {token}<input type="hidden" name="id" value={item.id||0}/>
    {(fields[section]||Object.keys(item)).map(key=><label key={key}>{key.replaceAll('_',' ')}
      {key==='type'?<select className="form-control" name={key} defaultValue={item[key]}>
        {(section==='coupons'?['percent','fixed']:['upi','crypto','razorpay','watchpays']).map(t=><option key={t}>{t}</option>)}
      </select>:<input className="form-control" defaultValue={item[key]??''} name={key} autoComplete="off" type={['key_secret','password','smtp_pass','google_client_secret','tg_bot_token'].includes(key)?'password':key==='expires_at'?'datetime-local':'text'}/>}
    </label>)}
    <button className="btn btn-primary" name="action" value="save">Save</button>
  </form>
}
export default function Management({section,site}){
  const {records,page}=site
  const token=<><input type="hidden" name="csrf_token" value={site.csrf}/><input type="hidden" name="section" value={section}/></>
  return <><div className="admin-topbar"><h1>{section.replace('_',' ')}</h1></div>
    <div className="ac-line">{['coupons','reviews','payouts','messages','newsletter'].map(s=><a key={s} href={'/admin/'+s+'.php'}>{s}</a>)}</div>
    {section==='newsletter'&&<a href="/api/store/admin-export">Export CSV</a>}
    {section==='marketplace'&&<a href="/admin/products.php?vendor=pending">Review seller listings</a>}
    {['settings','user_view'].includes(section)?records[0]&&<Editor token={token} section={section} item={records[0]}/>:
    <>
      {fields[section]&&<details><summary>Add</summary><Editor token={token} section={section}/></details>}
      {!records.length&&<p>No records found.</p>}
      {records.map((item,i)=>{
        let buttons=commands[section]||[]
        if(section==='orders')buttons=item.status==='pending'?(item.payment_method==='razorpay'?['reject']:['approve','reject']):['paid','delivered'].includes(item.status)?['resend','refund']:[]
        if(section==='payouts'&&item.status!=='pending')buttons=[]
        return <div className="ac-card" key={item.id||i}>
          {Object.entries(item).map(([k,v])=>v!==null&&v!==''&&<span key={k} style={{overflowWrap:'anywhere'}}><b>{k.replaceAll('_',' ')}</b> {k==='payment_proof'?<a href={'/uploads/proofs/'+encodeURIComponent(v)}>View proof</a>:String(v)} </span>)}
          {section==='users'&&<a href={'/admin/user_view.php?id='+item.id}>Edit account</a>}
          {section==='gateways'&&<details><summary>Edit</summary><Editor section={section} token={token} item={item}/></details>}
          {!!buttons.length&&<form method="post" action="/admin/manage.php">
            {token}<input type="hidden" name="id" value={item.id}/><input type="hidden" name="order_ref" value={item.order_ref||''}/>
            {['orders','payouts'].includes(section)&&<input name="note" aria-label="Note" placeholder="Note" className="form-control"/>}
            {buttons.map(a=>{
              const label=a==='refund'?'Refund to store wallet':a==='approve'&&section==='orders'?'Confirm verified payment':a
              const financial=section==='payouts'||(section==='orders'&&a!=='resend')
              return financial?<details key={a}><summary>{label}</summary>
                <button className="btn btn-outline" name="action" value={a}>Confirm {a} - {item.amount}</button>
              </details>:<button key={a} className="btn btn-outline" name="action" value={a}>{label}</button>
            })}
          </form>}
        </div>
      })}
      {page>0&&<a href={'?page='+(page-1)}>Previous</a>} {records.length===50&&<a href={'?page='+(page+1)}>Next</a>}
    </>}
  </>
}
