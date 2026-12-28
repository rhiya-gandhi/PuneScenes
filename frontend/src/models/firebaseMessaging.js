import { deleteToken, getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging'
import { authStorage } from './authStorage'
import { firebaseConfig, getFirebaseApp } from './firebaseApp'

const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY
const apiRoot = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/accounts/').replace(/accounts\/?$/, '')
const permissionAttemptKey = 'pune-scenes.notification-permission-requested'
let messagingInitialization

async function registerToken(token) {
  const accessToken = authStorage.getAccess()
  if (!accessToken) throw new Error('Sign in before registering push notifications.')

  const response = await fetch(`${apiRoot}push-devices/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ token }),
  })
  if (!response.ok) throw new Error(`Push token registration failed (${response.status}).`)
}

async function serviceWorkerRegistration() {
  const config = encodeURIComponent(JSON.stringify(firebaseConfig))
  return navigator.serviceWorker.register(`/firebase-messaging-sw.js?config=${config}`)
}

async function initializePushMessaging() {
  if (!vapidKey) throw new Error('Firebase VAPID key is missing.')
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    console.info('Push notifications are not supported by this browser.')
    return null
  }
  if (!(await isSupported())) {
    console.info('Firebase messaging is not supported by this browser.')
    return null
  }

  let permission = Notification.permission
  if (permission === 'default') {
    if (localStorage.getItem(permissionAttemptKey)) return null
    localStorage.setItem(permissionAttemptKey, 'true')
    permission = await Notification.requestPermission()
  }
  if (permission !== 'granted') return null

  const messaging = getMessaging(getFirebaseApp())
  const registration = await serviceWorkerRegistration()
  const token = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: registration,
  })
  if (!token) throw new Error('Firebase did not return a registration token.')
  await registerToken(token)
  return messaging
}

export function registerPushNotifications(onForegroundMessage) {
  if (!messagingInitialization) {
    let initialization
    initialization = initializePushMessaging().finally(() => {
      if (messagingInitialization === initialization) messagingInitialization = null
    })
    messagingInitialization = initialization
  }
  return messagingInitialization.then((messaging) => (
    messaging ? onMessage(messaging, onForegroundMessage) : () => {}
  ))
}

export async function unregisterPushNotifications() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  if (!(await isSupported())) return

  const accessToken = authStorage.getAccess()
  if (!accessToken) return
  const messaging = getMessaging(getFirebaseApp())
  const registration = await serviceWorkerRegistration()
  const token = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: registration,
  })
  if (token) {
    const response = await fetch(`${apiRoot}push-devices/`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ token }),
    })
    if (!response.ok && response.status !== 204) {
      throw new Error(`Push token removal failed (${response.status}).`)
    }
  }
  await deleteToken(messaging)
}
