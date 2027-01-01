import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../controllers/useAuth'
import AppHeader from '../components/AppHeader'
import { useToast } from '../components/useToast'
import { authApi, getApiError } from '../models/authApi'
import { unregisterPushNotifications } from '../models/firebaseMessaging'
import heroSlides from '../data/heroSlides'
import { puneImage } from '../data/puneImages'
import CategoryIcon from '../components/CategoryIcon'
import ClockBadge from '../components/theme/ClockBadge'
const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/').replace(/accounts\/?$/, '').replace(/\/$/, '')
const normalizeEvent = event => ({ ...event, date: event.date || event.starts_at, image: event.image || event.poster || '', price: Number(event.price || 0), area: event.area || '' })
const money = price => price === 0 ? 'Free' : `₹${price}`
const shortDate = value => new Date(value).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
const moods = [
  { id: 'music', label: 'Live music', symbol: '♫', detail: 'Gigs, concerts and live sets' },
  { id: 'creative', label: 'Creative workshops', symbol: '✳', detail: 'Make, learn and try something' },
  { id: 'outdoors', label: 'Outdoors', symbol: '↟', detail: 'Fresh air and active plans' },
  { id: 'new', label: 'Something new', symbol: '✦', detail: 'Discover a different scene' },
]

function moodMatches(event, mood) {
  const text = `${event.category || ''} ${event.title || ''} ${event.description || ''}`.toLowerCase()
  const groups = [
    /music|concert|gig|live set|dj|band/,
    /workshop|creative|art|craft|learn|class|pottery/,
    /outdoor|trek|hike|camp|nature|walk|sport|cycling/,
  ]
  if (mood === 'music') return groups[0].test(text)
  if (mood === 'creative') return groups[1].test(text)
  if (mood === 'outdoors') return groups[2].test(text)
  return !groups.some(pattern => pattern.test(text))
}

function EventCard({ event, saved, saving, onToggleSave }) {
  const [previewOpen, setPreviewOpen] = useState(false)
  const previewId = `event-preview-${useId()}`
  return <article className="discover-card">
    <Link className="discover-image" to={`/events/${event.id}`} style={event.image ? { backgroundImage: `url("${event.image}")` } : undefined} aria-label={`View ${event.title}`}>
      {!event.image && <span className="poster-fallback">{event.title}</span>}
      {event.tag && <span className="event-tag">{event.tag}</span>}
    </Link>
    <div className="discover-card-copy">
      <span className="card-category"><CategoryIcon category={event.category} />{event.category}</span>
      <h3><Link to={`/events/${event.id}`}>{event.title}</Link></h3>
      <p className="card-date">{shortDate(event.date)} · {new Date(event.date).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</p>
      <p className="card-venue">{event.venue}{event.area ? ` · ${event.area}` : ''}</p>
      <div className="card-footer"><span className="card-price">{money(event.price)}</span><div className="card-actions"><button type="button" className="quick-preview-button" aria-expanded={previewOpen} aria-controls={previewId} onClick={() => setPreviewOpen(open => !open)}>{previewOpen ? 'Close preview' : 'Quick preview'}</button><button type="button" className={`save-event${saved ? ' is-saved' : ''}`} aria-pressed={saved} aria-label={saved ? `Remove ${event.title} from saved events` : `Save ${event.title}`} disabled={saving} onClick={() => onToggleSave(event)}>{saving ? 'Saving…' : saved ? '♥ Saved' : '♡ Save'}</button></div></div>
      {previewOpen && <div className="event-card-preview" id={previewId}><p>{event.description || 'Event details are available on the event page.'}</p><Link to={`/events/${event.id}`}>View event details ↗</Link></div>}
    </div>
  </article>
}

function Reveal({ children, className = '' }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window))
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return undefined
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect() }
    }, { threshold: 0.08 })
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return <div ref={ref} className={`section-reveal${className ? ` ${className}` : ''}`} data-visible={visible}>{children}</div>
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
  const [heroPaused, setHeroPaused] = useState(false)
  const [heroParallax, setHeroParallax] = useState({ x: 0, y: 0 })
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [mood, setMood] = useState('')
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
    if (explore || prefersReducedMotion) return undefined
    const timer = window.setInterval(() => {
      if (!heroPaused && document.visibilityState === 'visible') setHeroSlide(current => (current + 1) % heroSlides.length)
    }, 6000)
    return () => window.clearInterval(timer)
  }, [explore, prefersReducedMotion, heroPaused])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return events.filter(event => (!q || [event.title, event.category, event.venue, event.area, event.description].some(value => String(value || '').toLowerCase().includes(q)))
      && (!category || event.category === category)
      && (!area || String(event.area || '').toLowerCase().includes(area.toLowerCase()))
      && (!price || (price === 'free' ? Number(event.price) === 0 : Number(event.price) > 0))
      && (!mood || moodMatches(event, mood))
      && (quickFilter !== 'free' || Number(event.price) === 0)
      && (quickFilter !== 'today' || localDay(event.date) === localDay(currentTime))
      && (quickFilter !== 'weekend' || isThisWeekend(event.date, new Date(currentTime)))
      && (!date || localDay(event.date) === date))
      .sort((a, b) => sort === 'price' ? Number(a.price) - Number(b.price) : sort === 'recent' ? new Date(b.created_at || b.date) - new Date(a.created_at || a.date) : new Date(a.date) - new Date(b.date))
  }, [events, query, category, area, price, date, sort, quickFilter, currentTime, mood])

  const sections = [['Trending in Pune', visible.slice(0, 4)], ['This Weekend', visible.filter(event => Math.ceil((new Date(event.date) - currentTime) / 86400000) <= 7).slice(0, 4)], ['Free Events', visible.filter(event => Number(event.price) === 0).slice(0, 4)], ['Workshops & Learning', visible.filter(event => /workshop|learning/i.test(event.category)).slice(0, 4)], ['College Events', visible.filter(event => /college/i.test(event.category)).slice(0, 4)]]
  const neighborhoods = [...new Set(events.map(event => event.area.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b))
  const neighborhoodPreview = area ? events.filter(event => event.area.toLowerCase().includes(area.toLowerCase())).slice(0, 3) : []
  const tonightEvents = events.filter(event => localDay(event.date) === localDay(currentTime) && new Date(event.date).getTime() > currentTime && new Date(event.date).getHours() >= 17).sort((a, b) => new Date(a.date) - new Date(b.date)).slice(0, 3)

  function chooseCategory(value) { setCategory(value); navigate(`/events${value ? `?category=${encodeURIComponent(value)}` : ''}`, { replace: true }) }
  function chooseHeroSlide(slide) {
    const available = [...new Set(events.map(event => event.category).filter(Boolean))]
    const match = available.find(value => value.toLowerCase().includes(slide.ctaCategory.toLowerCase()))
    setCategory(match || '')
    setQuery(match ? '' : slide.place)
    setArea('')
    setDate('')
    setPrice('')
    setQuickFilter('')
    document.getElementById('events')?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' })
  }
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
  function moveHeroParallax(event) {
    if (prefersReducedMotion || event.pointerType !== 'mouse' || !window.matchMedia('(min-width: 761px)').matches) return
    const bounds = event.currentTarget.getBoundingClientRect()
    setHeroParallax({ x: ((event.clientX - bounds.left) / bounds.width - 0.5) * 7, y: ((event.clientY - bounds.top) / bounds.height - 0.5) * 7 })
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
        <div className="hero-art" onMouseEnter={() => setHeroPaused(true)} onMouseLeave={() => setHeroPaused(false)} onFocus={() => setHeroPaused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setHeroPaused(false) }} onPointerMove={moveHeroParallax} onPointerLeave={() => setHeroParallax({ x: 0, y: 0 })} style={{ transform: `translate3d(${heroParallax.x}px, ${heroParallax.y}px, 0)` }} onTouchStart={event => { heroTouchStart.current = event.touches[0].clientX }} onTouchEnd={finishHeroSwipe}>
          <div className="hero-photo hero-carousel" aria-label="Pune places and events">
            {heroSlides.map((slide, index) => <div className={`hero-slide${index === heroSlide ? ' is-active' : ''}`} key={slide.key} aria-hidden={heroSlide !== index}><img src={slide.src} alt={slide.alt} loading={index === 0 ? 'eager' : 'lazy'} fetchPriority={index === 0 ? 'high' : 'auto'} decoding="async" /></div>)}
          </div>
          <div className="hero-copy-stack">
            {heroSlides.map((slide, index) => <div className={`hero-text${index === heroSlide ? ' is-active' : ''}`} key={`copy-${slide.key}`} aria-hidden={index !== heroSlide} inert={index !== heroSlide}>
              <h1>{slide.quote}</h1>{slide.subquote && <p>{slide.subquote}</p>}
              <button type="button" className="hero-primary" onClick={() => chooseHeroSlide(slide)}>{slide.ctaLabel}</button>
            </div>)}
          </div>
          <div className="hero-carousel-controls" role="group" aria-label="Pune image slides">
            <button className="hero-slide-arrow" type="button" onClick={() => scrollHero(-1)} aria-label="Previous Pune image">‹</button>
            {heroSlides.map((slide, index) => <button key={slide.key} className={`hero-slide-indicator${heroSlide === index ? ' active' : ''}`} type="button" aria-label={`Show ${slide.place} image`} aria-current={heroSlide === index ? 'true' : undefined} onClick={() => setHeroSlide(index)} />)}
            <button className="hero-slide-arrow" type="button" onClick={() => scrollHero(1)} aria-label="Next Pune image">›</button>
          </div>
        </div>
      </section>}
      {!explore && <section className="place-section" aria-labelledby="place-title"><div className="section-heading"><div><span className="section-kicker">PUNE, BY PLACE</span><h2 id="place-title">Explore Pune by place</h2></div></div><div className="place-cards">{['temple', 'heritage', 'cafes', 'flea-market', 'river'].map(key => { const image = puneImage(key); return <button key={key} type="button" className="place-card" onClick={() => { const match = [...new Set(events.map(event => event.category).filter(Boolean))].find(value => value.toLowerCase().includes(image.place.toLowerCase())); setCategory(match || ''); setQuery(match ? '' : image.place); setArea(''); setDate(''); setPrice(''); setQuickFilter(''); document.getElementById('events')?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' }) }}><span className="place-card-image"><img src={image.src} alt={image.alt} loading="lazy" decoding="async" /></span><span>{image.place}</span></button> })}</div></section>}
      {!explore && <Reveal><section className="vibe-section" aria-labelledby="vibe-title">
        <div className="vibe-heading"><div><span className="section-kicker">PICK YOUR PUNE</span><h2 id="vibe-title">What’s your vibe?</h2></div>{mood && <button type="button" className="vibe-reset" onClick={() => setMood('')}>Clear vibe</button>}</div>
        <div className="vibe-options" role="group" aria-label="Filter events by mood">
          {moods.map(option => <button type="button" key={option.id} className={`vibe-tile${mood === option.id ? ' active' : ''}`} aria-pressed={mood === option.id} onClick={() => setMood(current => current === option.id ? '' : option.id)}><span className="vibe-symbol" aria-hidden="true"><CategoryIcon category={option.label} active={mood === option.id} /></span><span className="vibe-label">{option.label}</span><span className="vibe-detail">{option.detail}</span></button>)}
        </div>
      </section></Reveal>}
      {!explore && <Reveal><section className="neighborhood-section" aria-labelledby="neighborhood-title">
        <div className="neighborhood-heading"><div><span className="section-kicker">FIND YOUR CORNER</span><h2 id="neighborhood-title">Explore Pune by neighborhood</h2></div>{area && <button type="button" className="vibe-reset" onClick={() => setArea('')}>Clear area</button>}</div>
        {neighborhoods.length ? <div className="neighborhood-options" role="group" aria-label="Choose a neighborhood">{neighborhoods.map(name => { const count = events.filter(event => event.area === name).length; return <button type="button" key={name} className={`neighborhood-chip${area === name ? ' active' : ''}`} aria-pressed={area === name} onClick={() => setArea(current => current === name ? '' : name)}>{name}<span>{count} {count === 1 ? 'event' : 'events'}</span></button> })}</div> : <p className="neighborhood-empty">Neighborhood information is not available for the current events yet.</p>}
        {area && <div className="neighborhood-preview" aria-live="polite"><h3>In {area}</h3>{neighborhoodPreview.length ? <ul>{neighborhoodPreview.map(event => <li key={event.id}><Link to={`/events/${event.id}`}>{event.title}</Link><span>{shortDate(event.date)} · {event.venue}</span></li>)}</ul> : <p>No matching listings for this area yet.</p>}</div>}
      </section></Reveal>}
      <Reveal><section className="events-area" id="events">
        <div className="section-heading"><div><span className="section-kicker">A GOOD PLACE TO START</span><h2>{explore ? 'Explore events' : 'Events worth stepping out for'}</h2></div></div>
        {!explore && <div className="quick-filters" role="group" aria-label="Quick event filters">
          <button type="button" className={quickFilter === 'today' ? 'active' : ''} aria-pressed={quickFilter === 'today'} onClick={() => chooseQuickFilter('today')}>Today</button>
          <button type="button" className={quickFilter === 'weekend' ? 'active' : ''} aria-pressed={quickFilter === 'weekend'} onClick={() => chooseQuickFilter('weekend')}>This weekend</button>
          <button type="button" className={quickFilter === 'free' ? 'active' : ''} aria-pressed={quickFilter === 'free'} onClick={() => chooseQuickFilter('free')}>Free events</button>
        </div>}
        <div className="filters-bar">
          <div className="filter-category"><CategoryIcon category={category || 'Other'} /><select aria-label="Filter by category" value={category} onChange={event => setCategory(event.target.value)}><option value="">All categories</option>{[...new Set(events.map(event => event.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)).map(value => <option key={value}>{value}</option>)}</select></div>
          <input aria-label="Filter by date" type="date" value={date} onChange={event => { setDate(event.target.value); setQuickFilter('') }} />
          <input aria-label="Filter by area" className="area-filter" placeholder="Area" value={area} onChange={event => setArea(event.target.value)} />
          <select aria-label="Filter by price" value={price} onChange={event => { setPrice(event.target.value); if (event.target.value) setQuickFilter('') }}><option value="">Any price</option><option value="free">Free</option><option value="paid">Paid</option></select>
          <select aria-label="Sort events" value={sort} onChange={event => setSort(event.target.value)}><option value="upcoming">Upcoming first</option><option value="recent">Recently added</option><option value="price">Price: low to high</option></select>
        </div>
        {explore ? <div className="event-grid">{visible.map(renderEvent)}</div> : <>
          <div className="event-grid featured-grid">{visible.slice(0, 4).map(renderEvent)}</div>
          {sections.map(([title, items]) => items.length > 0 && <div className="event-strip" key={title}><div className="strip-heading"><h3>{title}</h3><Link to="/events">See all ↗</Link></div><div className="strip-grid">{items.map(event => <EventCard key={`${title}-${event.id}`} event={event} saved={user?.role === 'viewer' && savedOwner === user.id && savedIds.has(event.id)} saving={savingIds.has(event.id)} onToggleSave={toggleSave} />)}</div></div>)}
        </>}
        {!loading && !visible.length && <div className="empty-events"><img className="empty-place-image" src={puneImage('river').src} alt={puneImage('river').alt} loading="lazy" /><h3>{apiState === 'error' ? 'Events are temporarily unavailable' : events.length ? 'No events match those filters' : 'No events available yet'}</h3><p>{apiState === 'error' ? 'Please try again in a moment.' : events.length ? 'Try a different vibe or clear your filters to discover more in Pune.' : 'Approved events will appear here when hosts publish them.'}</p>{events.length > 0 && <button onClick={() => { setQuery(''); setCategory(''); setArea(''); setDate(''); setPrice(''); setQuickFilter(''); setMood('') }}>Clear filters</button>}</div>}
        {loading && <p className="source-note loading-clock"><ClockBadge label="Loading events" />Loading published events…</p>}
      </section></Reveal>
      {!explore && <Reveal><section className="tonight-section" aria-labelledby="tonight-title"><div className="tonight-heading"><div><span className="section-kicker">MAKE TONIGHT COUNT</span><h2 id="tonight-title">Tonight in Pune</h2></div><Link to="/events">Explore all events ↗</Link></div>{tonightEvents.length ? <div className="tonight-list">{tonightEvents.map(event => <article key={event.id}><time>{new Date(event.date).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</time><div><h3><Link to={`/events/${event.id}`}>{event.title}</Link></h3><p>{event.venue}{event.area ? ` · ${event.area}` : ''}</p></div><span>{money(event.price)}</span></article>)}</div> : <p className="tonight-empty">No upcoming listings for tonight yet. Check the full event list for what’s coming up.</p>}</section></Reveal>}
      <section className="city-callout" id="about">
        <div className="city-callout-copy"><span className="section-kicker">MADE FOR THE CITY WE LOVE</span><h2>There’s always more<br />to Pune than you know.</h2><p>From a gig around the corner to a workshop you didn’t know you needed, find a reason to get out there.</p><div className="planning-links"><Link to="/plan-my-day">Plan My Day <span>↗</span></Link><Link to="/plan-my-day?plan=weekend">Plan a Weekend <span>↗</span></Link></div></div>
        <div className="city-callout-art"><img src={puneImage('river').src} alt={puneImage('river').alt} loading="lazy" /></div>
      </section>
    </main>
    <footer className="discover-footer"><img className="footer-skyline" src={puneImage('skyline').src} alt={puneImage('skyline').alt} loading="lazy" /><div className="footer-content"><Link className="discover-brand" to="/"><ClockBadge className="brand-clock" label="PuneScene home" /><span>PuneScene</span></Link><span>Find your people. Find your Pune.</span><a href="#about">About PuneScene</a></div></footer>
  </div>
}
