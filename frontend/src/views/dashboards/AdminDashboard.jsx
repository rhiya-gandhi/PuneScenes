import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { authApi, getApiError } from '../../models/authApi'
import AdminOverview from './admin/AdminOverview'
import EventReviewPage from './admin/EventReviewPage'
import SupportRequestsPage from './admin/SupportRequestsPage'
import '../../styles/adminDashboard.css'

const apiRoot = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/accounts/').replace(/accounts\/$/, '')
const adminApi = authApi

function responseItems(data) {
  if (Array.isArray(data)) return data
  return Array.isArray(data?.results) ? data.results : []
}

export default function AdminDashboard({ user }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedEventId = searchParams.get('event')
  const [page, setPage] = useState(() => selectedEventId ? 'events' : 'overview')
  const [events, setEvents] = useState([])
  const [requests, setRequests] = useState([])
  const [remarks, setRemarks] = useState({})
  const [replyDrafts, setReplyDrafts] = useState({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [reviewingId, setReviewingId] = useState(null)
  const [replyingId, setReplyingId] = useState(null)
  const [dismissingId, setDismissingId] = useState(null)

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
        decision,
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

  async function replyToSupport(id, event) {
    event.preventDefault()
    const reply = (replyDrafts[id] || '').trim()
    if (!reply) return
    setError('')
    setMessage('')
    setReplyingId(id)
    try {
      await adminApi.post(`${apiRoot}admin/support/${id}/reply/`, { reply })
      setReplyDrafts((current) => ({ ...current, [id]: '' }))
      setMessage('Reply sent to the host.')
      await load()
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setReplyingId(null)
    }
  }

  async function dismissSupport(id) {
    setError('')
    setMessage('')
    setDismissingId(id)
    try {
      await adminApi.post(`${apiRoot}admin/support/${id}/dismiss/`)
      setMessage('Request closed without a reply.')
      await load()
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setDismissingId(null)
    }
  }

  function navigateToPage(nextPage) {
    setPage(nextPage)
    setSearchParams({})
  }

  const navigation = [
    { id: 'overview', label: 'Overview' },
    { id: 'events', label: 'Event review', count: events.length },
    { id: 'support', label: 'Host support', count: requests.length },
  ]
  const currentPage = selectedEventId ? 'events' : page

  return (
    <div className="admin-workspace">
      <aside className="admin-sidebar" aria-label="Admin dashboard navigation">
        <div className="admin-side-title">PUNESCENES ADMIN</div>
        <nav>
          {navigation.map((item) => (
            <button
              key={item.id}
              className={currentPage === item.id ? 'active' : ''}
              type="button"
              onClick={() => {
                navigateToPage(item.id)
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
            <h2>{navigation.find((item) => item.id === currentPage)?.label}</h2>
          </div>
          <button className="quiet-button" type="button" onClick={load} disabled={loading}>
            {loading ? 'Refreshing…' : '↻ Refresh'}
          </button>
        </header>

        {error && <div className="form-error" role="alert">{error}</div>}
        {message && <div className="form-success" role="status">{message}</div>}

        {currentPage === 'overview' && (
          <AdminOverview
            user={user}
            events={events}
            requests={requests}
            onNavigate={navigateToPage}
            onOpenEvent={(eventId) => {
              setPage('events')
              setSearchParams({ event: String(eventId) })
            }}
          />
        )}
        {currentPage === 'events' && (
          <EventReviewPage
            events={events}
            remarks={remarks}
            setRemarks={setRemarks}
            onReview={review}
            reviewingId={reviewingId}
            loading={loading}
            selectedEventId={selectedEventId}
            onSelectEvent={(eventId) => setSearchParams({ event: String(eventId) })}
            onBack={() => setSearchParams({})}
          />
        )}
        {currentPage === 'support' && (
          <SupportRequestsPage
            requests={requests}
            replyDrafts={replyDrafts}
            setReplyDrafts={setReplyDrafts}
            onReply={replyToSupport}
            replyingId={replyingId}
            onDismiss={dismissSupport}
            dismissingId={dismissingId}
          />
        )}
      </section>
    </div>
  )
}
