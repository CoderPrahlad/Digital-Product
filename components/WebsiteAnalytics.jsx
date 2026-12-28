import {useEffect,useState} from 'react'

const filters={today:'Today','7d':'7 Days','30d':'30 Days',all:'All Time'}
const labels={visits:'Page Visits',visitors:'Unique Visitors',products:'Product Views',clicks:'Buy Now Clicks',registrations:'Attributed Registrations'}

export default function WebsiteAnalytics(){
  const [range,select]=useState('7d')
  const [refresh,reload]=useState(0)
  const [data,set]=useState(null)
  useEffect(()=>{
    const controller=new AbortController()
    set(null)
    fetch('/api/visits?range='+range,{signal:controller.signal})
      .then(response=>{if(!response.ok)throw Error();return response.json()})
      .then(set).catch(()=>{if(!controller.signal.aborted)set(false)})
    return ()=>controller.abort()
  },[range,refresh])
  return <section id="page-visits" style={{marginBottom:32,scrollMarginTop:80}}>
    <div className="an-topbar" style={{flexWrap:'wrap',gap:12}}>
      <h1>Page Visits</h1>
      <div className="period-tabs" style={{flexWrap:'wrap'}}>
        {Object.entries(filters).map(([key,title])=><button key={key} aria-pressed={range===key} className={'period-tab'+(range===key?' active':'')} onClick={()=>select(key)}>{title}</button>)}
        <button className="period-tab" onClick={()=>reload(n=>n+1)}>Refresh</button>
      </div>
    </div>
    {data?<div className="an-stat-grid">{Object.entries(labels).map(([key,title])=>
      <div className="an-stat" key={key} style={{'--accent-grad':'linear-gradient(90deg,#2563eb,#14b8a6)'}}>
        <div className="an-stat-val">{Number(data[key]||0).toLocaleString('en-IN')}</div>
        <div className="an-stat-label">{title}</div>
      </div>)}</div>:<p role="status">{data===null?'Loading visits...':'Visit report unavailable. Try Refresh.'}</p>}
    <small>Dates use India time. Each consenting browser counts once per period. Registrations count when the same browser visited in the previous 30 days.</small>
  </section>
}
