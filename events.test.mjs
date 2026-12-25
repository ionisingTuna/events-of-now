import test from 'node:test'
import assert from 'node:assert/strict'
import { dayAt, shiftDay, parseFeed, unique, webUrl, fold } from './events.ts'

const json = (events) => JSON.stringify({events})
const event = {id:'event',title:'Music',city:'Berlin',start:'2026-12-25T23:30:00Z',venue:'A café',source_url:'https://example.com/show',category:'Music',is_free:true}

test('Berlin date boundary, free status, and city scope',()=>{
  assert.equal(dayAt(new Date('2026-12-25T23:30:00Z')),'2026-12-26')
  assert.equal(shiftDay('2026-12-31',1),'2027-01-01')
  const rows=parseFeed('comealone',json([event,{...event,city:'Potsdam'},{...event,source_url:'javascript:alert(1)'}]))
  assert.deepEqual(rows.map(e=>[e.day,e.time,e.price]),[['2026-12-26','00:30','Free']])
  assert.equal(fold('Neukölln / CAFÉ'),'neukolln cafe')
  assert.equal(webUrl('https://me:pw@example.com/'),'')
})

test('date-only stays date-only; unknown prices stay unknown',()=>{
  const [listing]=parseFeed('comealone',json([{...event,start:'2027-03-28',is_free:null}]))
  assert.equal(listing.day,'2027-03-28'); assert.equal(listing.time,'');assert.equal(listing.price,'');assert.equal(listing.free,false)
})

test('German Data Events keeps Berlin in-person listings and provider credit',()=>{
  const input={...event,url:'https://example.com/provider',cost:'Paid',free:false,start:'2027-03-28T13:15:00+02:00'}
  const [listing,...others]=parseFeed('data',json([input,{...input,online:true},{...input,city:'Hamburg'}]))
  assert.equal(others.length,0);assert.equal(listing.time,'13:15');assert.equal(listing.category,'Tech & data');assert.equal(listing.url,input.url)
})

test('ICS respects Berlin wall time, filters outside Berlin and cancelled occurrences',()=>{
  const item=(id, location, status, time='DTSTART;TZID=Europe/Berlin:20270328T140000')=>`BEGIN:VEVENT\r\nUID:${id}\r\n${time}\r\nSUMMARY:Live music\r\nLOCATION:${location}\r\nURL:https://example.com/${id}\r\nSTATUS:${status}\r\nEND:VEVENT\r\n`
  const ics=`BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${item('1','A\\, Berlin','CONFIRMED')}${item('2','Potsdam','CONFIRMED')}${item('3','Berlin','CANCELLED')}${item('4','Berlin','CONFIRMED','DTSTART:20270328T120000Z')}${item('5','Berlin','CONFIRMED','DTSTART;VALUE=DATE:20270328\r\nDTEND;VALUE=DATE:20270330')}END:VCALENDAR\r\n`
  const rows=parseFeed('mobilize',ics)
  assert.deepEqual(rows.map(e=>[e.venue,e.day,e.time,e.endDay]),[['A, Berlin','2027-03-28','14:00','2027-03-28'],['Berlin','2027-03-28','14:00','2027-03-28'],['Berlin','2027-03-28','','2027-03-29']])
})

test('dedupes identical occurrences without dropping later showtimes',()=>{
  const [listing]=parseFeed('comealone',json([event]))
  const rows=unique([listing,{...listing,id:'other',url:'https://www.example.com/show/'},{...listing,id:'later',time:'02:30'}])
  assert.deepEqual(rows.map(e=>e.id),[listing.id,'later'])
  assert.throws(()=>parseFeed('comealone','{}'))
})
