import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authApi } from '../models/authApi'
import { useToast } from './useToast'
import { puneImage } from '../data/puneImages'
import ClockBadge from './theme/ClockBadge'
import '../styles/notificationBell.css'

const apiRoot = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/accounts/').replace(/accounts\/?$/, '')
const notificationsUrl = `${apiRoot}notifications/`

export default function NotificationBell() {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const containerRef = useRef(null)
  const navigate = useNavigate()
  const notify = useToast()

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await authApi.get(notificationsUrl)
      setNotifications(Array.isArray(data.results) ? data.results : [])
      setUnreadCount(Number(data.unread_count) || 0)
      setError('')
    } catch (requestError) {
      setError('Could not load notifications. Please try again.')
      console.warn('Could not load notifications.', requestError)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const initialLoad = window.setTimeout(loadNotifications, 0)
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadNotifications()
    }, 30000)
    const refreshOnFocus = () => {
      if (document.visibilityState === 'visible') loadNotifications()
    }
    window.addEventListener('pune-scenes:notification', loadNotifications)
    document.addEventListener('visibilitychange', refreshOnFocus)
    return () => {
      window.clearTimeout(initialLoad)
      window.clearInterval(timer)
      window.removeEventListener('pune-scenes:notification', loadNotifications)
      document.removeEventListener('visibilitychange', refreshOnFocus)
    }
  }, [loadNotifications])

  useEffect(() => {
    if (!open) return undefined
    function closeOnOutsideClick(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [open])

  async function markAsRead(notification) {
    if (notification.read_at) return
    try {
      await authApi.post(`${notificationsUrl}${notification.id}/read/`)
      setNotifications((current) => current.map((item) => (
        item.id === notification.id ? { ...item, read_at: new Date().toISOString() } : item
      )))
      setUnreadCount((current) => Math.max(0, current - 1))
    } catch (requestError) {
      setError('Could not update this notification. Please try again.')
      console.warn('Could not mark notification as read.', requestError)
      throw requestError
    }
  }

  async function openNotification(notification) {
    try {
      await markAsRead(notification)
      setOpen(false)
      const target = new URL(notification.url || '/dashboard', window.location.origin)
      if (target.origin !== window.location.origin) {
        notify('This notification link is not available.', 'error')
        return
      }
      navigate(`${target.pathname}${target.search}${target.hash}`)
    } catch {
      return
    }
  }

  async function markAllAsRead() {
    try {
      await authApi.post(`${notificationsUrl}read-all/`)
      const readAt = new Date().toISOString()
      setNotifications((current) => current.map((item) => ({ ...item, read_at: item.read_at || readAt })))
      setUnreadCount(0)
      setError('')
    } catch (requestError) {
      setError('Could not mark notifications as read. Please try again.')
      console.warn('Could not mark all notifications as read.', requestError)
    }
  }

  return (
    <div className="notification-bell" ref={containerRef}>
      <button
        className="notification-bell-trigger"
        type="button"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen((current) => !current)
          if (!open) loadNotifications()
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
        {unreadCount > 0 && (
          <span className="notification-bell-count">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section className="notification-popover" role="dialog" aria-label="Notifications">
          <header className="notification-popover-header">
            <div>
              <h2>Notifications</h2>
              <span>{unreadCount ? `${unreadCount} unread` : 'You’re all caught up'}</span>
            </div>
            {unreadCount > 0 && (
              <button type="button" onClick={markAllAsRead}>Mark all read</button>
            )}
          </header>

          {error && <p className="notification-error" role="alert">{error}</p>}
          {loading && notifications.length === 0 ? (
            <p className="notification-empty loading-clock"><ClockBadge label="Loading notifications" />Loading notifications…</p>
          ) : notifications.length ? (
            <ul className="notification-list">
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <button
                    className={`notification-item${notification.read_at ? '' : ' notification-item-unread'}`}
                    type="button"
                    onClick={() => openNotification(notification)}
                  >
                    <span className="notification-item-dot" aria-hidden="true" />
                    <span className="notification-item-copy">
                      <strong>{notification.title}</strong>
                      <span>{notification.body}</span>
                      <time dateTime={notification.created_at}>
                        {new Date(notification.created_at).toLocaleString()}
                      </time>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="notification-empty notification-empty-illustrated"><img src={puneImage('river').src} alt={puneImage('river').alt} loading="lazy" /><p>You don’t have any notifications yet.</p></div>
          )}
        </section>
      )}
    </div>
  )
}
