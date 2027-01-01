import { Navigate, useNavigate, useParams } from 'react-router-dom'
import AppHeader from '../components/AppHeader'
import { useAuth } from '../controllers/useAuth'
import { useToast } from '../components/useToast'
import { unregisterPushNotifications } from '../models/firebaseMessaging'
import { puneImage } from '../data/puneImages'
import AdminDashboard from './dashboards/AdminDashboard'
import HostDashboard from './dashboards/HostDashboard'
import ViewerDashboard from './dashboards/ViewerDashboard'

const roleDashboards = {
  viewer: ViewerDashboard,
  host: HostDashboard,
  admin: AdminDashboard,
}

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const notify = useToast()
  const navigate = useNavigate()
  const { role } = useParams()
  if (role && role !== user.role) return <Navigate to={`/dashboard/${user.role}`} replace />

  async function handleLogout() {
    try {
      await unregisterPushNotifications()
    } catch (error) {
      console.warn('Could not unregister this browser from push notifications.', error)
    }
    try {
      await logout()
      notify('You have been logged out.', 'success')
    } catch {
      notify('You are logged out on this device, but the server could not confirm token invalidation.', 'error')
    } finally {
      navigate('/login', { replace: true })
    }
  }

  const displayName = [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email
  const RoleDashboard = roleDashboards[user.role] || ViewerDashboard
  const isAdmin = user.role === 'admin'
  const isHost = user.role === 'host'
  const isViewer = !isAdmin && !isHost
  const profilePhoto = user.profile?.photo_url || user.profile?.photo || user.profile?.avatar || user.photo_url || user.avatar

  return (
    <main className="dashboard-page">
      <AppHeader onLogout={handleLogout} showCategories={false} showSearch={false} />
      <section className={`dashboard-content${isAdmin ? ' dashboard-content-admin' : ''}${isHost ? ' dashboard-content-host' : ''}${isViewer ? ' dashboard-content-viewer' : ''}`}>
        {isViewer && <div className="account-hero-banner"><img src={puneImage('river').src} alt={puneImage('river').alt} fetchPriority="high" /><span className="account-avatar">{profilePhoto ? <img src={profilePhoto} alt={`${displayName} profile`} /> : <span aria-hidden="true">{displayName.slice(0, 1).toUpperCase()}</span>}</span></div>}
        {isHost && <div className="role-photo-banner host-photo-banner"><img src={puneImage('cafes').src} alt={puneImage('cafes').alt} fetchPriority="high" /><div><span>HOST WORKSPACE</span><strong>Welcome, {user.profile?.organization_name || user.first_name || 'Host'}</strong></div></div>}
        {isAdmin && <div className="role-photo-banner admin-photo-banner"><img src={puneImage('heritage').src} alt={puneImage('heritage').alt} fetchPriority="high" /><div><span>ADMIN WORKSPACE</span><strong>Welcome, {displayName}</strong></div></div>}
        <div className="dashboard-heading">
          <div>
            <span className="eyebrow">Your dashboard</span>
            <h1>Hello, {displayName}</h1>
            <p>Welcome to PuneScene.</p>
          </div>
        </div>
        <article className={`dashboard-card${isAdmin ? ' dashboard-card-admin' : ''}${isHost ? ' dashboard-card-host' : ''}${isViewer ? ' dashboard-card-viewer' : ''}`}>
          <RoleDashboard user={user} />
        </article>
      </section>
    </main>
  )
}
