import { createRoot } from 'react-dom/client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { berlin, dayAt, fetchFeed, fold, loadFeeds, maxAge, readStore, shiftDay, sources, unique, webUrl, writeStore } from './events.ts'
import type { Feeds, Listing, Source } from './events.ts'
import './style.css'

const displayDate = new Intl.DateTimeFormat('en-GB',{timeZone:berlin,weekday:'long',day:'numeric',month:'long'})
const stamp = new Intl.DateTimeFormat('en-GB',{timeZone:berlin,hour:'2-digit',minute:'2-digit',day:'numeric',month:'short'})
const ranges = [{id:'all', name:'Upcoming'}, {id:'today',name:'Today'}, {id:'weekend',name:'This weekend'}, {id:'week',name:'Next 7 days'}] as const
type Range = typeof ranges[number]['id']
const star='✳'
const buildVersion='0.1.1'
const sourceMap=Object.fromEntries(sources.map(s=>[s.id,s])) as Record<Source,typeof sources[number]>
const rangeDays = (range:Range, today:string):[string,string] => {
  if(range==='today')return [today,today]
  if(range==='week')return [today,shiftDay(today,6)]
  if(range==='weekend') {const dow=new Date(`${today}T12:00:00Z`).getUTCDay(); const sat=dow===0?shiftDay(today,-1):shiftDay(today,6-dow); return [sat<today?today:sat,shiftDay(sat,1)]}
  return [today,'9999-12-31']
}
function Board(){
  const [feeds,setFeeds]=useState<Feeds>(loadFeeds)
  const [busy,setBusy]=useState(false), [failures,setFailures]=useState<Source[]>([])
  const [now,setNow]=useState(Date.now)
  const today=dayAt(now)
  const [range,setRange]=useState<Range>('all'),[view,setView]=useState<'discover'|'saved'>('discover')
  const [query,setQuery]=useState(''),[category,setCategory]=useState(''),[source,setSource]=useState(''),[free,setFree]=useState(false)
  const [limit,setLimit]=useState(36)
  const [saved,setSaved]=useState<Listing[]>(()=>{
    const value=readStore<unknown>('saved',[])
    return Array.isArray(value)?value.filter(e=>e&&typeof e.id==='string'&&typeof e.day==='string'&&typeof e.title==='string'&&typeof e.url==='string'&&!!webUrl(e.url)&&sourceMap[e.source as Source]):[]
  })
  const ref=useRef(feeds), inFlight=useRef(false)
  const refresh=useCallback(async (force=false)=>{
    if(inFlight.current) return
    const requested=sources.filter(s=>force || Date.now()-(ref.current[s.id]?.at??0)>maxAge)
    if(!requested.length)return
    inFlight.current=true;setBusy(true);setFailures([])
    const results=await Promise.all(requested.map(async s=>({id:s.id, result:await fetchFeed(s).catch(()=>null)})))
    const next={...ref.current};const errors:Source[]=[]
    for(const {id,result} of results){if(result)next[id]=result;else errors.push(id)}
    ref.current=next;setFeeds(next);writeStore('feeds',next);setFailures(errors);inFlight.current=false;setBusy(false);setNow(Date.now())
  },[])
  useEffect(()=>{void refresh();const timer=window.setInterval(()=>{setNow(Date.now());void refresh()},30*60*1000);return()=>clearInterval(timer)},[refresh])
  useEffect(()=>writeStore('saved',saved),[saved])
  useEffect(()=>setLimit(36),[range,view,query,category,source,free])
  const upcoming=useMemo(()=>unique(sources.flatMap(s=>feeds[s.id]?.rows??[])).filter(e=>e.endDay>=today),[feeds,today])
  const savedIds=useMemo(()=>new Set(saved.map(e=>e.id)),[saved])
  const events=(view==='discover'?upcoming:saved).slice().sort((a,b)=>`${a.day} ${a.time}`.localeCompare(`${b.day} ${b.time}`))
  const categories=[...new Set(events.map(e=>e.category))].sort()
  const [start,end]=rangeDays(range,today)
  const matches=events.filter(e=> {
    if(view==='discover' && (e.endDay<start || e.day>end))return false
    if(category&&e.category!==category || source&&e.source!==source || free&&!e.free)return false
    const needle=fold(query);return !needle || needle.split(' ').every(word=>fold([e.title,e.venue,e.address,e.category].join(' ')).includes(word))
  })
  const groups=new Map<string,Listing[]>()
  for(const e of matches.slice(0,limit)) {const key=view==='discover'&&e.day<start?start:e.day;groups.set(key,[...(groups.get(key)??[]),e])}
  const toggle=(e:Listing)=>setSaved(current=>current.some(s=>s.id===e.id)?current.filter(s=>s.id!==e.id):[...current,e])
  const clear=()=>{setQuery('');setCategory('');setSource('');setFree(false);setRange('all')}
  const atLeastOne=sources.some(s=>feeds[s.id])
  return <>
    <header className="mast"><div className="frame flex items-center justify-between gap-4"><a className="wordmark" href="#top" aria-label="Events Of Now home"><span aria-hidden="true">{star}</span> EVENTS OF NOW</a><span className="issue">BERLIN, DE <i></i> V{buildVersion}</span></div></header>
    <main id="top" className="frame">
      <section className="hero" aria-labelledby="page-title">
        <div className="hero-main"><p className="eyebrow"><span className="dot"/> THE BERLIN EVENT BOARD</p><h1 id="page-title">GO<br/> OUT<span>.</span></h1><p className="deck">A running list of things to do in Berlin.<br className="desktop-break"/> Pick a date, find your thing.</p></div>
        <div className="hero-ticket" aria-hidden="true"><span className="ticket-top">BERLIN <b>52.52° N</b></span><span className="poster-star">{star}</span><span className="ticket-bottom">TONIGHT <span>OR SOON.</span></span></div>
      </section>
      <section className="board" aria-labelledby="board-title">
        <div className="board-bar"><div className="views" aria-label="Event views"><button type="button" aria-pressed={view==='discover'} onClick={()=>{setView('discover');clear()}}>Discover</button><button type="button" aria-pressed={view==='saved'} onClick={()=>{setView('saved');clear()}}>Saved <span>{saved.length}</span></button></div><button className="refresh" type="button" disabled={busy} onClick={()=>void refresh(true)}><span aria-hidden="true">↻</span> {busy?'Checking feeds':'Refresh feeds'}</button></div>
        <div className="controls"><div className="flex items-center flex-wrap justify-between gap-x-4 gap-y-2"><h2 id="board-title">{view==='discover'?'What’s on':'Your saved events'}</h2><p className="count" aria-live="polite">{busy&&!atLeastOne?'Collecting events…':`${matches.length} ${matches.length===1?'event':'events'}`} <span>· Berlin time</span></p></div>
        {view==='discover'&&<div className="ranges" aria-label="Date range">{ranges.map(r=><button key={r.id} type="button" aria-pressed={range===r.id} onClick={()=>setRange(r.id)}>{r.name}</button>)}</div>}
        <div className="filters"><label className="search"><span>Search events</span><input type="search" placeholder="Concert, venue, Neukölln…" value={query} onChange={e=>setQuery(e.target.value)}/></label><label><span>Category</span><select aria-label="Category" value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label><span>Source</span><select aria-label="Source" value={source} onChange={e=>setSource(e.target.value)}><option value="">All sources</option>{sources.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label className="free"><input type="checkbox" checked={free} onChange={e=>setFree(e.target.checked)}/> Free only</label></div>
        </div>
        {view==='discover'&&<details className="feed-details"><summary>Feed status <span>· Berlin time</span></summary><dl>{sources.map(s=>{
          const at=feeds[s.id]?.at
          const date=at===undefined?undefined:new Date(at)
          const valid=date!==undefined&&Number.isFinite(date.getTime())
          const cached=at!==undefined&&(now-at>maxAge||failures.includes(s.id))
          return <div key={s.id}><dt><a href={s.info} target="_blank" rel="noreferrer">{s.name} ↗</a></dt><dd>{valid?<>{cached?'Cached · ':''}Last refreshed <time dateTime={date.toISOString()}>{stamp.format(date)}</time></>:busy?'Checking…':'No data yet'}</dd></div>
        })}</dl></details>}
        {failures.length>0&&<p className="notice" role="status">Couldn’t refresh {failures.map(s=>sourceMap[s].name).join(', ')}. {failures.some(s=>feeds[s])?'Showing last saved results where available.':'Those sources are not included right now.'}</p>}
        {matches.length===0&&<div className="empty"><span aria-hidden="true">{star}</span><h3>{busy&&!atLeastOne?'Checking what’s on':view==='saved'&&!saved.length?'Nothing saved yet':!atLeastOne&&failures.length?'No feeds available':'No matches'}</h3><p>{busy&&!atLeastOne?'Checking public calendars in your browser.':view==='saved'&&!saved.length?'Save an event on Discover to keep it here.':!atLeastOne&&failures.length?'Try refreshing again when you’re back online.':'Try another date or clear your filters.'}</p>{!busy&&(query||category||source||free||range!=='all')&&<button className="refresh" type="button" onClick={clear}>Clear filters</button>}</div>}
        {[...groups].map(([day,rows])=><section key={day} className="day"><h3><time dateTime={day}>{day===today?'Today · ':''}{displayDate.format(new Date(`${day}T12:00:00Z`))}</time></h3><ul>{rows.map(e=><li className="event" key={e.id}>
          <span className="time">{e.day<day?'Ongoing':e.time||'Time TBA'}</span>
          <div className="event-body"><div className="tags"><span>{e.category}</span>{e.free&&<span className="free-tag">FREE</span>}</div><h4><a href={e.url} target="_blank" rel="noreferrer">{e.title} <span aria-hidden="true">↗</span></a></h4><p>{[e.venue||e.address,e.free?'':e.price,e.endDay>e.day?`Until ${displayDate.format(new Date(`${e.endDay}T12:00:00Z`))}`:''].filter(Boolean).join(' · ')||'See the listing for details'}</p><small>{sourceMap[e.source].name}{e.attribution?` · ${e.attribution}`:''}</small></div>
          <button className="bookmark" type="button" aria-pressed={savedIds.has(e.id)} aria-label={`${savedIds.has(e.id)?'Unsave':'Save'} ${e.title}`} onClick={()=>toggle(e)}><span aria-hidden="true">{savedIds.has(e.id)?'★':'☆'}</span></button>
        </li>)}</ul></section>)}
        {matches.length>limit&&<button type="button" className="more" onClick={()=>setLimit(n=>n+36)}>Show more events</button>}
      </section>
      <footer className="footer"><div><strong>{star} EVENTS OF NOW</strong><p>Listings can change. Check the original before heading out.</p><p>Feeds load in your browser. Saved events stay on this device.</p></div></footer>
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<Board/>);
