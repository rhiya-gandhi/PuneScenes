import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { authStorage } from '../../models/authStorage'
import { getApiError } from '../../models/authApi'
import '../../styles/adminDashboard.css'

const apiRoot=(import.meta.env.VITE_API_BASE_URL||'http://127.0.0.1:8000/api/accounts/').replace(/accounts\/$/,'')
const adminApi=axios.create({timeout:15000})
adminApi.interceptors.request.use(config=>{const token=authStorage.getAccess();if(token)config.headers.Authorization=`Bearer ${token}`;return config})
const displayDate=value=>new Date(value).toLocaleString()

export default function AdminDashboard() {
  const [events,setEvents]=useState([]),[requests,setRequests]=useState([]),[remarks,setRemarks]=useState({}),[error,setError]=useState(''),[message,setMessage]=useState(''),[loading,setLoading]=useState(false)
  const load=useCallback(async()=>{setLoading(true);setError('');try{const [eventRes,helpRes]=await Promise.all([adminApi.get(`${apiRoot}admin/events/`,{params:{status:'pending',page_size:100}}),adminApi.get(`${apiRoot}admin/support/`,{params:{page_size:100}})]);setEvents(eventRes.data.results||eventRes.data||[]);setRequests(helpRes.data.results||helpRes.data||[])}catch(e){setError(getApiError(e))}finally{setLoading(false)}},[])
  useEffect(()=>{const timer=window.setTimeout(load,0);return()=>window.clearTimeout(timer)},[load])
  async function review(id,status){setError('');setMessage('');try{await adminApi.post(`${apiRoot}admin/events/${id}/review/`,{status,admin_remark:remarks[id]||''});setMessage(`Event ${status}. The Host will see the status and remark in their dashboard.`);await load()}catch(e){setError(getApiError(e))}}
  return <section className="admin-review-panel"><div className="admin-review-head"><div><h2>Event verification</h2><p>Review host submissions before they appear on public discovery.</p></div><button className="quiet-button" onClick={load} disabled={loading}>{loading?'Loading…':'↻ Refresh'}</button></div>
    {error&&<p className="form-error" role="alert">{error}</p>}{message&&<p className="form-success" role="status">{message}</p>}
    <h3>Pending events <span>{events.length}</span></h3>{events.length?events.map(event=><article className="admin-review-card" key={event.id}><div><span className="eyebrow">{event.category} · {displayDate(event.starts_at)}</span><h4>{event.title}</h4><p>{event.description}</p><small>{event.venue}, {event.area} · Hosted by {event.host_name}</small></div><label>Review remark<textarea rows="2" value={remarks[event.id]||''} onChange={e=>setRemarks({...remarks,[event.id]:e.target.value})} placeholder="Add guidance or a reason for rejection"/></label><div className="admin-review-actions"><button onClick={()=>review(event.id,'approved')}>Approve</button><button onClick={()=>review(event.id,'rejected')}>Reject</button></div></article>):<p className="admin-empty">No events are waiting for verification.</p>}
    <h3 className="admin-help-title">Host support requests <span>{requests.length}</span></h3>{requests.length?requests.map(req=><article className="admin-support-card" key={req.id}><b>{req.subject}</b><span>{req.status.replace('_',' ')}</span><p>{req.message}</p><small>{displayDate(req.created_at)}{req.event?` · ${req.event}`:''}</small></article>):<p className="admin-empty">No support requests have been submitted.</p>}
    <div className="dashboard-note">Accounts and profiles remain manageable in <a className="text-link" href="http://127.0.0.1:8000/admin/" target="_blank" rel="noreferrer">Django Admin ↗</a>.</div>
  </section>
}
