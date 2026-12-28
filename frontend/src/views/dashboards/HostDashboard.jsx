import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { authApi, getApiError } from '../../models/authApi'
import { useToast } from '../../components/useToast'
import '../../styles/hostDashboard.css'

const apiRoot = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/accounts/').replace(/accounts\/$/, '')
const eventsUrl = `${apiRoot}host/events/`
const supportUrl = `${apiRoot}host/support/`
const adminEmail = import.meta.env.VITE_ADMIN_EMAIL || 'yashdeo@gmail.com'
const categories = ['Music & Concerts','Workshops','College Festivals','Comedy Shows','Food & Flea Markets','Cultural Events','Sports & Fitness','Exhibitions','Meetups','Festivals','Other']
const emptyForm = {title:'',description:'',category:'',starts_at:'',ends_at:'',venue:'',area:'',address:'',price:'0',registration_url:'',poster:null}
const dateTimeLocal = (value) => value ? new Date(value).toLocaleString() : '—'

// Reuse shared auth handling so expired access tokens refresh before host requests retry.
const hostApi = authApi

export default function HostDashboard({ user }) {
  const [searchParams]=useSearchParams()
  const linkedEventId=searchParams.get('event')
  const linkedStatus=searchParams.get('status')
  const notify=useToast()
  const initialPanel=searchParams.get('panel')==='add'?'add':
    searchParams.get('panel')==='help'?'help':
    linkedStatus==='approved'?'approved':
      linkedStatus==='pending'?'submitted':
        linkedStatus==='changes_requested'?'needs-changes':
          linkedStatus==='rejected'?'rejected':
            linkedEventId?'rejected':'overview'
  const [panel,setPanel]=useState(initialPanel), [events,setEvents]=useState([]), [requests,setRequests]=useState([])
  const [form,setForm]=useState(emptyForm), [editing,setEditing]=useState(null), [busy,setBusy]=useState(false), [error,setError]=useState(''), [notice,setNotice]=useState('')
  const [filter,setFilter]=useState('all')
  const previousStatuses=useRef(null)
  const handledEventLink=useRef(null)
  const viewedReplyIds=useRef(new Set())

  const load = useCallback(async()=>{
    setBusy(true); setError('')
    try {
      const [eventResponse,supportResponse]=await Promise.all([hostApi.get(eventsUrl,{params:{page_size:100}}),hostApi.get(supportUrl,{params:{page_size:100}})])
      const nextEvents=Array.isArray(eventResponse.data)?eventResponse.data:eventResponse.data.results||[]
      if(previousStatuses.current){
        nextEvents.filter(event=>previousStatuses.current[event.id]&&previousStatuses.current[event.id]!==event.status).forEach(event=>notify(`“${event.title}” is ${event.status}${event.admin_remark?`: ${event.admin_remark}`:''}`,'info'))
      }
      previousStatuses.current=Object.fromEntries(nextEvents.map(event=>[event.id,event.status]))
      setEvents(nextEvents)
      setRequests(Array.isArray(supportResponse.data)?supportResponse.data:supportResponse.data.results||[])
    } catch (err) { setError(getApiError(err)) } finally { setBusy(false) }
  },[notify])
  useEffect(()=>{const timer=window.setTimeout(load,0);return()=>window.clearTimeout(timer)},[load])
  useEffect(()=>{
    if(panel!=='help')return
    const unseen=requests.filter(request=>request.admin_reply&&!request.reply_viewed_at&&!viewedReplyIds.current.has(request.id))
    unseen.forEach(request=>viewedReplyIds.current.add(request.id))
    unseen.forEach(request=>{
      hostApi.post(`${supportUrl}${request.id}/mark-reply-viewed/`)
        .then(({data})=>setRequests(current=>current.map(item=>item.id===data.id?data:item)))
        .catch(()=>viewedReplyIds.current.delete(request.id))
    })
  },[panel,requests])
  useEffect(()=>{
    if(!linkedEventId){handledEventLink.current=null;return}
    if(handledEventLink.current===linkedEventId||!events.some(event=>String(event.id)===linkedEventId))return
    handledEventLink.current=linkedEventId
    const linkedEvent=events.find(event=>String(event.id)===linkedEventId)
    const destination=new Date(linkedEvent.starts_at).getTime()<=Date.now()
      ?'history'
      :linkedEvent.status==='approved'
        ?'approved'
        :linkedEvent.status==='pending'
          ?'submitted'
          :linkedEvent.status==='changes_requested'
            ?'needs-changes'
            :'rejected'
    setPanel(destination)
    const timer=window.setTimeout(()=>{
      document.getElementById(`host-event-${linkedEventId}`)?.scrollIntoView({behavior:'smooth',block:'center'})
    },0)
    return()=>window.clearTimeout(timer)
  },[events,linkedEventId])
  useEffect(()=>{
    // Poll only while this tab is visible so status notices stay timely without background traffic.
    const timer=window.setInterval(()=>{if(document.visibilityState==='visible')load()},60000)
    return ()=>window.clearInterval(timer)
  },[load])

  const [now,setNow]=useState(()=>Date.now())
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),60000);return()=>window.clearInterval(timer)},[])
  // Derive history from start time, so completion does not depend on a scheduled job.
  const eventGroups=useMemo(()=>({
    submitted:events.filter(e=>e.status==='pending'&&new Date(e.starts_at).getTime()>now),
    approved:events.filter(e=>e.status==='approved'&&new Date(e.starts_at).getTime()>now),
    rejected:events.filter(e=>e.status==='rejected'&&new Date(e.starts_at).getTime()>now),
    changesRequested:events.filter(e=>e.status==='changes_requested'&&new Date(e.starts_at).getTime()>now),
    history:events.filter(e=>new Date(e.starts_at).getTime()<=now),
  }),[events,now])

  // Convert stored UTC timestamps back to browser-local values for datetime-local inputs.
  function startEdit(event){
    setEditing(event.id); setPanel('add')
    const local=(value)=>{if(!value)return '';const date=new Date(value);date.setMinutes(date.getMinutes()-date.getTimezoneOffset());return date.toISOString().slice(0,16)}
    setForm({...emptyForm,...event,starts_at:local(event.starts_at),ends_at:local(event.ends_at),poster:null,price:String(event.price)})
    setNotice(event.status==='changes_requested'?'Update the event based on the Admin notes. Saving will resubmit it for verification.':'Changes to an approved event will be sent for verification again.')
  }
  function resetForm(){setForm(emptyForm);setEditing(null);setNotice('')}
  async function submitEvent(e){
    e.preventDefault();setError('');setNotice('')
    if(form.starts_at && new Date(form.starts_at).getTime()<=Date.now()){setError('Choose a start time in the future.');return}
    if(!form.ends_at){setError('Add an end date and time for this event.');return}
    if(form.starts_at && new Date(form.ends_at).getTime()<=new Date(form.starts_at).getTime()){setError('End date and time must be after the start date and time.');return}
    const body=new FormData()
    Object.entries(form).forEach(([key,value])=>{
      if(value===null||value===undefined||value==='')return
      // datetime-local values are browser-local; convert them to UTC before Django stores them.
      body.append(key,['starts_at','ends_at'].includes(key)?new Date(value).toISOString():value)
    })
    try{
      if(editing) await hostApi.patch(`${eventsUrl}${editing}/`,body,{headers:{'Content-Type':'multipart/form-data'}})
      else await hostApi.post(eventsUrl,body,{headers:{'Content-Type':'multipart/form-data'}})
      resetForm(); await load(); setPanel('submitted'); setNotice(editing?'Event updated and sent to Admin for verification.':'Event submitted to Admin for verification.')
    }catch(err){setError(getApiError(err))}
  }
  async function submitHelp(e){e.preventDefault();setError('');try{await hostApi.post(supportUrl,{subject:e.currentTarget.subject.value,message:e.currentTarget.message.value,event:e.currentTarget.event.value||null});e.currentTarget.reset();await load();setNotice('Request sent to Admin. Check your notifications for a reply.')}catch(err){setError(getApiError(err))}}

  const nav=[['overview','Overview'],['add','Add event'],['submitted','Submitted'],['approved','Approved'],['needs-changes','Needs changes'],['rejected','Rejected'],['history','History'],['help','Help & support']]
  const shown=panel==='submitted'?eventGroups.submitted:panel==='approved'?eventGroups.approved:panel==='needs-changes'?eventGroups.changesRequested:panel==='rejected'?eventGroups.rejected:panel==='history'?eventGroups.history:[]
  const statusLabel={pending:'Pending verification',approved:'Approved',rejected:'Rejected',changes_requested:'Changes requested'}
  function renderEventList(items){return items.length?<div className="host-event-list">{items.map(event=>{const editable=Boolean(event.can_edit);return <article id={`host-event-${event.id}`} className={`host-event-card${String(event.id)===linkedEventId?' host-event-card-linked':''}`} key={event.id}><div className="host-event-poster">{event.poster&&<img src={event.poster} alt=""/>}</div><div className="host-event-info"><span className={`host-status status-${event.status}`}>{statusLabel[event.status]}</span><h3>{event.title}</h3><p>{event.category} · {dateTimeLocal(event.starts_at)}</p><p>{event.venue}, {event.area} · {Number(event.price)===0?'Free':`₹${event.price}`}</p>{event.admin_remark&&<blockquote><b>Admin remark</b><br/>{event.admin_remark}</blockquote>}{event.reviewed_at&&<small>Reviewed {dateTimeLocal(event.reviewed_at)}</small>}</div>{panel!=='history'&&<button className="quiet-button" disabled={!editable} title={!editable?'Editing closes 8 hours before start':''} onClick={()=>startEdit(event)}>{editable?'Edit':'Locked'}</button>}</article>})}</div>:<div className="host-empty"><b>No events here yet</b><p>Events will appear in this panel as their status changes.</p>{panel!=='history'&&<button className="host-primary" onClick={()=>setPanel('add')}>Add an event</button>}</div>}

  return <div className="host-workspace">
    <aside className="host-sidebar"><div className="host-side-title">HOST STUDIO</div>{nav.map(([key,label])=><button key={key} className={panel===key?'active':''} onClick={()=>{setPanel(key);setError('');setNotice('')}}>{label}{key==='submitted'&&eventGroups.submitted.length>0&&<span>{eventGroups.submitted.length}</span>}{key==='needs-changes'&&eventGroups.changesRequested.length>0&&<span>{eventGroups.changesRequested.length}</span>}</button>)}<Link to="/" className="host-main-link">↗ Main website</Link></aside>
    <section className="host-panel">
      <header className="host-panel-head"><div><span className="eyebrow">HOST WORKSPACE</span><h2>{nav.find(([key])=>key===panel)?.[1]||'Overview'}</h2></div>{panel!=='help'&&<button className="quiet-button" onClick={load} disabled={busy}>{busy?'Refreshing…':'↻ Refresh'}</button>}</header>
      {error&&<div className="form-error" role="alert">{error}</div>}{notice&&<div className="form-success" role="status">{notice}</div>}
      {panel==='overview'&&<><div className="host-stat-grid">{[['Pending',eventGroups.submitted.length,'submitted'],['Approved',eventGroups.approved.length,'approved'],['Needs changes',eventGroups.changesRequested.length,'needs-changes'],['Rejected',eventGroups.rejected.length,'rejected'],['History',eventGroups.history.length,'history']].map(([label,value,target])=><button key={label} className="host-stat" onClick={()=>setPanel(target)}><small>{label.toUpperCase()}</small><b>{value}</b></button>)}</div><div className="host-welcome"><div><h3>Welcome, {user.profile?.organization_name||user.first_name||'Host'}</h3><p>Create an event and send it to Admin for verification. Approved upcoming events can then appear in public discovery.</p></div><button className="host-primary" onClick={()=>{resetForm();setPanel('add')}}>＋ Add an event</button></div><div className="host-subhead"><h3>Recently submitted</h3><button className="host-text-button" onClick={()=>setPanel('submitted')}>View all ↗</button></div>{renderEventList([...events].sort((a,b)=>new Date(b.submitted_at)-new Date(a.submitted_at)).slice(0,3))}</>}
      {panel==='add'&&<form className="host-form host-event-form" onSubmit={submitEvent}><p className="host-form-intro">{editing?'Update your event details. Saving sends it back to verification.':'Share the details of your event. New submissions are reviewed by Admin before they appear publicly.'}</p><label>Event title<input required maxLength="180" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label><label>Description<textarea required maxLength="5000" rows="4" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><div className="host-form-row"><label>Category<select required value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option value="">Choose category</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Price (₹, use 0 for free)<input required type="number" min="0" step="0.01" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label></div><div className="host-form-row"><label>Starts at<input required type="datetime-local" value={form.starts_at} onChange={e=>setForm({...form,starts_at:e.target.value})}/></label><label>Ends at<input required type="datetime-local" value={form.ends_at} onChange={e=>setForm({...form,ends_at:e.target.value})}/></label></div><div className="host-form-row"><label>Venue<input required maxLength="180" value={form.venue} onChange={e=>setForm({...form,venue:e.target.value})}/></label><label>Area / locality<input required maxLength="120" value={form.area} onChange={e=>setForm({...form,area:e.target.value})}/></label></div><label>Address<input maxLength="300" value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label><label>Registration URL (optional)<input type="url" value={form.registration_url} onChange={e=>setForm({...form,registration_url:e.target.value})}/></label><label>Poster (JPG, PNG or WebP; max 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setForm({...form,poster:e.target.files?.[0]||null})}/></label><div className="host-form-actions"><button type="submit" className="host-primary">{editing?'Save and resubmit':'Submit for verification'}</button>{editing&&<button type="button" className="quiet-button" onClick={()=>{resetForm();setPanel('submitted')}}>Cancel</button>}</div></form>}
      {['submitted','approved','needs-changes','rejected','history'].includes(panel)&&<><div className="host-filter-row"><p>{panel==='history'?'Events that have started are retained here for your records.':panel==='needs-changes'?'Review the Admin notes, edit the event, and resubmit it for verification.':'Status and Admin remarks update automatically while this dashboard is open.'}</p>{panel==='history'&&<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All history</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="changes_requested">Changes requested</option></select>}</div>{renderEventList(panel==='history'&&filter!=='all'?shown.filter(e=>e.status===filter):shown)}</>}
      {panel==='help'&&<div className="host-help-page"><div className="host-help-intro"><h3>We’re here to help.</h3><p>Tell us what happened and our support team will get back to you. For event questions, include the related event so Admin can help faster.</p><div className="host-admin-contact"><span>OTHER WAYS TO REACH US</span>{adminEmail?<a href={`mailto:${adminEmail}`}>✉ <b>{adminEmail}</b></a>:<p>Contact email has not been configured.</p>}</div></div><form className="host-form host-help-form" onSubmit={submitHelp}><h3>Send us a message</h3><p>Share a few details and your request will be sent to Admin for review.</p><label>Subject<input name="subject" required maxLength="160" placeholder="What do you need help with?"/></label><label>Related event (optional)<select name="event"><option value="">No related event</option>{events.map(e=><option value={e.id} key={e.id}>{e.title}</option>)}</select></label><label>How can we help?<textarea name="message" required rows="5" maxLength="5000" placeholder="Share a few details about your issue..."/></label><button className="host-primary">Send support request</button></form>{requests.some(r=>r.admin_reply&&(!r.reply_viewed_at||Date.now()-new Date(r.reply_viewed_at).getTime()<7*24*60*60*1000))&&<div className="host-support-list"><h3>Admin replies</h3>{requests.filter(r=>r.admin_reply&&(!r.reply_viewed_at||Date.now()-new Date(r.reply_viewed_at).getTime()<7*24*60*60*1000)).map(r=><article key={r.id}><b>{r.subject}</b><p>{r.message}</p><small>Sent {dateTimeLocal(r.created_at)}</small><div className="host-admin-reply"><b>Admin reply</b><p>{r.admin_reply}</p><small>{r.replied_at?dateTimeLocal(r.replied_at):''}</small></div></article>)}</div>}</div>}
    </section>
  </div>
}
