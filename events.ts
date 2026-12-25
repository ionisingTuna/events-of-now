import ICAL from 'ical.js'

export const berlin = 'Europe/Berlin'
export const sources = [
  {id:'comealone', name:'Come Alone / Meet & Mint', info:'https://comealone.app/open-events-data/', endpoint:'https://comealone.app/feed/v1/city/berlin.json'},
  {id:'mobilize', name:'Mobilize Berlin', info:'https://mobilize.berlin/about/instance', endpoint:'https://mobilize.berlin/feed/instance/ics'},
  {id:'data', name:'German Data Events', info:'https://germandataevents.com/en/data/', endpoint:'https://germandataevents.com/events.json'},
] as const
export type Source = typeof sources[number]['id']
export type Listing = {id:string; source:Source; title:string; day:string; time:string; endDay:string; venue:string; address:string; category:string; price:string; free:boolean; url:string; attribution:string}
export type Feed = {at:number; rows:Listing[]}
export type Feeds = Partial<Record<Source,Feed>>
export const maxAge = 12 * 60 * 60 * 1000
const dayFormat = new Intl.DateTimeFormat('en-CA', {timeZone:berlin, year:'numeric', month:'2-digit', day:'2-digit'})
const clockFormat = new Intl.DateTimeFormat('en-GB', {timeZone:berlin,hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
export const dayAt = (value:Date | number) => dayFormat.format(value)
export const shiftDay = (day:string, n:number) => {const date = new Date(`${day}T12:00:00Z`); date.setUTCDate(date.getUTCDate()+n); return date.toISOString().slice(0,10)}
const text = (value:unknown, length=260) => typeof value === 'string' ? value.replace(/\s+/g,' ').trim().slice(0,length) : ''
const object = (value:unknown): Record<string,unknown> => value && typeof value === 'object' ? value as Record<string,unknown> : {}
const datePattern = /^\d{4}-\d{2}-\d{2}$/
export const webUrl = (value:unknown) => {try { const u = new URL(text(value,2048)); return u.protocol === 'https:' && !u.username && !u.password ? u.href : '' } catch {return ''}}
function dateParts(value:unknown, allDay=false) {
  const raw = text(value); const date = new Date(raw)
  if (!Number.isFinite(date.getTime())) return null
  if (allDay || datePattern.test(raw)) return {day:raw.slice(0,10),time:''}
  if (!/(?:Z|[+-]\d\d:\d\d)$/i.test(raw)) return null
  return {day:dayAt(date),time:clockFormat.format(date)}
}
function jsonFeed(body:string, source:'comealone'|'data') : Listing[] {
  const response = object(JSON.parse(body))
  if (!Array.isArray(response.events)) throw new Error('Unexpected feed format')
  return response.events.flatMap((row:unknown): Listing[] => {
    const e=object(row)
    if (text(e.city).toLowerCase()!=='berlin' || e.online===true) return []
    const start=dateParts(e.start,e.allDay===true)
    const url=webUrl(source==='comealone'? e.source_url : e.url), title=text(e.title)
    if (!title || !url || !start) return []
    const free = source==='data' ? e.free===true : e.is_free===true
    return [{...start, id:`${source}:${text(e.id)||url}:${start.day}`, source,title,url,
      endDay:dateParts(e.end,e.allDay===true)?.day ?? start.day,
      venue:text(e.venue),address:text(e.address),category:source==='data'?'Tech & data':text(e.category)||'Other',
      free,price:free?'Free':text(source==='data'?e.cost:e.price,55),attribution:text(e.attribution)}]
  })
}
function icsFeed(body:string): Listing[] {
  const calendar = new ICAL.Component(ICAL.parse(body))
  if (calendar.name !== 'vcalendar') throw new Error('Unexpected calendar format')
  for (const def of calendar.getAllSubcomponents('vtimezone')) {
    const zone = new ICAL.Timezone({component:def})
    if(zone.tzid) ICAL.TimezoneService.register(zone)
  }
  const localParts = (date:ICAL.Time, tzid?:string) => {
    const day = date.toString().slice(0,10)
    if (date.isDate) return {day,time:''}
    // Berlin Central European wall time, plus equivalent TZIDs used by this feed.
    if (['Europe/Berlin','Europe/Paris','CET',''].includes(tzid||'')) return {day,time:date.toString().slice(11,16)}
    if (date.zone===ICAL.Timezone.localTimezone) return null
    const js=date.toJSDate()
    return {day:dayAt(js),time:clockFormat.format(js)}
  }
  return calendar.getAllSubcomponents('vevent').flatMap((entry):Listing[]=>{
    try {
      if(text(entry.getFirstPropertyValue('status')).toUpperCase()==='CANCELLED') return []
      const event = new ICAL.Event(entry)
      const url=webUrl(entry.getFirstPropertyValue('url')), title=text(event.summary)
      const prop=entry.getFirstProperty('dtstart'), venue=text(event.location)
      // Stay local: the instance also hosts events outside Berlin and online.
      if(!url || !title || !/\bberlin\b/i.test(venue) || !prop || !event.startDate) return []
      const start=localParts(event.startDate,String(prop.getParameter('tzid')|| (event.startDate.zone===ICAL.Timezone.utcTimezone?'UTC':'')))
      if(!start) return []
      let endDay=start.day
      const endProp=entry.getFirstProperty('dtend')
      if(endProp && event.endDate){
        const end=localParts(event.endDate,String(endProp.getParameter('tzid')||(event.endDate.zone===ICAL.Timezone.utcTimezone?'UTC':'')))
        if(end) endDay=event.endDate.isDate ? shiftDay(end.day,-1) : end.day
      }
      return [{...start,endDay,id:`mobilize:${event.uid||url}:${start.day}`,source:'mobilize',title,venue,address:'',category:'Community',price:'',free:false,url,attribution:''}]
    } catch {return []}
  })
}
export const parseFeed=(source:Source, body:string)=> source==='mobilize'?icsFeed(body):jsonFeed(body,source)
export async function fetchFeed(source:typeof sources[number]):Promise<Feed> {
  const res=await fetch(source.endpoint,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)})
  if(!res.ok) throw new Error(`HTTP ${res.status}`)
  return {at:Date.now(),rows:parseFeed(source.id,await res.text())}
}
export const fold=(value:string)=>value.toLowerCase().normalize('NFKD').replace(/\p{Mark}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
function linkKey(link:string){const u=new URL(link); return `${u.hostname.replace(/^www\./,'')}${u.pathname.replace(/\/$/,'')}${u.search}`}
export function unique(rows:Listing[]) {
  const occupied=new Set<string>(), ids=new Set<string>()
  return rows.filter(e=>{
    const keys=[`${e.day}:${e.time}:url:${linkKey(e.url)}`]
    if(e.venue) keys.push(`${e.day}:${e.time}:${fold(e.venue)}:${fold(e.title)}`)
    if(ids.has(e.id)||keys.some(k=>occupied.has(k))) return false
    ids.add(e.id); keys.forEach(k=>occupied.add(k)); return true
  }).sort((a,b)=>`${a.day} ${a.time}`.localeCompare(`${b.day} ${b.time}`)||a.title.localeCompare(b.title))
}
export function readStore<T>(key:string, fallback:T):T { try{return JSON.parse(localStorage.getItem(`events-of-now:${key}`)||'null') ?? fallback}catch{return fallback} }
export function writeStore(key:string,value:unknown) {try{localStorage.setItem(`events-of-now:${key}`,JSON.stringify(value))}catch{/* private browsing can disable storage */}}
export function loadFeeds():Feeds {
  const data=object(readStore('feeds',{})); const result:Feeds={}
  for(const {id} of sources){
    const f=object(data[id]); if(typeof f.at!=='number'||!Array.isArray(f.rows)) continue
    const rows=f.rows.filter((row:unknown)=>{const e=object(row); return e.source===id && !!webUrl(e.url) && ['id','title','day','time','endDay','venue','address','category','price','attribution'].every(k=>typeof e[k]==='string') && typeof e.free==='boolean'}) as Listing[]
    result[id]={at:f.at,rows}
  }
  return result
}
