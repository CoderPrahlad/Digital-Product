import Management from '../../components/Management'
import Editors from '../../components/Editors'
import Head from 'next/head'
import {Fragment,useState} from 'react'
import {context} from '../../server/context.mjs'
import {reviewTag} from '../../server/telegram.mjs'
import {icons} from '../../components/Icons'
import Overview from '../../components/Overview'
export async function getServerSideProps({req,res,query,params}){
  const section=params.section.replace(/\.php$/,'')
  if(!['login','dashboard','categories','products','demos','messages','orders','reviews','settings','analytics','users','newsletter','marketplace','payouts','gateways','coupons'].includes(section))return {notFound:true}
  const site=await context(req,res,{staff:section,manage:query.view==='manage',id:Number(query.id)||-1,edit:Number(query.edit)||0,mode:['year','alltime'].includes(query.mode)?query.mode:'month',
    fm:+query.fm>=1&&+query.fm<=12?Math.trunc(query.fm):null,fy:+query.fy>=2000&&+query.fy<=2100?Math.trunc(query.fy):null})
  const review=['login','orders'].includes(section)&&typeof query.review==='string'&&/^(approve|reject)-[a-f0-9]{32}$/.test(query.review)?query.review:''
  if(site.admin===(section==='login'))return {redirect:{destination:site.admin?(review?'/admin/orders.php?review='+review:'/admin/dashboard.php'):'/admin/login.php'+(review?'?review='+review:''),permanent:false}}
  site.review=review
  if(review&&section==='orders'){
    const tag=review.split('-')[1]
    site.management.records=site.management.records.filter(r=>reviewTag(r.order_ref)===tag)
  }
  return {props:{site,section}}
}
function Token({site,action,id}){
  return <><input type="hidden" name="csrf_token" value={site.csrf}/><input type="hidden" name="action" value={action}/>{id&&<input type="hidden" name="id" value={id}/>}</>
}
function Categories({site}){
  const [edit,set]=useState(null)
  return <><div className="admin-topbar"><h1>Categories <span className="cat-count-pill">{site.categories.length} total</span></h1><button className="btn btn-primary" onClick={()=>set({})}>+ Add Category</button></div>
  {edit&&<form key={edit.id||'new'} className="ac-line" method="post" action="/staff-category.php"><Token site={site} action={edit.id?'edit':'add'} id={edit.id}/>
    <input className="form-control" aria-label="Category name" placeholder="Category name" defaultValue={edit.name} name="name" autoFocus required/><button className="btn btn-primary">Save</button><button type="button" className="btn btn-outline" onClick={()=>set(null)}>Cancel</button></form>}
  <div className="cat-grid">{site.categories.map((c,i)=><div key={c.id} className="cat-card" style={{'--accent':['#a78bfa','#60a5fa','#34d399','#fbbf24','#f472b6','#38bdf8'][i%6]}}>
    <div className="cat-card-top"><div className="cat-card-icon">{icons[4]}</div><span className="cat-card-id">#{c.id}</span></div>
    <h4 className="cat-card-name">{c.name}</h4><div className="cat-card-meta"><span className="cat-card-count">{c.product_count}</span> {+c.product_count===1?'product':'products'}</div>
    <div className="cat-card-actions"><button className="btn btn-outline btn-sm" onClick={()=>{set(c);document.querySelector('.admin-main')?.scrollTo(0,0)}}>Edit category</button>
    <form method="post" action="/staff-category.php" onSubmit={e=>{if(!confirm('Delete '+c.name+'? Products will become uncategorized.'))e.preventDefault()}}><Token site={site} action="delete" id={c.id}/><button className="btn btn-sm btn-danger">Delete</button></form></div></div>)}</div></>
}
export default function Admin({site,section}){
  const [open,set]=useState(false)
  const alerts=site.messages.map((m,i)=><p key={i} className="alert" role="status">{m}</p>)
  const head=<Head><title>{section+' — '+site.site}</title>
    {['/assets/css/style.css','/admin/assets/admin.css','/assets/css/panels.css','/admin/assets/workspace.css','/account.css',section==='login'&&'/admin-login.css',section==='dashboard'&&'/overview.css',section==='demos'&&'/admin/assets/demos.css',section==='products'&&'/products-admin.css'].filter(Boolean).map(href=><link key={href} rel="stylesheet" href={href}/>)}</Head>
  if(section==='login')return <>{head}<AdminLogin site={site} alerts={alerts}/></>
  const groups={0:'Overview',1:'Catalog',5:'Commerce',8:'Management'}
  return <div className="admin-layout">{head}<div className="admin-mobile-bar"><button className="admin-hamburger" aria-expanded={open} aria-label="Menu" onClick={()=>set(!open)}>☰</button><a href="/" className="logo">⚡ {site.site}</a></div>
    {open&&<div className="admin-sidebar-overlay open" onClick={()=>set(false)}/>}
    <aside id="adminSidebar" className={'admin-sidebar'+(open?' open ac-open':'')}>
    <button className="btn ac-menu" onClick={()=>set(false)}>Close ×</button><a className="logo" href="/admin/dashboard.php">⚡ {site.site}</a>
    <nav className="sidebar-nav">{['Dashboard','Products','Demos','Marketplace','Categories','Orders','Gateways','Users','Analytics','Settings','View Site','Logout','Messages','Reviews','Newsletter','Payouts','Coupons'].map((name,i)=><Fragment key={name}>
    {groups[i]&&<div className="panel-label">{groups[i]}</div>}<a className={name.toLowerCase()===section?'active':''} href={i===10?'/':'/admin/'+name.toLowerCase()+'.php'}>{icons[i]} {name}</a></Fragment>)}</nav>
    </aside><main className="admin-main">{alerts}
    {site.management?<Management section={section} site={site}/>:section==='categories'?<Categories site={site}/>:section==='dashboard'?<Overview d={site.metrics}/>:<Editors site={site} section={section}/>}</main></div>
}
function AdminLogin({site,alerts}){
  const [visible,toggle]=useState(false)
  return <main className="staff-entry">
    <div className="se-wrap">
      <div className="se-brand"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M14 1 3 14h7l-1 9 12-14h-8z"/></svg></span>{site.site}</div>
      <form method="post" action="/staff-login.php">
        <input type="hidden" name="review" value={site.review}/>
        <Token site={site} action={site.setup?'create':'login'}/>
        <h1>{site.setup?'Create admin account':'Admin login'}</h1>
        <p>{site.setup?'Set up your first administrator account.':'Sign in to manage your store.'}</p>
        {alerts}
        <label htmlFor="username">Username</label>
        <div className="se-input">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/></svg>
          <input id="username" name="username" autoComplete="username" autoCapitalize="none" placeholder="Enter your username" required/>
        </div>
        <label htmlFor="password">Password</label>
        <div className="se-input">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/></svg>
          <input id="password" name="password" type={visible?'text':'password'} autoComplete={site.setup?'new-password':'current-password'} placeholder="Enter your password" required/>
          <button type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>toggle(!visible)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12 -4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>{visible&&<path d="M3 3l18 18"/>}</svg>
          </button>
        </div>
        {site.setup&&<><label htmlFor="password2">Confirm password</label><div className="se-input"><input id="password2" name="password2" type="password" autoComplete="new-password" required/></div></>}
        <button className="se-submit" type="submit">{site.setup?'Create account':'Sign in'}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>
      </form>
      <a href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>Back to store</a>
    </div>
  </main>
}
