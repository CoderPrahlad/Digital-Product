import {useEffect,useState} from 'react'

const tabs={general:'General',site:'Site Info',smtp:'Email/SMTP',telegram:'Telegram',google:'Google OAuth',referral:'Referral',newsletter:'Newsletter',gateways:'Gateways'}
const labels={
  download_expiry_hours:'Download Link Expiry (hours)',max_downloads:'Max Downloads Per Order',maintenance_mode:'Maintenance Mode',payment_mode:'Payment Mode',
  site_name:'Site Name',site_url:'Site URL',site_tagline:'Tagline',logo_url:'Logo URL',ga4_id:'Google Analytics ID',
  whatsapp_number:'WhatsApp Number',tg_channel_url:'Telegram Channel URL',yt_channel_url:'YouTube Channel URL',owner_tg_username:'Owner username',owner_tg_url:'Owner Telegram URL',
  smtp_host:'SMTP Host',smtp_user:'SMTP Email / Username',smtp_pass:'SMTP App Password',smtp_port:'SMTP Port',mail_from:'From Email',mail_from_name:'From Name',test_to:'Send Test To',
  tg_bot_token:'Bot Token',tg_chat_id:'Chat ID',google_client_id:'Google Client ID',google_client_secret:'Google Client Secret',
  referral_commission_pct:'Commission % per sale',vendor_buyer_fee_percent:'Buyer fee (%)',vendor_commission_percent:'Seller commission (%)'
}
const options={maintenance_mode:{0:'Off',1:'On'},payment_mode:{both:'Both — Auto Gateway + Manual UPI',automatic:'Automatic Only',manual:'Manual Only (UPI / QR)'}}
const defaults={maintenance_mode:'0',payment_mode:'both',download_expiry_hours:72,max_downloads:3,smtp_port:587,referral_commission_pct:5,vendor_buyer_fee_percent:10,vendor_commission_percent:20}
function Field({name,values}){
  const secret=['smtp_pass','google_client_secret','tg_bot_token'].includes(name)
  const percent=name.endsWith('_pct')||name.endsWith('_percent')
  const type=secret?'password':['mail_from','test_to'].includes(name)?'email':typeof defaults[name]==='number'?'number':'text'
  const value=values[name]||defaults[name]||''
  const hint={download_expiry_hours:'How long download links stay valid after delivery.',payment_mode:'Automatic hides the UPI form. Manual hides the gateway button.',site_url:'The production login domain is configured separately on Vercel.'}[name]
  return <div className="form-group"><label htmlFor={name}>{labels[name]}</label>
    {options[name]?<select className="form-control" name={name} id={name} defaultValue={value}>{Object.entries(options[name]).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>:
      <input className="form-control" id={name} name={name} defaultValue={secret?'':value} type={type} autoComplete={secret?'new-password':'off'} placeholder={secret?'Leave blank to keep the current value':''} required={name==='test_to'} min={percent?0:1} max={percent?100:undefined} step={percent?'0.01':undefined}/>}
    {hint&&<p className="form-hint">{hint}</p>}
  </div>
}
export default function Settings({site,token}){
  const [tab,set]=useState('general')
  useEffect(()=>{
    function sync(){const key=location.hash.slice(1);set(Object.hasOwn(tabs,key)?key:'general')}
    sync()
    window.addEventListener('hashchange',sync)
    return ()=>window.removeEventListener('hashchange',sync)
  },[])
  const values={...site.records[0],site_url:site.records[0].site_url||site.siteOrigin}
  function panel(title,names,button,action='save'){
    return <section className="section-card"><h3>{title}</h3>
      <form method="post" action="/admin/manage.php">{token}
        <input type="hidden" name="tab" value={tab}/><input type="hidden" name="action" value={action}/>
        {names.split(' ').map(name=><Field key={name} name={name} values={values}/>)}
        <button className="btn btn-primary">{button}</button>
      </form>
    </section>
  }
  return <>
    <div className="admin-topbar"><h1>Settings</h1></div>
    <nav className="stabs-wrap" aria-label="Settings sections">{Object.entries(tabs).map(([id,label])=><a key={id} href={'#'+id} className={'stab-btn'+(tab===id?' active':'')} aria-current={tab===id?'page':undefined}>{label}</a>)}</nav>
    <div className="s2col" key={tab}>
      {tab==='general'&&<>
        {panel('⬇️ Download Settings','download_expiry_hours max_downloads','Save Download Settings')}
        {panel('🔧 Site Mode','maintenance_mode payment_mode','Save Mode Settings')}
      </>}
      {tab==='site'&&<>
        {panel('🌐 Site Details','site_name site_url site_tagline logo_url ga4_id','Save Site Details')}
        {panel('📱 Social / Contact','whatsapp_number tg_channel_url yt_channel_url owner_tg_username owner_tg_url','Save Social Links')}
      </>}
      {tab==='smtp'&&<>
        {panel('📧 SMTP Configuration','smtp_host smtp_user smtp_pass smtp_port mail_from mail_from_name','Save SMTP Settings')}
        {panel('📤 Send Test Email','test_to','Send Test Email','test_email')}
      </>}
      {tab==='telegram'&&<>
        {panel('✈️ Telegram Bot','tg_bot_token tg_chat_id','Save Telegram Settings')}
        <section className="section-card"><h3>&#8505; How to Set Up</h3><p>Create your bot with BotFather, start a chat with it and save the bot token and destination chat ID here.</p></section>
      </>}
      {tab==='google'&&<>
        {panel('🔐 Google OAuth','google_client_id google_client_secret','Save Google Settings')}
        <section className="section-card"><h3>&#8505; Setup Guide</h3><p>Add this authorized redirect URI to your Google OAuth web client.</p><code>{site.siteOrigin}/auth/google_callback.php</code></section>
      </>}
      {tab==='referral'&&<>
        {panel('🤝 Referral / Affiliate Program','referral_commission_pct','Save Referral Settings')}
        <section className="section-card"><h3>&#8505; How It Works</h3><div className="s-info-box">Customers share their referral link from the dashboard. The commission percentage determines their store credit on qualifying purchases.</div></section>
        {panel('Marketplace Fees','vendor_buyer_fee_percent vendor_commission_percent','Save Fees')}
      </>}
      {tab==='newsletter'&&<>
        <section className="section-card"><h3>📬 Newsletter Subscribers</h3><p>{site.subscribers.active} active · {site.subscribers.total} total</p><a className="btn btn-primary" href="/admin/newsletter.php">Manage Subscribers</a></section>
        <section className="section-card"><h3>&#8505; Auto-Email Triggers</h3><p>Configure SMTP for password reset links and order delivery emails.</p></section>
      </>}
      {tab==='gateways'&&<>
        <section className="section-card"><h3>💳 Payment Gateways</h3><a className="btn btn-primary" href="/admin/gateways.php">Manage Gateways</a></section>
        <section className="section-card"><h3>&#128179; Supported Gateways</h3><p>Razorpay, WatchPays, manual UPI and USDT.</p></section>
      </>}
    </div>
    <nav className="manage-between" aria-label="Other tools">{['Coupons','Reviews','Payouts','Messages','Newsletter'].map(name=><a key={name} className="btn btn-outline btn-sm" href={'/admin/'+name.toLowerCase()+'.php'}>{name}</a>)}</nav>
  </>
}
