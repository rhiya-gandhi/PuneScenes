import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ProfileDetail from '../../components/ProfileDetail'
import { puneImage } from '../../data/puneImages'
import { authApi, getApiError } from '../../models/authApi'
import '../../styles/viewerDashboard.css'

const apiRoot = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/accounts/')
  .replace(/accounts\/?$/, '')
  .replace(/\/$/, '')

function eventDate(value) {
  return new Date(value).toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function ViewerDashboard({ user }) {
  const [savedEvents, setSavedEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [savingEventId, setSavingEventId] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    authApi.get(`${apiRoot}/viewer/events/saved/`)
      .then(({ data }) => {
        if (active) setSavedEvents(Array.isArray(data) ? data : data.results || [])
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  async function unlikeEvent(eventId) {
    setSavingEventId(eventId)
    setError('')
    try {
      await authApi.post(`${apiRoot}/viewer/events/${eventId}/interaction/`, { liked: false })
      setSavedEvents((current) => current.filter((event) => event.id !== eventId))
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSavingEventId(null)
    }
  }

  return (
    <>
      <h2>Your PuneScene account</h2>
      <p>Manage your profile and revisit events you have saved.</p>
      <div className="detail-grid">
        <ProfileDetail label="Home area" value={user.profile?.home_area} />
        <ProfileDetail label="Interests" value={user.profile?.interests?.join(', ')} />
      </div>

      <section className="saved-events-section" aria-labelledby="saved-events-title">
        <div className="saved-events-heading">
          <div>
            <span className="section-kicker">YOUR PICKS</span>
            <h2 id="saved-events-title">Saved events</h2>
          </div>
          <Link to="/events">Explore events</Link>
        </div>

        {error && <div className="form-error" role="alert">{error}</div>}
        {loading ? (
          <p className="saved-events-message">Loading your saved events…</p>
        ) : savedEvents.length ? (
          <div className="saved-events-list">
            {savedEvents.map((event) => (
              <article className="saved-event-card" key={event.id}>
                <Link
                  className="saved-event-poster"
                  to={`/events/${event.id}`}
                  aria-label={`View details for ${event.title}`}
                  style={event.poster ? { backgroundImage: `url("${event.poster}")` } : undefined}
                >
                  {!event.poster && <span aria-hidden="true">PuneScene</span>}
                </Link>
                <div className="saved-event-info">
                  <span className="saved-event-category">{event.category}</span>
                  <h3><Link to={`/events/${event.id}`}>{event.title}</Link></h3>
                  <p>{eventDate(event.starts_at)}</p>
                  <p>{event.venue} · {event.area}, Pune</p>
                  <Link className="saved-event-details" to={`/events/${event.id}`}>
                    View event details
                  </Link>
                </div>
                <button
                  className="saved-event-unlike"
                  type="button"
                  onClick={() => unlikeEvent(event.id)}
                  disabled={savingEventId === event.id}
                  aria-label={`Unlike ${event.title}`}
                >
                  {savingEventId === event.id ? 'Removing…' : '♥ Unlike'}
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="saved-events-empty"><img src={puneImage('river').src} alt={puneImage('river').alt} loading="lazy" /><p className="saved-events-message">You haven’t saved any events yet. Explore events and tap “Save event” to add them here.</p></div>
        )}
      </section>
    </>
  )
}
