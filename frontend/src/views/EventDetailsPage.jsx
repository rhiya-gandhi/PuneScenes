import { useEffect, useState } from 'react'
import axios from 'axios'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../controllers/useAuth'
import { useToast } from '../components/useToast'
import { authStorage } from '../models/authStorage'
import ClockBadge from '../components/theme/ClockBadge'
import { puneImage } from '../data/puneImages'
import '../styles/eventActions.css'

const apiRoot=(import.meta.env.VITE_API_BASE_URL||'http://127.0.0.1:8000/api/').replace(/accounts\/?$/,'').replace(/\/$/,'')
const normalize=event=>({...event,date:event.date||event.starts_at,image:event.image||event.poster||'',area:event.area||'Pune',price:Number(event.price||0),isLive:true})
const toLocalInput=value=>{const date=new Date(value);date.setMinutes(date.getMinutes()-date.getTimezoneOffset());return date.toISOString().slice(0,16)}

export default function EventDetailsPage() {
  const {eventId}=useParams()
  const {user}=useAuth(),navigate=useNavigate(),notify=useToast()
  const [event,setEvent]=useState(null),[loading,setLoading]=useState(true),[missing,setMissing]=useState(false)
  const [liked,setLiked]=useState(false),[remindAt,setRemindAt]=useState(''),[saving,setSaving]=useState(false)
  const [now,setNow]=useState(()=>Date.now())
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),60000);return()=>window.clearInterval(timer)},[])
  useEffect(()=>{
    let active=true
    axios.get(`${apiRoot}/events/${eventId}/`).then(({data})=>{if(active)setEvent(normalize(data))}).catch(()=>{if(active)setMissing(true)}).finally(()=>{if(active)setLoading(false)})
    return()=>{active=false}
  },[eventId])
  useEffect(()=>{
    if(!event?.isLive||user?.role!=='viewer')return
    let active=true
    fetch(`${apiRoot}/viewer/events/${eventId}/interaction/`,{headers:{Authorization:`Bearer ${authStorage.getAccess()}`}})
      .then(response=>response.ok?response.json():Promise.reject(new Error('Could not load saved event settings.')))
      .then(data=>{if(active){setLiked(data.liked);if(data.remind_at)setRemindAt(toLocalInput(data.remind_at))}})
      .catch(error=>notify(error.message,'error'))
    return()=>{active=false}
  },[event?.isLive,eventId,user?.role,notify])
  async function saveInteraction(values){
    if(!user){navigate(`/login?next=${encodeURIComponent(`/events/${eventId}`)}`);return}
    if(user.role!=='viewer'){notify('Event saves and reminders are available to Viewer accounts.','info');return}
    setSaving(true)
    try{
      const response=await fetch(`${apiRoot}/viewer/events/${eventId}/interaction/`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${authStorage.getAccess()}`},body:JSON.stringify(values)})
      const data=await response.json();if(!response.ok)throw new Error(data.remind_at?.[0]||data.detail||'Could not update event reminder.')
      setLiked(data.liked);if(data.remind_at)setRemindAt(toLocalInput(data.remind_at));else if('remind_at'in values)setRemindAt('')
      notify(values.remind_at?'Reminder saved. Enable browser push from your dashboard if it is not already enabled.':'Your event preferences are saved.','success')
    }catch(error){notify(error.message,'error')}finally{setSaving(false)}
  }
  if(loading)return <main className="detail-missing"><p>Loading event details…</p></main>
  if(missing||!event)return <main className="detail-missing"><Link to="/">← Back to PuneScene</Link><h1>We couldn’t find that event.</h1><p>It may have been removed or is no longer available.</p><Link className="callout-button" to="/events">Explore events</Link></main>
  const when=new Date(event.date)
  return <div className="discover-page"><header className="discover-nav"><Link className="discover-brand" to="/"><ClockBadge className="brand-clock" label="PuneScene home" /><span>PuneScene</span></Link><Link className="nav-login" to="/events">← Explore events</Link></header><main className="event-detail"><div className="detail-poster" style={event.image?{backgroundImage:`url("${event.image}")`}:undefined}>{!event.image && <span className="detail-poster-fallback">{event.title}</span>}</div><article className="detail-copy"><span className="section-kicker">{event.category}</span><h1>{event.title}</h1><p className="detail-description">{event.description}</p><div className="detail-facts"><div><small>DATE & TIME</small><b>{when.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',timeZone:'Asia/Kolkata'})} · {when.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})}</b></div><div><small>VENUE</small><b>{event.venue}</b><span>{event.area}, Pune</span></div><div><small>PRICE</small><b>{event.price?`₹${event.price}`:'Free'}</b></div></div>{event.registration_url&&<a className="callout-button" href={event.registration_url} target="_blank" rel="noreferrer">Registration details ↗</a>}{event.isLive&&(!user||user.role==='viewer')&&<section className="viewer-event-actions"><button className="callout-button" onClick={()=>saveInteraction({liked:!liked})} disabled={saving}>{liked?'♥ Saved':'♡ Save event'}</button><label>Remind me at<input aria-label="Reminder date and time" type="datetime-local" value={remindAt} min={toLocalInput(now)} max={toLocalInput(new Date(new Date(event.date).getTime()-60000))} onChange={e=>setRemindAt(e.target.value)}/></label><div><button className="quiet-button" disabled={!remindAt||saving} onClick={()=>saveInteraction({liked:true,remind_at:new Date(remindAt).toISOString()})}>Set reminder</button>{remindAt&&<button className="quiet-button" onClick={()=>saveInteraction({remind_at:null})} disabled={saving}>Clear</button>}</div></section>}{!event.registration_url&&<p className="demo-disclaimer">Contact the event host for registration details.</p>}</article></main><footer className="discover-footer"><img className="footer-skyline" src={puneImage("skyline").src} alt={puneImage("skyline").alt} loading="lazy" /><div className="footer-content"><Link className="discover-brand" to="/"><ClockBadge className="brand-clock" label="PuneScene home" /><span>PuneScene</span></Link><span>Find your people. Find your Pune.</span></div></footer></div>
}

