import {useState} from 'react'
const labels={login:['Welcome Back','Login'],register:['Create Account','Register'],forgot_password:['Forgot Password','Send Reset Link']}
function Field({label,name,type='text',required=true,autoComplete}){
  return <div className="form-group"><label>{label}<input className="form-control" {...{type,name,required,autoComplete}}/></label></div>
}
function Contact({site}){
  const [status,setStatus]=useState('')
  const [error,setError]=useState('')
  const busy=status==='sending'
  async function send(event){
    event.preventDefault()
    if(busy)return
    const form=event.currentTarget
    setError('')
    setStatus('sending')
    try{
      const response=await fetch(form.action,{
        method:'POST',headers:{Accept:'application/json'},
        body:new URLSearchParams(new FormData(form)),signal:AbortSignal.timeout(30000)
      })
      const result=await response.json().catch(()=>null)
      if(response.ok&&result?.sent===true){
        form.reset()
        setStatus('sent')
        return
      }
      setError(response.status===403?'Session expired. Refresh the page and try again.':result?.error||'Could not send your message. Please try again.')
    }catch{
      setError('Could not confirm delivery. Check your connection and try again.')
    }
    setStatus('')
  }
  return <section className="contact-panel">
    <header>
      <svg width="52" height="52" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="44" height="44" rx="14" fill="currentColor" fillOpacity=".12" stroke="none"/>
        <path d="M12 15h24v17H12z M12 16l12 9 12-9"/>
      </svg>
      <h1>Contact us</h1>
      <p>Need help with an order or download? Include your order ID and an email or phone number so we can reply.</p>
      {site.wa&&<a href={'https://wa.me/'+site.wa}>WhatsApp Support ↗</a>}
    </header>
    <form action="/api/forms/contact" method="post" onSubmit={send} onChange={()=>{if(!busy){setStatus('');setError('')}}}>
      <input name="csrf_token" type="hidden" value={site.csrf}/>
      <input name="website" type="text" hidden tabIndex={-1} autoComplete="off"/>
      <fieldset disabled={busy}>
        <Field label="Name *" name="name" autoComplete="name"/>
        <Field label="Email" name="email" type="email" required={false} autoComplete="email"/>
        <Field name="phone" type="tel" label="Phone" required={false} autoComplete="tel"/>
        <Field name="subject" label="Subject" required={false}/>
        <label>Message *<textarea rows="5" className="form-control" name="message" placeholder="How can we help?" required/></label>
        <button disabled={busy} className="btn btn-primary">
          {busy?<><span className="contact-spinner" aria-hidden="true"/>Sending…</>:<>Send Message <span aria-hidden="true">→</span></>}
        </button>
      </fieldset>
      <div role="status">{status==='sent'&&<p className="contact-success">✓ Message sent successfully!</p>}</div>
      {error&&<p role="alert">{error}</p>}
    </form>
  </section>
}
export default function Forms({view,site,data}){
  const suffix=data.next?'?next='+encodeURIComponent(data.next):''
  const [role,set]=useState(data.role)
  if(view==='reset_password')return <div className="page-card react-page"><h2>Reset Password</h2>
    {data.token?<form action="/api/forms/reset_password" method="post">
      <input name="csrf_token" type="hidden" value={site.csrf}/><input name="token" type="hidden" value={data.token}/><input name="email" type="hidden" value={data.email}/>
      <p>Choose a new password for {data.email}</p>
      <Field name="password" type="password" label="New password" autoComplete="new-password"/>
      <Field name="confirm_password" type="password" label="Confirm new password" autoComplete="new-password"/>
      <button className="btn btn-primary btn-block">Reset password</button></form>:<><p>This reset link is invalid or has expired.</p><a className="btn btn-primary" href="/forgot_password.php">Request a new link</a></>}
  </div>
  if(view==='contact')return <Contact site={site}/>
  const register=view==='register',login=view==='login'
  return <div className="page-card react-page">
    <h2>{labels[view][0]}</h2>
    <p className="subtitle">{login?'Login to access your orders and downloads':register?'Choose your account type':'Enter your account email to reset your password.'}</p>
    <form action={'/api/forms/'+view} method="post">
      <input name="csrf_token" type="hidden" value={site.csrf}/>
      <input name="next" type="hidden" value={data.next}/>
      {register&&<>
        <input name="role" type="hidden" value={role}/><input name="ref" type="hidden" value={site.ref}/>
        {site.ref&&<p>🎉 You were referred by a friend!</p>}
        <div style={{display:'flex',gap:10,marginBottom:20}}>
          {['buyer','seller'].map(r=><button type="button" key={r} aria-pressed={role===r} onClick={()=>set(r)} className={'btn btn-block '+(role===r?'btn-primary':'btn-outline')}>{r==='seller'?'Seller':'Buyer'}</button>)}
        </div>
      </>}
      {register&&<Field label="Name" name="name" autoComplete="name"/>}
      <Field label="Email" name="email" type="email" autoComplete="email"/>
      {register&&<Field name="phone" label="Phone" autoComplete="tel"/>}
      {(register||login)&&<Field name="password" label="Password" type="password" autoComplete={register?'new-password':'current-password'}/>}
      {login&&<p className="form-hint"><a href="/forgot_password.php">Forgot password?</a></p>}
      <button className="btn btn-primary btn-block" style={{marginTop:16}}>{labels[view][1]}</button>
    </form>
    {site.google&&(login||register)&&<a className="btn btn-block" style={{marginTop:14,display:'flex',alignItems:'center',justifyContent:'center',gap:10,background:'#fff',color:'#1f1f1f',border:'1px solid #747775',fontWeight:500}} href={'/auth/google_callback.php'+suffix}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
      </svg>
      Continue with Google
    </a>}
    <p style={{marginTop:18,textAlign:'center'}}>{login?<a href={'/register.php'+suffix}>Create account</a>:<a href={'/login.php'+suffix}>Back to login</a>}</p>
  </div>
}
