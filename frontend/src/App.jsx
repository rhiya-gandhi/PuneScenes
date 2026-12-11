import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './controllers/AuthProvider'
import LoginPage from './views/LoginPage'
import RegisterPage from './views/RegisterPage'
import DashboardPage from './views/DashboardPage'
import HomePage from './views/HomePage'
import EventDetailsPage from './views/EventDetailsPage'
import { watchForegroundPush } from './models/firebaseMessaging'
import { useToast } from './components/ToastProvider'
import './App.css'

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="page-loading">Loading Pune Scenes…</div>
  return user ? children : <Navigate to="/login" replace />
}

export default function App() {
  const {user}=useAuth()
  const notify=useToast()
  useEffect(()=>{
    if(!user)return undefined
    let active=true,unsubscribe=()=>{}
    watchForegroundPush(payload=>notify(`${payload.notification?.title||'Pune Scenes'}: ${payload.notification?.body||'You have a new update.'}`,'info'))
      .then(stop=>{if(active)unsubscribe=stop;else stop()}).catch(()=>{})
    return()=>{active=false;unsubscribe()}
  },[user,notify])
  return <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/events" element={<HomePage explore />} />
    <Route path="/events/:eventId" element={<EventDetailsPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/dashboard/:role?" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}
