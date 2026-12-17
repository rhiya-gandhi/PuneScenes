function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—'
}

export default function EventReviewPage({ events, remarks, setRemarks, onReview, reviewingId }) {
  return (
    <div className="admin-page-content">
      <div className="admin-page-intro">
        <div>
          <h3>Review event submissions</h3>
          <p>Approve host submissions before they appear on public discovery.</p>
        </div>
        <span className="admin-total">{events.length} pending</span>
      </div>

      {events.length ? (
        <div className="admin-review-list">
          {events.map((event) => (
            <article className="admin-review-card" key={event.id}>
              {event.poster && (
                <div className="admin-review-poster">
                  <img src={event.poster} alt="" />
                </div>
              )}
              <div className="admin-review-details">
                <span className="admin-event-meta">
                  {event.category} · {formatDate(event.starts_at)}
                </span>
                <h3>{event.title}</h3>
                <p>{event.description}</p>
                <small>{event.venue}, {event.area} · Hosted by {event.host_name}</small>
              </div>
              <label className="admin-remark">
                Review remark
                <textarea
                  rows="2"
                  value={remarks[event.id] || ''}
                  onChange={(change) => setRemarks({ ...remarks, [event.id]: change.target.value })}
                  placeholder="Add guidance or a reason for rejection"
                />
              </label>
              <div className="admin-review-actions">
                <button
                  className="admin-approve"
                  type="button"
                  disabled={reviewingId === event.id}
                  onClick={() => onReview(event.id, 'approved')}
                >
                  {reviewingId === event.id ? 'Saving…' : 'Approve'}
                </button>
                <button
                  className="admin-reject"
                  type="button"
                  disabled={reviewingId === event.id}
                  onClick={() => onReview(event.id, 'rejected')}
                >
                  Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="admin-empty-state">
          <span aria-hidden="true">✓</span>
          <h3>You’re all caught up</h3>
          <p>New host submissions will show here when they’re ready for review.</p>
        </div>
      )}
    </div>
  )
}
