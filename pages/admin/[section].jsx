import {managementData,sections} from '../../server/management.mjs'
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
  const site=await context(req,res,{staff:section,id:Number(query.id)||-1,edit:Number(query.edit)||0,mode:['year','alltime'].includes(query.mode)?query.mode:'month',
    fm:+query.fm>=1&&+query.fm<=12?Math.trunc(query.fm):null,fy:+query.fy>=2000&&+query.fy<=2100?Math.trunc(query.fy):null})
  if(site.admin===(section==='login'))return {redirect:{destination:site.admin?'/admin/dashboard.php':'/admin/login.php',permanent:false}}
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
    {['/assets/css/style.css','/admin/assets/admin.css','/assets/css/panels.css','/admin/assets/workspace.css','/account.css',site.records&&'/admin/assets/management.css',section==='dashboard'&&'/overview.css',section==='demos'&&'/admin/assets/demos.css',section==='products'&&'/products-admin.css'].filter(Boolean).map(href=><link key={href} rel="stylesheet" href={href}/>)}</Head>
  if(section==='login')return <>{head}<form style={{maxWidth:420,margin:'15vh auto'}} className="ac-card" method="post" action="/staff-login.php">
    <h1>{site.setup?'Create Admin':'Admin Login'}</h1>{alerts}<Token site={site} action={site.setup?'create':'login'}/>
    <label>Username<input className="form-control" name="username" required/></label>
    <label>Password<input type="password" className="form-control" name="password" required/></label>
    {site.setup&&<label>Confirm password<input type="password" name="password2" required className="form-control"/></label>}
    <button className="btn btn-primary">{site.setup?'Create admin':'Login'}</button> <a href="/">View Site</a></form></>
  const groups={0:'Overview',1:'Catalog',5:'Commerce',8:'Management'}
  return <div className="admin-layout">{head}<div className="admin-mobile-bar"><button className="admin-hamburger" aria-expanded={open} aria-label="Menu" onClick={()=>set(!open)}>☰</button><a href="/" className="logo">⚡ {site.site}</a></div>
    {open&&<div className="admin-sidebar-overlay open" onClick={()=>set(false)}/>}
    <aside id="adminSidebar" className={'admin-sidebar'+(open?' open ac-open':'')}>
    <button className="btn ac-menu" onClick={()=>set(false)}>Close ×</button><a className="logo" href="/admin/dashboard.php">⚡ {site.site}</a>
    <nav className="sidebar-nav">{['Dashboard','Products','Demos','Marketplace','Categories','Orders','Gateways','Users','Analytics','Settings','View Site','Logout'].map((name,i)=><Fragment key={name}>
    {groups[i]&&<div className="panel-label">{groups[i]}</div>}<a className={name.toLowerCase()===section?'active':''} href={i===10?'/':'/admin/'+name.toLowerCase()+'.php'}>{icons[i]} {name}</a>
    {i===9&&['Coupons','Reviews','Payouts','Messages','Newsletter'].map((entry,j)=><a key={entry} className={section===entry.toLowerCase()?'active':''} href={'/admin/'+entry.toLowerCase()+'.php'}>{icons[[4,2,6,7,8][j]]} {entry}</a>)}</Fragment>)}</nav>
    </aside><main className="admin-main">{alerts}
    {site.records?<Management site={site} section={section}/>:section==='categories'?<Categories site={site}/>:section==='dashboard'?<Overview d={site.metrics}/>:<Editors site={site} section={section}/>}</main></div>
}