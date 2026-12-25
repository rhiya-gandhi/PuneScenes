function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—'
}

export default function SupportRequestsPage({ requests, replyDrafts, setReplyDrafts, onReply, replyingId, onDismiss, dismissingId }) {
  return (
    <div className="admin-page-content">
      <div className="admin-page-intro">
        <div>
          <h3>Host support requests</h3>
          <p>Reply to host requests or close ones that need no response.</p>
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
                {request.admin_reply && (
                  <div className="admin-support-reply">
                    <b>Latest reply sent to host</b>
                    <p>{request.admin_reply}</p>
                    <small>{formatDate(request.replied_at)}</small>
                  </div>
                )}
                <form className="admin-support-reply-form" onSubmit={(event) => onReply(request.id, event)}>
                  <label htmlFor={`support-reply-${request.id}`}>Reply to host</label>
                  <textarea
                    id={`support-reply-${request.id}`}
                    value={replyDrafts[request.id] || ''}
                    onChange={(event) => setReplyDrafts((current) => ({ ...current, [request.id]: event.target.value }))}
                    maxLength={5000}
                    rows={3}
                    placeholder="Write a response..."
                    required
                  />
                  <button className="admin-primary" type="submit" disabled={replyingId === request.id}>
                    {replyingId === request.id ? 'Sending…' : request.admin_reply ? 'Send new reply' : 'Send reply'}
                  </button>
                  <button
                    className="admin-support-dismiss"
                    type="button"
                    onClick={() => onDismiss(request.id)}
                    disabled={dismissingId === request.id || replyingId === request.id}
                  >
                    {dismissingId === request.id ? 'Closing…' : 'Close without reply'}
                  </button>
                </form>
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
