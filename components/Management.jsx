export default function Management({site,section}){
  const {fields,records}=site.management
  const token=<><input name="csrf_token" type="hidden" value={site.csrf}/><input type="hidden" name="section" value={section}/></>
  if(fields)return <form method="post" action="/api/manage" className="ac-card"><h1>Store settings</h1>{token}
    {Object.entries(fields).map(([name,value])=><label key={name}>{name.replaceAll('_',' ')}
      {name==='maintenance_mode'?<select className="form-control" name={name} defaultValue={value}><option value="1">On</option><option value="0">Off</option></select>:<input className="form-control" name={name} defaultValue={value}/>}</label>)}
    <button className="btn btn-primary">Save</button></form>
  const keys=Object.keys(records[0]||{})
  const decision=site.review?.split('-')[0]
  return <section className="ac-card"><h1 style={{textTransform:'capitalize'}}>{section}</h1>
    {decision&&<p>Check the credit in your account before confirming. <a href="/admin/orders.php">All orders</a></p>}
    {!records.length?<p>No records found.</p>:<div style={{overflowX:'auto'}}><table>
      <thead><tr>{keys.map(k=><th key={k}>{k.replaceAll('_',' ')}</th>)}<th>Actions</th></tr></thead>
      <tbody>{records.map(r=>{
        const actions=section==='orders'&&r.status==='pending'&&r.utr_number&&['upi_manual','usdt'].includes(r.payment_method)?(decision?[decision]:['approve','reject']):section==='reviews'?['approved','rejected']:['gateways','coupons'].includes(section)?['toggle']:[]
        return <tr key={r.id}>{keys.map(k=><td key={k}>{r[k]}</td>)}<td>{actions.length>0&&<form action="/api/manage" method="post" onSubmit={e=>{if(!confirm('Confirm this change? Verify payments independently before approval.'))e.preventDefault()}}>
          {token}<input name="id" type="hidden" value={r.id}/>{actions.map(a=><button className="btn btn-outline" key={a} name="action" value={a}>{a}</button>)}</form>}</td></tr>
      })}</tbody></table></div>}</section>
}
