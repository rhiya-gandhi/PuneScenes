function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—'
}

export default function AdminOverview({ user, events, requests, onNavigate }) {
  const openRequests = requests.filter((request) => request.status !== 'resolved').length
  const firstName = user.first_name || 'Admin'
  const stats = [
    { label: 'PENDING EVENTS', value: events.length, note: 'Awaiting review', page: 'events' },
    { label: 'SUPPORT REQUESTS', value: requests.length, note: 'From event hosts', page: 'support' },
    { label: 'OPEN SUPPORT', value: openRequests, note: 'Need a response', page: 'support' },
    { label: 'RESOLVED', value: requests.length - openRequests, note: 'Closed requests', page: 'support' },
  ]

  return (
    <div className="admin-overview">
      <section className="admin-welcome">
        <div>
          <h3>Good day, {firstName} 👋</h3>
          <p>Here’s what needs your attention across Pune Scenes.</p>
        </div>
        <button className="admin-primary" type="button" onClick={() => onNavigate('events')}>
          Review pending events
        </button>
      </section>

      <div className="admin-stat-grid">
        {stats.map((stat) => (
          <button
            className="admin-stat"
            key={stat.label}
            type="button"
            onClick={() => onNavigate(stat.page)}
          >
            <small>{stat.label}</small>
            <b>{stat.value.toString().padStart(2, '0')}</b>
            <span>{stat.note}</span>
          </button>
        ))}
      </div>

      <div className="admin-subhead">
        <h3>Pending event submissions</h3>
        <button className="admin-text-button" type="button" onClick={() => onNavigate('events')}>
          View all ↗
        </button>
      </div>
      {events.length ? (
        <div className="admin-event-list">
          {events.slice(0, 4).map((event) => (
            <article className="admin-event-row" key={event.id}>
              <span className="admin-event-icon" aria-hidden="true">EVENT</span>
              <div className="admin-event-info">
                <h4>{event.title}</h4>
                <p>{formatDate(event.starts_at)} · {event.venue}, {event.area}</p>
              </div>
              <span className="admin-status status-pending">Pending</span>
              <button
                className="admin-row-action"
                type="button"
                onClick={() => onNavigate('events')}
              >
                Review →
              </button>
            </article>
          ))}
        </div>
      ) : (
        <p className="admin-empty">No events are waiting for verification.</p>
      )}

      <div className="admin-subhead admin-support-subhead">
        <h3>Recent host support</h3>
        <button className="admin-text-button" type="button" onClick={() => onNavigate('support')}>
          View all ↗
        </button>
      </div>
      {requests.length ? (
        <div className="admin-support-list">
          {requests.slice(0, 3).map((request) => (
            <article className="admin-support-row" key={request.id}>
              <div>
                <h4>{request.subject}</h4>
                <p>{request.message}</p>
                <small>{formatDate(request.created_at)}</small>
              </div>
              <span className={`admin-status status-${request.status}`}>
                {request.status.replace('_', ' ')}
              </span>
            </article>
          ))}
        </div>
      ) : (
        <p className="admin-empty">No support requests have been submitted.</p>
      )}
    </div>
  )
}
