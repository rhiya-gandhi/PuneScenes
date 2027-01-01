import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AppHeader from '../components/AppHeader'
import { puneImage } from '../data/puneImages'
import { authApi } from '../models/authApi'
import '../styles/itinerary.css'

const apiRoot=(import.meta.env.VITE_API_BASE_URL||'http://127.0.0.1:8000/api/accounts/').replace(/accounts\/?$/,'').replace(/\/+$/,'')
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
const addDays=(date,n)=>{const d=new Date(`${date}T12:00:00`);d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
const nextWeekend=()=>{const now=new Date();const delta=(6-now.getDay()+7)%7;return addDays(today(),delta)}
const localDate=value=>new Date(value).toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kolkata'})
const localTime=value=>new Date(value).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})
const localShortDate=value=>new Date(value).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'Asia/Kolkata'})
const eventTimeRange=event=>{if(!event.ends_at)return `${localTime(event.starts_at)} – End time unavailable`;const startsOn=new Date(event.starts_at).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'});const endsOn=new Date(event.ends_at).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'});return startsOn===endsOn?`${localTime(event.starts_at)} – ${localTime(event.ends_at)}`:`${localShortDate(event.starts_at)}, ${localTime(event.starts_at)} – ${localShortDate(event.ends_at)}, ${localTime(event.ends_at)}`}
const conflict=(a,b)=>Boolean(a.ends_at&&b.ends_at&&new Date(a.starts_at)<new Date(b.ends_at)&&new Date(b.starts_at)<new Date(a.ends_at))
const availabilityFor=(start,count,current={})=>Object.fromEntries(Array.from({length:count},(_,i)=>{const day=addDays(start,i);return [day,current[day]||{full_day:true,slots:[{start:'10:00',end:'18:00'}]}]}))
function requestErrorMessage(error,fallback){const data=error.response?.data;if(typeof data?.detail==='string')return data.detail;if(data&&typeof data==='object'){const message=Object.values(data).flat().filter(value=>typeof value==='string').join(' ');if(message)return message}if(error.response)return `${fallback} (server returned ${error.response.status}).`;return `${fallback} Check that Django is running and try again.`}

export default function ItineraryPage({showSaved=false}){
 const [searchParams]=useSearchParams()
 const weekendPlan=searchParams.get('plan')==='weekend'
 const initialStart=weekendPlan?nextWeekend():today(),initialDays=weekendPlan?2:1
 const [start,setStart]=useState(initialStart),[days,setDays]=useState(initialDays),[availability,setAvailability]=useState(()=>availabilityFor(initialStart,initialDays)),[categories,setCategories]=useState([]),[selectedCategories,setSelectedCategories]=useState(null),[results,setResults]=useState([]),[selected,setSelected]=useState([]),[saved,setSaved]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[mode,setMode]=useState(showSaved?'saved':'plan')
 const dates=useMemo(()=>Array.from({length:days},(_,i)=>addDays(start,i)),[start,days])
 useEffect(()=>{authApi.get(`${apiRoot}/viewer/itinerary/categories/`).then(r=>setCategories(r.data)).catch(err=>setError(requestErrorMessage(err,'Could not load event categories.')))},[])
 async function loadSaved(){setBusy(true);setError('');try{const {data}=await authApi.get(`${apiRoot}/viewer/itinerary/`);setSaved(data);setMode('saved')}catch(err){setError(requestErrorMessage(err,'Could not load your itinerary.'))}finally{setBusy(false)}}
 useEffect(()=>{if(!showSaved)return undefined;let active=true;authApi.get(`${apiRoot}/viewer/itinerary/`).then(({data})=>{if(active)setSaved(data)}).catch(err=>{if(active)setError(requestErrorMessage(err,'Could not load your itinerary.'))});return()=>{active=false}},[showSaved])
 useEffect(()=>{if(!showSaved)return undefined;const timer=window.setInterval(()=>authApi.get(`${apiRoot}/viewer/itinerary/`).then(({data})=>setSaved(data)).catch(()=>{}),60000);return()=>window.clearInterval(timer)},[showSaved])
 const payload=()=>({start_date:start,days,availability,categories:selectedCategories,event_ids:[]})
 function updateStart(value){setStart(value);setAvailability(old=>availabilityFor(value,days,old))}
 function updateDays(value){setDays(value);setAvailability(old=>availabilityFor(start,value,old))}
 async function generate(e){e.preventDefault();setBusy(true);setError('');try{const {data}=await authApi.post(`${apiRoot}/viewer/itinerary/plan/`,payload());setResults(data);setSelected([]);setMode('plan');if(!data.length)setError('No events match those dates and availability.')}catch(err){setError(requestErrorMessage(err,'Could not generate your plan.'))}finally{setBusy(false)}}
 function toggle(id){setSelected(old=>{if(old.includes(id))return old.filter(x=>x!==id);const event=results.find(x=>x.id===id);if(old.some(x=>conflict(event,results.find(y=>y.id===x))))return old;return [...old,id]})}
 async function save(){setBusy(true);setError('');try{await authApi.post(`${apiRoot}/viewer/itinerary/`,{...payload(),event_ids:selected});await loadSaved()}catch(err){setError(requestErrorMessage(err,'Could not save your itinerary.'))}finally{setBusy(false)}}
 async function remove(){if(!window.confirm('Remove your saved itinerary?'))return;await authApi.delete(`${apiRoot}/viewer/itinerary/`);setSaved(null)}
 function editSaved(){if(!saved)return;setStart(saved.start_date);setDays(Math.max(1,Math.min(7,Math.round((new Date(`${saved.end_date}T12:00:00`)-new Date(`${saved.start_date}T12:00:00`))/86400000)+1)));setAvailability(saved.availability);setSelectedCategories(saved.categories?.length?saved.categories:[]);setResults(saved.events||[]);setSelected((saved.events||[]).map(event=>event.id));setMode('plan')}
 const events=mode==='saved'?(saved?.events||[]):results
 const grouped=events.reduce((all,event)=>{const day=event.plan_date||event.starts_at.slice(0,10);(all[day] ||= []).push(event);return all},{})
 const pastGrouped=(saved?.past_events||[]).reduce((all,event)=>{const day=event.starts_at.slice(0,10);(all[day] ||= []).push(event);return all},{})
 return <div className="discover-page"><AppHeader showCategories={false} showSearch={false}/><main className="itinerary-page"><div className="itinerary-top"><img className="itinerary-banner-image" src={puneImage('river').src} alt={puneImage('river').alt} fetchPriority="high"/><div className="itinerary-banner-copy"><span className="section-kicker">YOUR PUNE, YOUR PACE</span><h1>{mode==='saved'?'My Itinerary':weekendPlan&&start===initialStart?'Plan Your Weekend':'Plan My Day'}</h1><p>{mode==='saved'?'Every good day out, all in one place.':'Pick your time, follow your curiosity, and make Pune yours.'}</p></div><div className="itinerary-tabs"><button className={mode==='plan'?'active':''} onClick={()=>setMode('plan')}>Plan My Day</button><button className={mode==='saved'?'active':''} onClick={loadSaved}>My Itinerary</button></div></div>
 {mode==='plan'&&<><form className="planner-panel" onSubmit={generate}><label>Starting date<input required type="date" min={today()} value={start} onChange={e=>updateStart(e.target.value)}/></label><label>Days<select value={days} onChange={e=>updateDays(Number(e.target.value))}>{[1,2,3,4,5,6,7].map(n=><option key={n} value={n}>{n} {n===1?'day':'days'}</option>)}</select></label><p className="planner-range">{localDate(`${start}T12:00:00`)} — {localDate(`${addDays(start,days-1)}T12:00:00`)}</p><div className="availability-list">{dates.map(day=><section className="availability-day" key={day}><h3>{localDate(`${day}T12:00:00`)}</h3><label className="check-label"><input type="checkbox" checked={availability[day]?.full_day??true} onChange={e=>setAvailability({...availability,[day]:{...availability[day],full_day:e.target.checked}})}/> Available all day</label>{!availability[day]?.full_day&&<div>{(availability[day]?.slots||[]).map((slot,i)=><div className="time-slot" key={i}><input aria-label="Available from" type="time" value={slot.start} onChange={e=>{const slots=[...availability[day].slots];slots[i]={...slot,start:e.target.value};setAvailability({...availability,[day]:{full_day:false,slots}})}}/><span>to</span><input aria-label="Available until" type="time" value={slot.end} onChange={e=>{const slots=[...availability[day].slots];slots[i]={...slot,end:e.target.value};setAvailability({...availability,[day]:{full_day:false,slots}})}}/><button type="button" onClick={()=>setAvailability({...availability,[day]:{full_day:false,slots:availability[day].slots.filter((_,j)=>j!==i)}})}>Remove</button></div>)}<button type="button" className="text-button" onClick={()=>setAvailability({...availability,[day]:{full_day:false,slots:[...(availability[day]?.slots||[]),{start:'10:00',end:'18:00'}]}})}>+ Add time slot</button></div>}</section>)}</div><div className="category-picker"><div><h3>Categories</h3><button type="button" className="text-button" onClick={()=>setSelectedCategories(null)}>Select all</button><button type="button" className="text-button" onClick={()=>setSelectedCategories([])}>Clear all</button></div><div className="category-chips">{categories.map(c=><label key={c}><input type="checkbox" checked={selectedCategories===null||selectedCategories.includes(c)} onChange={e=>setSelectedCategories(old=>{const base=old===null?categories:old;return e.target.checked?[...new Set([...base,c])]:base.filter(x=>x!==c)})}/>{c}</label>)}</div><small>{selectedCategories===null?'All categories are included.':selectedCategories.length?'Only selected categories are included.':'No categories selected; no events will be included.'}</small></div><button className="itinerary-primary" disabled={busy}>{busy?'Finding events…':'Generate My Itinerary'}</button></form>
 {results.length>0&&<section className="plan-results"><h2>Choose the events you want</h2><p>Events that overlap your available times can appear, including events spanning midnight. Events without an end time are checked by start time; their duration cannot be verified.</p><EventGroups grouped={grouped} selected={selected} onToggle={toggle}/><button className="itinerary-primary" disabled={!selected.length||busy} onClick={save}>Save My Itinerary · {selected.length}</button></section>}</>}
 {mode==='saved'&&(saved?.events?.length||saved?.past_events?.length?<section className="plan-results"><div className="saved-heading"><div><h2>Your upcoming schedule</h2><p>{saved.start_date} to {saved.end_date}</p></div><div><button className="text-button" onClick={editSaved}>Edit itinerary</button><button className="text-button" onClick={remove}>Remove itinerary</button></div></div>{saved?.events?.length?<EventGroups grouped={grouped} selected={[]} onToggle={()=>{}} readOnly/>:<p className="saved-events-message">All events in this itinerary are complete.</p>}{saved?.past_events?.length>0&&<><h2 className="past-events-heading">Past events</h2><EventGroups grouped={pastGrouped} selected={[]} onToggle={()=>{}} readOnly/></>}</section>:<section className="itinerary-empty"><img src={puneImage('river').src} alt={puneImage('river').alt} loading="lazy"/><h2>No plans yet?</h2><p>Discover what's happening in Pune and create your own itinerary!</p><button className="itinerary-primary" onClick={()=>setMode('plan')}>Start Planning</button></section>)}
 {error&&<p className="itinerary-error" role="alert">{error}</p>}<Link className="itinerary-back" to="/events">← Explore events</Link></main></div>
}

function EventGroups({grouped, selected, onToggle, readOnly = false}) {
  return Object.entries(grouped).map(([day, events]) => (
    <section className="event-day-group" key={day}>
      <h3>{localDate(`${day}T12:00:00`)}</h3>
      <div className="itinerary-event-list">
        {events.map((event, index) => {
          const isSelected = selected.includes(event.id)
          const clashes = events.filter(other => other.id !== event.id && conflict(event, other))
          const previous = events[index - 1]
          const gap = previous?.ends_at ? new Date(event.starts_at) - new Date(previous.ends_at) : 0
          return (
            <div className="itinerary-event-wrap" key={event.id}>
              {gap > 60000 && <p className="free-time">{localTime(previous.ends_at)} – {localTime(event.starts_at)} · Free time</p>}
              <article className={`itinerary-event${isSelected ? ' chosen' : ''}${clashes.length ? ' has-conflict' : ''}`}>
                <div className="itinerary-poster">{event.poster && <img src={event.poster} alt="" />}</div>
                <div className="itinerary-event-copy">
                  <span className="saved-event-category">{event.category}</span>
                  <h4>{event.title}</h4>
                  <p>{eventTimeRange(event)} · {event.venue}, {event.area}</p>
                  <p>{event.description}</p>
                  {clashes.length > 0 && <small className="conflict-note">Overlaps with {clashes.map(item => item.title).join(', ')} · choose one</small>}
                  <Link to={`/events/${event.id}`}>View details ↗</Link>
                </div>
                {!readOnly && <button className="event-select" aria-pressed={isSelected} onClick={() => onToggle(event.id)}>{isSelected ? '✓ Added' : 'Add to plan'}</button>}
              </article>
            </div>
          )
        })}
      </div>
    </section>
  ))
}
