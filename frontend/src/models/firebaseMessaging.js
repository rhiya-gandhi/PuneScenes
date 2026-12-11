import { authStorage } from './authStorage'
import { getApp, getApps, initializeApp } from 'firebase/app'
import { deleteToken, getMessaging, getToken, isSupported, onMessage as firebaseOnMessage } from 'firebase/messaging'

const firebaseConfig={
  apiKey:import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId:import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:import.meta.env.VITE_FIREBASE_APP_ID,
}
const vapidKey=import.meta.env.VITE_FIREBASE_VAPID_KEY
const apiRoot=(import.meta.env.VITE_API_BASE_URL||'http://127.0.0.1:8000/api/accounts/').replace(/accounts\/?$/,'')
const disabledKey='pune-scenes.push-disabled'
let initialized

async function syncToken(token, method='POST'){
  const access=authStorage.getAccess()
  if(!access||!token)return
  await fetch(`${apiRoot}push-devices/`,{method,headers:{'Content-Type':'application/json',Authorization:`Bearer ${access}`},body:JSON.stringify({token})})
}

async function getFirebase(){
  if(!Object.values(firebaseConfig).every(Boolean)||!vapidKey)throw new Error('Add your Firebase web configuration and VAPID key to frontend/.env first.')
  if(!initialized) initialized=Promise.resolve({app:getApps().length?getApp():initializeApp(firebaseConfig)})
  return initialized
}

async function getBrowserToken(messaging,registration){
  // FCM sends to registration tokens; Firebase Installation IDs are not valid send targets.
  return getToken(messaging,{vapidKey,serviceWorkerRegistration:registration})
}

export async function enablePushNotifications(){
  if(!('Notification' in window)||!('serviceWorker' in navigator))throw new Error('This browser does not support web push notifications.')
  const {app}=await getFirebase()
  const permission=await Notification.requestPermission()
  if(permission!=='granted')throw new Error('Notification permission was not granted in the browser.')
  if(!(await isSupported()))throw new Error('Firebase messaging is not supported in this browser.')
  const workerConfig=encodeURIComponent(JSON.stringify(firebaseConfig))
  const registration=await navigator.serviceWorker.register(`/firebase-messaging-sw.js?config=${workerConfig}`)
  const messaging=getMessaging(app)
  const token=await getBrowserToken(messaging,registration)
  if(!token)throw new Error('Firebase did not return a registration token. Try again.')
  const response=await fetch(`${apiRoot}push-devices/`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${authStorage.getAccess()}`},body:JSON.stringify({token})})
  if(!response.ok)throw new Error('Could not register this browser with Pune Scenes.')
  localStorage.removeItem(disabledKey)
  return {token,messaging}
}

export async function disablePushNotifications(token){
  const access=authStorage.getAccess()
  const response=await fetch(`${apiRoot}push-devices/`,{method:'DELETE',headers:{'Content-Type':'application/json',Authorization:`Bearer ${access}`},body:JSON.stringify({token})})
  if(!response.ok&&response.status!==204)throw new Error('Could not unregister this browser.')
  const {app}=await getFirebase()
  await deleteToken(getMessaging(app))
  localStorage.setItem(disabledKey,'true')
}

export async function watchForegroundPush(onForegroundMessage){
  const {app}=await getFirebase()
  if(!(await isSupported()))return ()=>{}
  const messaging=getMessaging(app)
  const stops=[firebaseOnMessage(messaging,onForegroundMessage)]
  if(Notification.permission==='granted'&&localStorage.getItem(disabledKey)!=='true'){
    const config=encodeURIComponent(JSON.stringify(firebaseConfig))
    const registration=await navigator.serviceWorker.register(`/firebase-messaging-sw.js?config=${config}`)
    // Refresh Firebase's registration token on app startup and keep it linked to the signed-in user.
    getBrowserToken(messaging,registration).then(token=>syncToken(token)).catch(()=>{})
  }
  return ()=>stops.forEach(stop=>stop())
}
