import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../controllers/useAuth'
import NotificationBell from './NotificationBell'
import CategoryIcon from './CategoryIcon'
import ClockBadge from './theme/ClockBadge'

export default function AppHeader({ query = '', onQueryChange, category = '', onCategoryChange, categoryOptions = [], date = '', onDateChange, price = '', onPriceChange, onLogout, showCategories = true, showSearch = true }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const menuRef = useRef(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [localQuery, setLocalQuery] = useState('')
  const [scrolled, setScrolled] = useState(() => window.scrollY > 30)
  const search = onQueryChange ? query : localQuery
  const setSearch = onQueryChange || setLocalQuery

  useEffect(() => {
    function closeMenu(event) {
      if (event.type === 'keydown' && event.key === 'Escape') setMenuOpen(false)
      if (event.type === 'pointerdown' && !menuRef.current?.contains(event.target)) setMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeMenu)
    document.addEventListener('keydown', closeMenu)
    return () => { document.removeEventListener('pointerdown', closeMenu); document.removeEventListener('keydown', closeMenu) }
  }, [])

  useEffect(() => {
    function updateScrolled() { setScrolled(window.scrollY > 30) }
    window.addEventListener('scroll', updateScrolled, { passive: true })
    return () => window.removeEventListener('scroll', updateScrolled)
  }, [])

  function choose(value) {
    if (value === 'Free events') {
      if (!onPriceChange) { navigate('/events?price=free'); return }
      onCategoryChange?.(''); onPriceChange(price === 'free' ? '' : 'free'); onDateChange?.(''); return
    }
    if (value === 'Today' || value === 'This weekend') {
      if (!onDateChange) { navigate(`/events?date=${encodeURIComponent(value)}`); return }
      onCategoryChange?.('')
      onPriceChange?.('')
      if (value === 'Today') onDateChange?.(date ? '' : new Date().toISOString().slice(0, 10))
      else { const next = new Date(); next.setDate(next.getDate() + ((6 - next.getDay() + 7) % 7 || 7)); onDateChange?.(date ? '' : next.toISOString().slice(0, 10)) }
      return
    }
    if (!onCategoryChange) { navigate(`/events${value === 'For you' ? '' : `?category=${encodeURIComponent(value)}`}`); return }
    onPriceChange?.(''); onDateChange?.(''); onCategoryChange(value === 'For you' ? '' : (category === value ? '' : value))
  }

  function submit(event) {
    event.preventDefault()
    if (onQueryChange) navigate(`/events?q=${encodeURIComponent(search)}`)
    else navigate(`/events?q=${encodeURIComponent(search)}`)
  }

  const photo = user?.profile?.photo_url || user?.profile?.photo || user?.profile?.avatar || user?.photo_url || user?.avatar
  const active = category || (price === 'free' ? 'Free events' : date ? 'Today' : 'For you')
  return <header className={`app-header${scrolled ? ' app-header-scrolled' : ''}`}>
    <div className="app-header-main">
      <Link className="discover-brand" to="/"><ClockBadge className="brand-clock" label="PuneScene home" /><span>Pune<b>Scene</b></span></Link>
      <span className="location-pill"><span aria-hidden="true">⌖</span> Pune</span>
      {showSearch && <form className="nav-search" onSubmit={submit}>
        <button className="search-icon-button" type="submit" aria-label="Search">⌕</button>
        <input aria-label="Search events" placeholder="Search for events, venues, artists in Pune" value={search} onChange={event => setSearch(event.target.value)} />
      </form>}
      <div className="nav-auth">
        {user ? <>
          <NotificationBell />
          
          <div className="profile-menu" ref={menuRef}>
            <button type="button" className="profile-avatar" aria-label="Open account menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}>
              {photo ? <img src={photo} alt="" /> : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>}
            </button>
            {menuOpen && <div className="profile-menu-panel"><span className="profile-menu-email">{user.email}</span>
            {user.role === 'viewer' ? (
            <Link onClick={() => setMenuOpen(false)} to="/dashboard/viewer">My Account</Link>
            ) : (
            <Link onClick={() => setMenuOpen(false)} to={`/dashboard/${user.role}`}>
            {user.role === 'admin' ? 'Admin Dashboard' : 'Host Dashboard'}
            </Link>
            )}
            <button type="button" onClick={() => { setMenuOpen(false); onLogout?.() }}>Logout</button></div>}
          </div>
          <span className="role-badge">{user.role}</span>
        </> : <><Link className="nav-login" to={`/login?next=${encodeURIComponent(window.location.pathname)}`}>Login</Link><Link className="nav-register" to="/register">Register</Link></>}
      </div>
    </div>
    <nav className={`header-categories${!showCategories ? ' header-planning-only' : ''}`} aria-label={showCategories ? 'Event categories and planning' : 'Planning'}>
      {showCategories && ['For you', ...categoryOptions, 'Free events', 'Today', 'This weekend'].map(label => <button type="button" key={label} className={active === label ? 'active' : ''} aria-pressed={active === label} onClick={() => choose(label)}><CategoryIcon category={label} active={active === label} /><span>{label}</span></button>)}
      <Link className={location.pathname === '/plan-my-day' ? 'active' : ''} aria-current={location.pathname === '/plan-my-day' ? 'page' : undefined} to="/plan-my-day"><CategoryIcon category="Plan My Day" active={location.pathname === '/plan-my-day'} /><span>Plan My Day</span></Link>
      <Link className={location.pathname === '/my-itinerary' ? 'active' : ''} aria-current={location.pathname === '/my-itinerary' ? 'page' : undefined} to="/my-itinerary"><CategoryIcon category="My Itinerary" active={location.pathname === '/my-itinerary'} /><span>My Itinerary</span></Link>
    </nav>
  </header>
}
