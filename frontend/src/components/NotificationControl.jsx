import { useState } from 'react'
import { useToast } from './ToastProvider'
import { disablePushNotifications, enablePushNotifications } from '../models/firebaseMessaging'

export default function NotificationControl(){
  const notify=useToast()
  const [token,setToken]=useState(()=>localStorage.getItem('pune-scenes.push-token')||'')
  const [busy,setBusy]=useState(false)
  async function toggle(){
    setBusy(true)
    try{
      if(token){await disablePushNotifications(token);localStorage.removeItem('pune-scenes.push-token');setToken('');notify('Push notifications are disabled for this browser.','info')}
      else{const result=await enablePushNotifications();localStorage.setItem('pune-scenes.push-token',result.token);setToken(result.token);notify('This browser is registered for Pune Scenes notifications.','success')}
    }catch(error){notify(error.message||'Could not update notification settings.','error')}
    finally{setBusy(false)}
  }
  return <button className="quiet-button" type="button" onClick={toggle} disabled={busy}>{busy?'Please wait…':token?'Disable push':'Enable push'}</button>
}
