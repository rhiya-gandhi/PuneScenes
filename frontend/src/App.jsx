import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './controllers/useAuth'
import LoginPage from './views/LoginPage'
import RegisterPage from './views/RegisterPage'
import DashboardPage from './views/DashboardPage'
import HomePage from './views/HomePage'
import EventDetailsPage from './views/EventDetailsPage'
import ItineraryPage from './views/ItineraryPage'
import NotFoundPage from './views/NotFoundPage'
import { registerPushNotifications } from './models/firebaseMessaging'
import { useToast } from './components/useToast'
import './App.css'
import './styles/heritage.css'
import ClockBadge from './components/theme/ClockBadge'

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="page-loading"><ClockBadge label="Loading PuneScene" />Loading PuneScene…</div>
  if (user && (!roles || roles.includes(user.role))) return children
  if (user) return <Navigate to={`/dashboard/${user.role}`} replace />
  const next = `${location.pathname}${location.search}`
  return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />
}

export default function App() {
  const {user}=useAuth()
  const notify=useToast()
  useEffect(()=>{
    if(!user)return undefined
    let active=true,unsubscribe=()=>{}
    registerPushNotifications(payload=>{
      const title=payload.notification?.title||payload.data?.title||'PuneScene'
      const body=payload.notification?.body||payload.data?.body||'You have a new update.'
      window.dispatchEvent(new Event('pune-scenes:notification'))
      notify(`${title}: ${body}`,'info')
    }).then(stop=>{if(active)unsubscribe=stop;else stop()})
      .catch(error=>console.warn('Could not initialize push notifications.',error))
    return()=>{active=false;unsubscribe()}
  },[user,notify])
  return <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/events" element={<HomePage explore />} />
    <Route path="/events/:eventId" element={<EventDetailsPage />} />
    <Route path="/plan-my-day" element={<ProtectedRoute roles={['viewer', 'host', 'admin']}><ItineraryPage /></ProtectedRoute>} />
    <Route path="/my-itinerary" element={<ProtectedRoute roles={['viewer', 'host', 'admin']}><ItineraryPage showSaved /></ProtectedRoute>} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/dashboard/:role?" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
    <Route path="*" element={<NotFoundPage />} />
  </Routes>
}
