import {managementData,sections} from '../../server/management.mjs'
import {validReview} from '../../server/integrations.mjs'
import {rows} from '../../server/db.mjs'
import dynamic from 'next/dynamic'
import Editors from '../../components/Editors'
import Head from 'next/head'
import {Fragment,useState} from 'react'
import {context} from '../../server/context.mjs'
import {icons} from '../../components/Icons'
import Overview from '../../components/Overview'
const Management=dynamic(()=>import('../../components/Management'))
export async function getServerSideProps({req,res,query,params}){
  const section=params.section.replace(/\.php$/,'')
  if(!['login','dashboard','categories','products','demos',...sections].includes(section))return {notFound:true}
  const site=await context(req,res,{staff:section,demoTab:query.view==='demos',manage:query.view==='manage',id:Number(query.id)||-1,edit:Number(query.edit)||0,mode:['year','alltime'].includes(query.mode)?query.mode:'month',
    fm:+query.fm>=1&&+query.fm<=12?Math.trunc(query.fm):null,fy:+query.fy>=2000&&+query.fy<=2100?Math.trunc(query.fy):null})
  const review=['login','orders'].includes(section)&&validReview(query.review)?query.review:''
  const suffix=review?'?review='+review:''
  if(site.admin===(section==='login'))return {redirect:{destination:site.admin?(review?'/coder/orders.php'+suffix:'/coder/dashboard.php'):'/coder/login.php'+suffix,permanent:false}}
  site.review=review
  if(site.admin&&review){
    const [decision,tag]=review.split('-')
    const [order]=await rows("SELECT id FROM orders WHERE SHA2(CONCAT('review/',order_ref),256)=? LIMIT 1",[tag])
    query={...query,id:order?.id||0}
    site.decision=decision
  }
  if(site.admin&&sections.includes(section)){
    site.page=Math.min(100000,Math.max(0,parseInt(query.page,10)||0))
    Object.assign(site,await managementData(section,Number(query.id)||0,site.page,query))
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
    <div className="cat-card-top"><div className="cat-card-icon"><svg className="metric-icon" viewBox="0 0 24 24" fill="none" strokeWidth="1.65" strokeLinejoin="round" aria-hidden="true"><path d="M3 19V5a2 2 0 0 1 2-2h5l3 4h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18"/></svg></div><span className="cat-card-id">#{c.id}</span></div>
    <h4 className="cat-card-name">{c.name}</h4><div className="cat-card-meta"><span className="cat-card-count">{c.product_count}</span> {+c.product_count===1?'product':'products'}</div>
    <div className="cat-card-actions"><button className="btn btn-outline btn-sm" onClick={()=>{set(c);document.querySelector('.admin-main')?.scrollTo(0,0)}}>Edit category</button>
    <form method="post" action="/staff-category.php"><Token site={site} action="delete" id={c.id}/><button className="btn btn-sm btn-danger" aria-label={'Delete '+c.name}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M2 6h20M9 6V3h6v3M5 6l1 15h12l1-15M10 9v9m4-9v9"/></svg></button></form></div></div>)}</div></>
}
export default function Admin({site,section}){
  const [open,set]=useState(false)
  const alerts=site.messages.map((m,i)=><p key={i} className="alert" role="status">{m}</p>)
  const head=<Head><title>{section+' — '+site.site}</title>
    {['/assets/css/style.css','/admin/assets/admin.css','/assets/css/panels.css','/admin/assets/workspace.css','/account.css',section==='login'&&'/admin-login.css',site.records&&'/admin/assets/management.css',['settings','analytics','orders','marketplace'].includes(section)&&'/admin/assets/'+section+'.css',section==='dashboard'&&'/overview.css',section==='demos'&&'/admin/assets/demos.css',section==='products'&&'/products-admin.css'].filter(Boolean).map(href=><link key={href} rel="stylesheet" href={href}/>)}</Head>
  if(section==='login')return <>{head}<AdminLogin site={site} alerts={alerts}/></>
  const navIcons=[...icons.slice(0,8),
    <svg className="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM9 15l6-6M9 9h.2M15 15h.2"/></svg>,
    <svg className="panel-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 8V5H5a2 2 0 0 0 0 4h16v11H5a2 2 0 0 1-2-2V7M21 12h-5a2 2 0 0 0 0 4h5"/></svg>,
    icons[8],icons[9]]
  const groups={1:'Catalog',5:'Commerce',8:'Management'}
  return <div className="admin-layout">{head}<div className="admin-mobile-bar"><a href="/coder/dashboard.php" className="logo">⚡ {site.site}</a><button className="admin-hamburger" aria-expanded={open} aria-label="Menu" onClick={()=>set(!open)}>☰</button></div>
    {open&&<div className="admin-sidebar-overlay open" onClick={()=>set(false)}/>}
    <aside id="adminSidebar" className={'admin-sidebar'+(open?' open ac-open':'')}>
    <button className="btn ac-menu" onClick={()=>set(false)}>Close ×</button><a className="logo" href="/coder/dashboard.php">⚡ {site.site}</a>
    <div className="panel-label">Overview</div><nav className="sidebar-nav">{['Dashboard','Products','Demos','Marketplace','Categories','Orders','Gateways','Users','Coupons','Payouts','Analytics','Settings'].map((name,i)=><Fragment key={name}>
    {groups[i]&&<div className="panel-label">{groups[i]}</div>}<a className={name.toLowerCase()===section?'active':''} href={'/coder/'+name.toLowerCase()+'.php'}>{navIcons[i]}<span>{name}</span></a>
    {name==='Analytics'&&<a href="/coder/analytics.php#page-visits">{icons[10]}<span>Page Visits</span></a>}
    </Fragment>)}</nav>
    <div style={{marginTop:'auto',paddingTop:20,borderTop:'1px solid var(--border)',position:'sticky',bottom:0,background:'var(--bg2)',paddingBottom:8}}>
      <a href="/" target="_blank" rel="noopener" style={{display:'block',padding:'8px 12px',color:'var(--muted)',fontSize:13}}>{icons[10]}<span>View Site</span></a>
      <a href="/coder/logout.php" style={{display:'block',padding:'8px 12px',color:'var(--danger)',fontSize:13}}>{icons[11]}<span>Logout</span></a>
    </div>
    </aside><main className="admin-main">{alerts}
    {site.records?<Management site={site} section={section}/>:section==='categories'?<Categories site={site}/>:section==='dashboard'?<Overview d={site.metrics}/>:<Editors site={site} section={section}/>}</main></div>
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
