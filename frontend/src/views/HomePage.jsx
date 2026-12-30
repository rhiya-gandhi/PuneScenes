import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../controllers/useAuth'
import AppHeader from '../components/AppHeader'
import { useToast } from '../components/useToast'
import { authApi, getApiError } from '../models/authApi'
import { unregisterPushNotifications } from '../models/firebaseMessaging'

const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/').replace(/accounts\/?$/, '').replace(/\/$/, '')
const normalizeEvent = event => ({ ...event, date: event.date || event.starts_at, image: event.image || event.poster || '', price: Number(event.price || 0), area: event.area || 'Pune' })
const money = price => price === 0 ? 'Free' : `₹${price}`
const shortDate = value => new Date(value).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
const heroSlides = [
  { kicker: 'PUNE, UNFILTERED', titleStart: 'Find your scene.', titleEnd: 'Explore Pune.', description: 'From indie gigs and art pop-ups to weekend markets and hands-on workshops, find out what’s happening around you.', src: '/images/hero/night-market.png', alt: 'A Pune night market lit by colorful lanterns' },
  { kicker: 'PUNE IS CALLING', titleStart: 'Make plans.', titleEnd: 'Make it Pune.', description: 'Discover live shows, creative meetups, food festivals and hidden gems worth stepping out for.', src: '/images/hero/dj-night.png', alt: 'A DJ playing for a lively crowd' },
  { kicker: 'EXPLORE THE CITY', titleStart: 'Less scrolling.', titleEnd: 'More exploring.', description: 'Your guide to events, experiences and everyday discoveries across Pune.', src: '/images/hero/pottery-workshop.png', alt: 'A pottery workshop shaping a clay vase' },
  { kicker: 'ONE CITY. ENDLESS SCENES.', titleStart: 'Find your people.', titleEnd: 'Find your place.', description: 'Explore local events, creative communities and unique experiences happening across Pune.', src: '/images/hero/night-market.png', alt: 'People gathering at a colorful Pune night market' },
  { kicker: 'WHAT’S ON IN PUNE', titleStart: 'Your next plan', titleEnd: 'starts here.', description: 'Big concerts, intimate gigs, pop-up markets and weekend adventures—all in one place.', src: '/images/hero/live-music.png', alt: 'A singer performing on stage' },
  { kicker: 'THE PUNE EDIT', titleStart: 'A different way', titleEnd: 'to experience Pune.', description: 'A curated guide to the city’s most exciting events, creative spaces and local experiences.', src: '/images/hero/pottery-workshop.png', alt: 'A close look at a handmade pottery experience' },
]

function EventCard({ event, saved, saving, onToggleSave }) {
  return <article className="discover-card">
    <Link className="discover-image" to={`/events/${event.id}`} style={{ backgroundImage: `url("${event.image}")` }} aria-label={`View ${event.title}`}>
      {event.tag && <span className="event-tag">{event.tag}</span>}
    </Link>
    <div className="discover-card-copy">
      <span className="card-category">{event.category}</span>
      <h3><Link to={`/events/${event.id}`}>{event.title}</Link></h3>
      <p className="card-date">{shortDate(event.date)} · {new Date(event.date).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</p>
      <p className="card-venue">{event.venue}{event.area ? ` · ${event.area}` : ''}</p>
      <div className="card-footer"><span className="card-price">{money(event.price)}</span><button type="button" className={`save-event${saved ? ' is-saved' : ''}`} aria-pressed={saved} aria-label={saved ? `Remove ${event.title} from saved events` : `Save ${event.title}`} disabled={saving} onClick={() => onToggleSave(event)}>{saving ? 'Saving…' : saved ? '♥ Saved' : '♡ Save'}</button></div>
    </div>
  </article>
}

function localDay(value) {
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function isThisWeekend(value, now = new Date()) {
  const weekday = now.getDay()
  const saturday = new Date(now)
  saturday.setHours(0, 0, 0, 0)
  saturday.setDate(now.getDate() + (weekday === 0 ? -1 : weekday <= 5 ? 6 - weekday : 0))
  const monday = new Date(saturday)
  monday.setDate(saturday.getDate() + 2)
  const eventDate = new Date(value)
  return eventDate >= saturday && eventDate < monday
}

export default function HomePage({ explore = false }) {
  const { logout, user } = useAuth()
  const notify = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [events, setEvents] = useState([])
  const [query, setQuery] = useState(params.get('q') || '')
  const [category, setCategory] = useState(params.get('category') || '')
  const [area, setArea] = useState('')
  const [price, setPrice] = useState('')
  const [sort, setSort] = useState('upcoming')
  const [date, setDate] = useState('')
  const [quickFilter, setQuickFilter] = useState('')
  const [savedIds, setSavedIds] = useState(new Set())
  const [savedOwner, setSavedOwner] = useState(null)
  const [savingIds, setSavingIds] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [apiState, setApiState] = useState('loading')
  const [currentTime, setCurrentTime] = useState(() => Date.now())
  const heroTouchStart = useRef(null)
  const [heroSlide, setHeroSlide] = useState(0)
  const userId = user?.id

  useEffect(() => {
    let alive = true
    async function loadEvents() {
      try {
        let url = `${apiBase}/events/`
        const list = []
        while (url && list.length < 5000) {
          const { data } = await axios.get(url, { params: url.endsWith('/events/') ? { page_size: 100 } : undefined })
          if (Array.isArray(data)) { list.push(...data); break }
          list.push(...(Array.isArray(data.results) ? data.results : []))
          url = data.next || ''
        }
        if (alive) { setEvents(list.map(normalizeEvent)); setApiState('live') }
      } catch {
        if (alive) setApiState('error')
      } finally {
        if (alive) setLoading(false)
      }
    }
    loadEvents()
    return () => { alive = false }
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 60000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (user?.role !== 'viewer') return undefined
    let active = true
    authApi.get(`${apiBase}/viewer/events/saved/`).then(({ data }) => {
      if (active) { setSavedIds(new Set((Array.isArray(data) ? data : data.results || []).map(event => event.id))); setSavedOwner(userId) }
    }).catch(error => { if (active) notify(getApiError(error), 'error') })
    return () => { active = false }
  }, [user?.role, userId, notify])

  useEffect(() => {
    if (explore || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const timer = window.setInterval(() => setHeroSlide(current => (current + 1) % heroSlides.length), 5000)
    return () => window.clearInterval(timer)
  }, [explore])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return events.filter(event => (!q || [event.title, event.category, event.venue, event.area, event.description].some(value => String(value || '').toLowerCase().includes(q)))
      && (!category || event.category === category)
      && (!area || String(event.area || '').toLowerCase().includes(area.toLowerCase()))
      && (!price || (price === 'free' ? Number(event.price) === 0 : Number(event.price) > 0))
      && (quickFilter !== 'free' || Number(event.price) === 0)
      && (quickFilter !== 'today' || localDay(event.date) === localDay(currentTime))
      && (quickFilter !== 'weekend' || isThisWeekend(event.date, new Date(currentTime)))
      && (!date || localDay(event.date) === date))
      .sort((a, b) => sort === 'price' ? Number(a.price) - Number(b.price) : sort === 'recent' ? new Date(b.created_at || b.date) - new Date(a.created_at || a.date) : new Date(a.date) - new Date(b.date))
  }, [events, query, category, area, price, date, sort, quickFilter, currentTime])

  const sections = [['Trending in Pune', visible.slice(0, 4)], ['This Weekend', visible.filter(event => Math.ceil((new Date(event.date) - currentTime) / 86400000) <= 7).slice(0, 4)], ['Free Events', visible.filter(event => Number(event.price) === 0).slice(0, 4)], ['Workshops & Learning', visible.filter(event => /workshop|learning/i.test(event.category)).slice(0, 4)], ['College Events', visible.filter(event => /college/i.test(event.category)).slice(0, 4)]]

  function chooseCategory(value) { setCategory(value); navigate(`/events${value ? `?category=${encodeURIComponent(value)}` : ''}`, { replace: true }) }
  async function handleLogout() {
    try { await unregisterPushNotifications() } catch (error) { console.warn('Could not unregister this browser from push notifications.', error) }
    try { await logout() } catch { /* Continue to the login page if the server cannot confirm logout. */ }
    finally { navigate('/login', { replace: true }) }
  }
  function scrollHero(direction) { setHeroSlide(current => (current + direction + heroSlides.length) % heroSlides.length) }
  function finishHeroSwipe(event) {
    if (heroTouchStart.current === null) return
    const distance = event.changedTouches[0].clientX - heroTouchStart.current
    if (Math.abs(distance) > 40) scrollHero(distance < 0 ? 1 : -1)
    heroTouchStart.current = null
  }
  function chooseQuickFilter(value) {
    setQuickFilter(current => current === value ? '' : value)
    if (value === 'today' || value === 'weekend') setDate('')
    if (value === 'free') setPrice('')
  }
  async function toggleSave(event) {
    if (!user) { navigate(`/login?next=${encodeURIComponent(`/events/${event.id}`)}`); return }
    if (user.role !== 'viewer') { notify('Event saves are available to Viewer accounts.', 'info'); return }
    const liked = !savedIds.has(event.id)
    setSavingIds(current => new Set(current).add(event.id))
    try {
      await authApi.post(`${apiBase}/viewer/events/${event.id}/interaction/`, { liked })
      setSavedIds(current => { const next = new Set(current); if (liked) next.add(event.id); else next.delete(event.id); return next })
      notify(liked ? 'Event saved to your account.' : 'Event removed from saved events.', 'success')
    } catch (error) { notify(getApiError(error), 'error') }
    finally { setSavingIds(current => { const next = new Set(current); next.delete(event.id); return next }) }
  }
  const renderEvent = event => <EventCard key={event.id} event={event} saved={user?.role === 'viewer' && savedOwner === user.id && savedIds.has(event.id)} saving={savingIds.has(event.id)} onToggleSave={toggleSave} />

  return <div className="discover-page">
    <AppHeader query={query} onQueryChange={setQuery} category={category} categoryOptions={[...new Set(events.map(event => event.category).filter(Boolean))].sort((a, b) => a.localeCompare(b))} onCategoryChange={chooseCategory} date={date} onDateChange={setDate} price={price} onPriceChange={setPrice} onLogout={handleLogout} />
    <main>
      {!explore && <section className="discovery-hero">
        <div className="hero-text" key={heroSlide}>
          <span className="hero-kicker">{heroSlides[heroSlide].kicker}</span>
          <h1>{heroSlides[heroSlide].titleStart}<br /><em>{heroSlides[heroSlide].titleEnd}</em></h1>
          <p>{heroSlides[heroSlide].description}</p>
          <div className="hero-actions"><a className="hero-primary" href="#events">Explore events</a><Link className="hero-secondary" to="/plan-my-day">Plan My Day</Link></div>
          <div className="hero-proof"><span>✦ Curated for Pune</span><span>◷ Your next plan is here</span></div>
        </div>
        <div className="hero-art">
          <div className="hero-photo hero-carousel" aria-label="Pune event highlights" onTouchStart={event => { heroTouchStart.current = event.touches[0].clientX }} onTouchEnd={finishHeroSwipe}>
            <div className="hero-cylinder" style={{ transform: `rotateY(${-heroSlide * 60}deg)` }}>
              {heroSlides.map((slide, index) => <div className="hero-slide" key={`${slide.src}-${index}`} aria-hidden={heroSlide !== index} style={{ transform: `rotateY(${index * 60}deg) translateZ(86.6cqw)`, '--hero-image': `url("${slide.src}")` }}><img src={slide.src} alt={slide.alt} /></div>)}
            </div>
          </div>
        </div>
      </section>}
      <section className="events-area" id="events">
        <div className="section-heading"><div><span className="section-kicker">A GOOD PLACE TO START</span><h2>{explore ? 'Explore events' : 'Events worth stepping out for'}</h2></div></div>
        {!explore && <div className="quick-filters" role="group" aria-label="Quick event filters">
          <button type="button" className={quickFilter === 'today' ? 'active' : ''} aria-pressed={quickFilter === 'today'} onClick={() => chooseQuickFilter('today')}>Today</button>
          <button type="button" className={quickFilter === 'weekend' ? 'active' : ''} aria-pressed={quickFilter === 'weekend'} onClick={() => chooseQuickFilter('weekend')}>This weekend</button>
          <button type="button" className={quickFilter === 'free' ? 'active' : ''} aria-pressed={quickFilter === 'free'} onClick={() => chooseQuickFilter('free')}>Free events</button>
        </div>}
        <div className="filters-bar">
          <select aria-label="Filter by category" value={category} onChange={event => setCategory(event.target.value)}><option value="">All categories</option>{[...new Set(events.map(event => event.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)).map(value => <option key={value}>{value}</option>)}</select>
          <input aria-label="Filter by date" type="date" value={date} onChange={event => { setDate(event.target.value); setQuickFilter('') }} />
          <input aria-label="Filter by area" className="area-filter" placeholder="Area" value={area} onChange={event => setArea(event.target.value)} />
          <select aria-label="Filter by price" value={price} onChange={event => { setPrice(event.target.value); if (event.target.value) setQuickFilter('') }}><option value="">Any price</option><option value="free">Free</option><option value="paid">Paid</option></select>
          <select aria-label="Sort events" value={sort} onChange={event => setSort(event.target.value)}><option value="upcoming">Upcoming first</option><option value="recent">Recently added</option><option value="price">Price: low to high</option></select>
        </div>
        {explore ? <div className="event-grid">{visible.map(renderEvent)}</div> : <>
          <div className="event-grid featured-grid">{visible.slice(0, 4).map(renderEvent)}</div>
          {sections.map(([title, items]) => items.length > 0 && <div className="event-strip" key={title}><div className="strip-heading"><h3>{title}</h3><Link to="/events">See all ↗</Link></div><div className="strip-grid">{items.map(event => <EventCard key={`${title}-${event.id}`} event={event} saved={user?.role === 'viewer' && savedOwner === user.id && savedIds.has(event.id)} saving={savingIds.has(event.id)} onToggleSave={toggleSave} />)}</div></div>)}
        </>}
        {!loading && !visible.length && <div className="empty-events"><span>⌕</span><h3>{apiState === 'error' ? 'Events are temporarily unavailable' : events.length ? 'No events match those filters' : 'No events available yet'}</h3><p>{apiState === 'error' ? 'Please try again in a moment.' : events.length ? 'Try a different search or clear your filters to discover more in Pune.' : 'Approved events will appear here when hosts publish them.'}</p>{events.length > 0 && <button onClick={() => { setQuery(''); setCategory(''); setArea(''); setDate(''); setPrice(''); setQuickFilter('') }}>Clear filters</button>}</div>}
        {loading && <p className="source-note">Loading published events…</p>}
      </section>
      <section className="city-callout" id="about">
        <div className="city-callout-copy"><span className="section-kicker">MADE FOR THE CITY WE LOVE</span><h2>There’s always more<br />to Pune than you know.</h2><p>From a gig around the corner to a workshop you didn’t know you needed, find a reason to get out there.</p><div className="planning-links"><Link to="/plan-my-day">Plan My Day <span>↗</span></Link><Link to="/plan-my-day?plan=weekend">Plan a Weekend <span>↗</span></Link></div></div>
        <div className="city-callout-art"><img src="/images/pune-destination-landscape.avif" alt="Sunset over a green hill fort in the Sahyadris" /></div>
      </section>
    </main>
    <footer className="discover-footer"><Link className="discover-brand" to="/"><span className="brand-mark">P</span><span>Pune <b>Scenes</b></span></Link><span>Find your people. Find your Pune.</span><a href="#about">About Pune Scenes</a></footer>
  </div>
}
