import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { authStorage } from '../../models/authStorage'
import { getApiError } from '../../models/authApi'
import AdminOverview from './admin/AdminOverview'
import EventReviewPage from './admin/EventReviewPage'
import SupportRequestsPage from './admin/SupportRequestsPage'
import '../../styles/adminDashboard.css'

const apiRoot = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/accounts/').replace(/accounts\/$/, '')
const adminApi = axios.create({ timeout: 15000 })
adminApi.interceptors.request.use((config) => {
  const token = authStorage.getAccess()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

function responseItems(data) {
  if (Array.isArray(data)) return data
  return Array.isArray(data?.results) ? data.results : []
}

export default function AdminDashboard({ user }) {
  const [page, setPage] = useState('overview')
  const [selectedEventId, setSelectedEventId] = useState(null)
  const [events, setEvents] = useState([])
  const [requests, setRequests] = useState([])
  const [remarks, setRemarks] = useState({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [reviewingId, setReviewingId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [eventResponse, supportResponse] = await Promise.all([
        adminApi.get(`${apiRoot}admin/events/`, { params: { status: 'pending', page_size: 100 } }),
        adminApi.get(`${apiRoot}admin/support/`, { params: { page_size: 100 } }),
      ])
      setEvents(responseItems(eventResponse.data))
      setRequests(responseItems(supportResponse.data))
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(load, 0)
    return () => window.clearTimeout(timer)
  }, [load])

  async function review(id, status, decision) {
    setError('')
    setMessage('')
    if (decision === 'changes' && !remarks[id]?.trim()) {
      setError('Add review notes before requesting changes.')
      return false
    }
    setReviewingId(id)
    try {
      await adminApi.post(`${apiRoot}admin/events/${id}/review/`, {
        status,
        admin_remark: remarks[id] || '',
      })
      setMessage(decision === 'changes'
        ? 'Changes requested. The host can update and resubmit this event using your review notes.'
        : status === 'approved'
          ? 'Event approved. It can now appear on public discovery.'
          : 'Event rejected. The host will see your review note in their dashboard.')
      await load()
      return true
    } catch (requestError) {
      setError(getApiError(requestError))
      return false
    } finally {
      setReviewingId(null)
    }
  }

  const navigation = [
    { id: 'overview', label: 'Overview' },
    { id: 'events', label: 'Event review', count: events.length },
    { id: 'support', label: 'Host support', count: requests.length },
  ]

  return (
    <div className="admin-workspace">
      <aside className="admin-sidebar" aria-label="Admin dashboard navigation">
        <div className="admin-side-title">PUNESCENES ADMIN</div>
        <nav>
          {navigation.map((item) => (
            <button
              key={item.id}
              className={page === item.id ? 'active' : ''}
              type="button"
              onClick={() => {
                setPage(item.id)
                setSelectedEventId(null)
                setError('')
                setMessage('')
              }}
            >
              <span>{item.label}</span>
              {item.count > 0 && <span className="admin-nav-count">{item.count}</span>}
            </button>
          ))}
        </nav>
        <a className="admin-main-link" href="/">↗ Main website</a>
      </aside>

      <section className="admin-panel">
        <header className="admin-panel-head">
          <div>
            <span className="eyebrow">ADMIN WORKSPACE</span>
            <h2>{navigation.find((item) => item.id === page)?.label}</h2>
          </div>
          <button className="quiet-button" type="button" onClick={load} disabled={loading}>
            {loading ? 'Refreshing…' : '↻ Refresh'}
          </button>
        </header>

        {error && <div className="form-error" role="alert">{error}</div>}
        {message && <div className="form-success" role="status">{message}</div>}

        {page === 'overview' && (
          <AdminOverview
            user={user}
            events={events}
            requests={requests}
            onNavigate={(nextPage) => {
              setPage(nextPage)
              setSelectedEventId(null)
            }}
            onOpenEvent={(eventId) => {
              setSelectedEventId(eventId)
              setPage('events')
            }}
          />
        )}
        {page === 'events' && (
          <EventReviewPage
            events={events}
            remarks={remarks}
            setRemarks={setRemarks}
            onReview={review}
            reviewingId={reviewingId}
            selectedEventId={selectedEventId}
            onSelectEvent={setSelectedEventId}
            onBack={() => setSelectedEventId(null)}
          />
        )}
        {page === 'support' && <SupportRequestsPage requests={requests} />}
      </section>
    </div>
  )
}
