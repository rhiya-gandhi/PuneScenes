import CategoryIcon from '../../../components/CategoryIcon'

function formatDate(value) {
  return value
    ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : '—'
}

function formatDateTime(value) {
  return value
    ? new Date(value).toLocaleString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
    : '—'
}

function formatPrice(value) {
  const price = Number(value)
  return Number.isFinite(price) && price > 0 ? `₹${price.toLocaleString('en-IN')}` : 'Free'
}

function EventReviewDetail({ event, remarks, setRemarks, onReview, reviewingId, onBack }) {
  const busy = reviewingId === event.id

  async function submitReview(status, decision) {
    const saved = await onReview(event.id, status, decision)
    if (saved) onBack()
  }

  return (
    <div className="admin-review-detail-page">
      <button className="admin-back-button" type="button" onClick={onBack}>
        ← Pending submissions
      </button>
      <article className="admin-review-detail-card">
        <div className="admin-detail-heading">
          <div>
            <h3>Event submission review</h3>
            <span className="admin-status status-pending">Pending review</span>
          </div>
        </div>

        <h4 className="admin-detail-event-title">{event.title}</h4>
        <p className="admin-submitted-by">
          Submitted by <strong>{event.host_name || 'PuneScene Host'}</strong>
          {' · '}{formatDate(event.submitted_at)}
        </p>

        <section className="admin-event-preview" aria-label="Event details">
          {event.poster ? (
            <img className="admin-event-poster-image" src={event.poster} alt={`${event.title} poster`} />
          ) : (
            <div className="admin-poster-placeholder" aria-hidden="true">
              <span>EVENT POSTER PREVIEW</span>
              <b>{event.title}</b>
            </div>
          )}
          <div className="admin-event-preview-copy">
            <span className="admin-preview-kicker">EVENT DETAILS</span>
            <h5>{event.category} · {formatDateTime(event.starts_at)}</h5>
            <p><span>Venue:</span> {event.venue}, {event.area}</p>
            {event.address && <p><span>Address:</span> {event.address}</p>}
            <p><span>Ticket price:</span> {formatPrice(event.price)}</p>
            <p className="admin-preview-description">{event.description}</p>
            {event.registration_url && (
              <a href={event.registration_url} target="_blank" rel="noreferrer">
                Registration link ↗
              </a>
            )}
          </div>
        </section>

        <section className="admin-decision-section">
          <h5>Admin review</h5>
          <label className="admin-remark">
            Review notes
            <textarea
              rows="2"
              value={remarks[event.id] || ''}
              onChange={(change) => setRemarks({ ...remarks, [event.id]: change.target.value })}
              placeholder="Explain what needs correction, if any"
            />
          </label>
          <div className="admin-detail-actions">
            <button
              className="admin-detail-reject"
              type="button"
              disabled={busy}
              onClick={() => submitReview('rejected', 'reject')}
            >
              Reject
            </button>
            <button
              className="admin-detail-changes"
              type="button"
              disabled={busy}
              onClick={() => submitReview('changes_requested', 'changes')}
            >
              Request changes
            </button>
            <button
              className="admin-detail-approve"
              type="button"
              disabled={busy}
              onClick={() => submitReview('approved', 'approve')}
            >
              {busy ? 'Saving…' : 'Approve event'}
            </button>
          </div>
          <p className="admin-review-audit-note">
            Admin decision, review time, and notes are recorded with every moderation action.
          </p>
        </section>
      </article>
    </div>
  )
}

export default function EventReviewPage({
  events,
  remarks,
  setRemarks,
  onReview,
  reviewingId,
  loading,
  selectedEventId,
  onSelectEvent,
  onBack,
}) {
  const selectedEvent = events.find((event) => String(event.id) === selectedEventId)

  if (selectedEvent) {
    return (
      <EventReviewDetail
        event={selectedEvent}
        remarks={remarks}
        setRemarks={setRemarks}
        onReview={onReview}
        reviewingId={reviewingId}
        onBack={onBack}
      />
    )
  }
  if (selectedEventId && loading) {
    return <p className="admin-empty">Loading the event submission…</p>
  }
  if (selectedEventId && !loading) {
    return (
      <div className="admin-empty-state">
        <h3>This event is no longer pending review</h3>
        <p>It may have already been reviewed or removed from the pending queue.</p>
        <button className="admin-back-button" type="button" onClick={onBack}>
          ← Back to pending submissions
        </button>
      </div>
    )
  }

  return (
    <div className="admin-page-content">
      <div className="admin-page-intro">
        <div>
          <h3>Review event submissions</h3>
          <p>Open a submission to check the event and host details before making a decision.</p>
        </div>
        <span className="admin-total">{events.length} pending</span>
      </div>

      {events.length ? (
        <div className="admin-review-list">
          {events.map((event) => (
            <button
              className="admin-review-summary"
              key={event.id}
              type="button"
              onClick={() => onSelectEvent(event.id)}
            >
              {event.poster ? (
                <img src={event.poster} alt="" />
              ) : (
                <span className="admin-event-icon" aria-hidden="true">EVENT</span>
              )}
              <span className="admin-review-summary-copy">
                <span className="admin-event-meta"><CategoryIcon category={event.category} />{event.category} · {formatDateTime(event.starts_at)}</span>
                <strong>{event.title}</strong>
                <small>Submitted by {event.host_name || 'PuneScene Host'} · {formatDate(event.submitted_at)}</small>
              </span>
              <span className="admin-status status-pending">Pending</span>
              <span className="admin-row-action">Open review →</span>
            </button>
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
