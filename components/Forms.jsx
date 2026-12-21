import {useState} from 'react'
const labels={login:['Welcome Back','Login'],register:['Create Account','Register'],contact:['Contact us','Send Message'],forgot_password:['Forgot Password','Send Reset Link']}
function Field({label,name,type='text',required=true,autoComplete}){
  return <div className="form-group"><label>{label}<input className="form-control" {...{type,name,required,autoComplete}}/></label></div>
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
  const register=view==='register',contact=view==='contact',login=view==='login'
  return <div className="page-card react-page">
    <h2>{labels[view][0]}</h2>
    <p className="subtitle">{contact?'Questions about your purchase? Send us a message.':login?'Login to access your orders and downloads':register?'Choose your account type':'Enter your account email to reset your password.'}</p>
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
      {(register||contact)&&<Field label="Name" name="name" autoComplete="name"/>}
      <Field label="Email" name="email" type="email" required={!contact} autoComplete="email"/>
      {(register||contact)&&<Field name="phone" label="Phone" required={register} autoComplete="tel"/>}
      {(register||login)&&<Field name="password" label="Password" type="password" autoComplete={register?'new-password':'current-password'}/>}
      {login&&<p className="form-hint"><a href="/forgot_password.php">Forgot password?</a></p>}
      {contact&&<>
        <input name="website" type="text" hidden tabIndex={-1} autoComplete="off"/>
        <Field name="subject" label="Subject" required={false}/>
        <label>Message<textarea rows="4" className="form-control" name="message" required/></label>
      </>}
      <button className="btn btn-primary btn-block" style={{marginTop:16}}>{labels[view][1]}</button>
    </form>
    {site.google&&(login||register)&&<a className="btn btn-outline btn-block" style={{marginTop:14}} href={'/auth/google_callback.php'+suffix}>Continue with Google</a>}
    <p style={{marginTop:18,textAlign:'center'}}>{login?<a href={'/register.php'+suffix}>Create account</a>:contact?<a href={'https://wa.me/'+site.wa}>WhatsApp Support</a>:<a href={'/login.php'+suffix}>Back to login</a>}</p>
  </div>
}