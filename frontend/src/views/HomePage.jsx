import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../controllers/useAuth'
import AppHeader from '../components/AppHeader'
import { unregisterPushNotifications } from '../models/firebaseMessaging'

const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/').replace(/accounts\/?$/, '').replace(/\/$/, '')
const normalizeEvent = event => ({...event,date:event.date||event.starts_at,image:event.image||event.poster||'',price:Number(event.price||0),area:event.area||'Pune'})
const money = (price) => price === 0 ? 'Free' : `₹${price}`
const shortDate = (value) => new Date(value).toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'short' })

function EventCard({ event }) {
  return <article className="discover-card">
    <Link className="discover-image" to={`/events/${event.id}`} style={{ backgroundImage:`url("${event.image}")` }} aria-label={`View ${event.title}`}>
      {event.tag && <span className="event-tag">{event.tag}</span>}
      <span className="card-price">{money(event.price)}</span>
    </Link>
    <div className="discover-card-copy"><span className="card-category">{event.category}</span><h3><Link to={`/events/${event.id}`}>{event.title}</Link></h3><p>{shortDate(event.date)} · {new Date(event.date).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'})}</p><p className="card-venue">⌖ {event.venue}, {event.area}</p></div>
  </article>
}

export default function HomePage({ explore = false }) {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [events, setEvents] = useState([])
  const [query, setQuery] = useState(params.get('q') || '')
  const [category, setCategory] = useState(params.get('category') || '')
  const [area, setArea] = useState('')
  const [price, setPrice] = useState('')
  const [sort, setSort] = useState('upcoming')
  const [date, setDate] = useState('')
  const [loading, setLoading] = useState(true)
  const [apiState, setApiState] = useState('loading')
  const [currentTime, setCurrentTime] = useState(() => Date.now())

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

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const source = events
    return source.filter((e) => (!q || [e.title,e.category,e.venue,e.area,e.description].some((v)=>String(v||'').toLowerCase().includes(q)))
      && (!category || e.category === category) && (!area || String(e.area||'').toLowerCase().includes(area.toLowerCase()))
      && (!price || (price === 'free' ? Number(e.price) === 0 : Number(e.price) > 0))
      && (!date || new Date(e.date).toISOString().slice(0,10) === date))
      .sort((a,b)=> sort === 'price' ? Number(a.price)-Number(b.price) : sort === 'recent' ? new Date(b.created_at||b.date)-new Date(a.created_at||a.date) : new Date(a.date)-new Date(b.date))
  },[events,query,category,area,price,date,sort])

  const sections = [['Trending in Pune',visible.slice(0,4)],['This Weekend',visible.filter(e=>Math.ceil((new Date(e.date)-currentTime)/86400000)<=7).slice(0,4)],['Free Events',visible.filter(e=>Number(e.price)===0).slice(0,4)],['Workshops & Learning',visible.filter(e=>/workshop|learning/i.test(e.category)).slice(0,4)],['College Events',visible.filter(e=>/college/i.test(e.category)).slice(0,4)]]
  function chooseCategory(value) { setCategory(value); navigate(`/events${value ? `?category=${encodeURIComponent(value)}` : ''}`, {replace:true}) }
  async function handleLogout() {
    try {
      await unregisterPushNotifications()
    } catch (error) {
      console.warn('Could not unregister this browser from push notifications.', error)
    }
    try {
      await logout()
    } catch {
      // Continue to the login page if the server cannot confirm logout.
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return <div className="discover-page">
    <AppHeader query={query} onQueryChange={setQuery} category={category} categoryOptions={[...new Set(events.map(event => event.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b))} onCategoryChange={chooseCategory} date={date} onDateChange={setDate} price={price} onPriceChange={setPrice} onLogout={handleLogout} />
    <main>
      {!explore && <section className="discovery-hero"><div className="hero-text"><span className="hero-kicker">YOUR CITY, YOUR SCENE</span><h1>Discover what’s<br/><em>happening in Pune.</em></h1><p>Find the live music, little-known workshops and big nights out that make this city yours.</p><div className="hero-proof"><span>✦ Curated for Pune</span><span>◷ Your next plan is here</span></div></div><div className="hero-art"><div className="hero-photo"></div><div className="hero-note"><span>THE CITY IS YOURS</span><b>Make a<br/>night of it.</b><small>Find your next Pune moment ↗</small></div><span className="hero-spark">✳</span><span className="hero-orbit">PUNE · PEOPLE · PLANS ·</span></div></section>}
      <section className="events-area" id="events"><div className="section-heading"><div><span className="section-kicker">A GOOD PLACE TO START</span><h2>{explore?'Explore events':'Events worth stepping out for'}</h2></div></div>
        <div className="filters-bar"><select aria-label="Filter by category" value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{[...new Set(events.map(event => event.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b)).map(c=><option key={c}>{c}</option>)}</select><input aria-label="Filter by date" type="date" value={date} onChange={e=>setDate(e.target.value)}/><input aria-label="Filter by area" className="area-filter" placeholder="Area" value={area} onChange={e=>setArea(e.target.value)}/><select aria-label="Filter by price" value={price} onChange={e=>setPrice(e.target.value)}><option value="">Any price</option><option value="free">Free</option><option value="paid">Paid</option></select><select aria-label="Sort events" value={sort} onChange={e=>setSort(e.target.value)}><option value="upcoming">Upcoming first</option><option value="recent">Recently added</option><option value="price">Price: low to high</option></select></div>
        {explore ? <div className="event-grid">{visible.map(e=><EventCard event={e} key={e.id}/>)}</div> : <><div className="event-grid featured-grid">{visible.slice(0,4).map(e=><EventCard event={e} key={e.id}/>)}</div>{sections.map(([title,items])=>items.length>0&&<div className="event-strip" key={title}><div className="strip-heading"><h3>{title}</h3><Link to="/events">See all ↗</Link></div><div className="strip-grid">{items.map(e=><EventCard event={e} key={`${title}-${e.id}`}/>)}</div></div>)}</>}
        {!loading && !visible.length && <div className="empty-events"><span>⌕</span><h3>{apiState==='error'?'Events are temporarily unavailable':events.length?'No events match those filters':'No events available yet'}</h3><p>{apiState==='error'?'Please try again in a moment.':events.length?'Try a different search or clear your filters to discover more in Pune.':'Approved events will appear here when hosts publish them.'}</p>{events.length>0&&<button onClick={()=>{setQuery('');setCategory('');setArea('');setDate('');setPrice('')}}>Clear filters</button>}</div>}
        {loading && <p className="source-note">Loading published events…</p>}
      </section>
      <section className="city-callout" id="about"><div><span className="section-kicker">MADE FOR THE CITY WE LOVE</span><h2>There’s always more<br/>to Pune than you know.</h2><p>From a gig around the corner to a workshop you didn’t know you needed, find a reason to get out there.</p><div className="planning-links"><Link to="/plan-my-day">Plan My Day <span>↗</span></Link><Link to="/plan-my-day?plan=weekend">Plan a Weekend <span>↗</span></Link></div></div><div className="callout-stamp">PUNE<br/><span>✳</span><br/>SCENES</div></section>
    </main><footer className="discover-footer"><Link className="discover-brand" to="/"><span className="brand-mark">P</span><span>Pune <b>Scenes</b></span></Link><span>Find your people. Find your Pune.</span><a href="#about">About Pune Scenes</a></footer>
  </div>
}
