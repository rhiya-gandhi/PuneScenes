/* Firebase's service worker receives background push messages on the site's origin. */
importScripts('https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js')

const configParam=new URL(self.location.href).searchParams.get('config')
if(configParam){
  firebase.initializeApp(JSON.parse(decodeURIComponent(configParam)))
  const messaging=firebase.messaging()
  messaging.onBackgroundMessage(payload=>{
    const title=payload.notification?.title||'Pune Scenes'
    const options={body:payload.notification?.body||'',icon:'/favicon.svg',data:payload.data||{}}
    return self.registration.showNotification(title,options)
  })
}

self.addEventListener('notificationclick',event=>{
  event.notification.close()
  const target=new URL(event.notification.data?.url||'/',self.location.origin).href
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(windows=>{
    const existing=windows.find(client=>client.url.startsWith(self.location.origin))
    if(existing){existing.navigate(target);return existing.focus()}
    return self.clients.openWindow(target)
  }))
})
