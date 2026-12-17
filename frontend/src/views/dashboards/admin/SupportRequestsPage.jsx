function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—'
}

export default function SupportRequestsPage({ requests }) {
  return (
    <div className="admin-page-content">
      <div className="admin-page-intro">
        <div>
          <h3>Host support requests</h3>
          <p>Review questions and grievances submitted by event hosts.</p>
        </div>
        <span className="admin-total">{requests.length} total</span>
      </div>

      {requests.length ? (
        <div className="admin-support-list admin-support-list-page">
          {requests.map((request) => (
            <article className="admin-support-row" key={request.id}>
              <div>
                <span className="admin-event-meta">
                  {request.event ? `Related event · ${request.event}` : 'General request'}
                </span>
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
        <div className="admin-empty-state">
          <span aria-hidden="true">✓</span>
          <h3>No support requests yet</h3>
          <p>Host requests will appear here when they contact the admin team.</p>
        </div>
      )}
    </div>
  )
}
