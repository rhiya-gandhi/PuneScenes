import { useState } from 'react'
import { useToast } from './ToastProvider'
import { disablePushNotifications, enablePushNotifications } from '../models/firebaseMessaging'

export default function NotificationControl() {
  const notify = useToast()
  const [token, setToken] = useState(() => localStorage.getItem('pune-scenes.push-token') || '')
  const [busy, setBusy] = useState(false)

  async function toggle() {
    setBusy(true)
    try {
      if (token) {
        await disablePushNotifications(token)
        localStorage.removeItem('pune-scenes.push-token')
        setToken('')
        notify('Push notifications are disabled for this browser.', 'info')
      } else {
        const result = await enablePushNotifications()
        localStorage.setItem('pune-scenes.push-token', result.token)
        setToken(result.token)
        notify('This browser is registered for Pune Scenes notifications.', 'success')
      }
    } catch (error) {
      notify(error.message || 'Could not update notification settings.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const label = token ? 'Disable browser notifications' : 'Enable browser notifications'
  return (
    <button
      className={`notification-control${token ? ' is-enabled' : ''}`}
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-label={busy ? 'Updating notification settings' : label}
      title={busy ? 'Updating notification settings' : label}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </svg>
      {token && <span className="notification-enabled-dot" aria-hidden="true" />}
    </button>
  )
}
