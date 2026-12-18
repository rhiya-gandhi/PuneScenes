import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../controllers/AuthProvider'
import { categories, demoEvents } from '../data/demoEvents'
import NotificationBell from '../components/NotificationBell'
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
  const { user, logout } = useAuth()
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
  const [apiState, setApiState] = useState('demo')
  const [currentTime, setCurrentTime] = useState(() => Date.now())

  useEffect(() => {
    let alive = true
    axios.get(`${apiBase}/events/`, { params:{ page_size:100 } }).then(({data}) => {
      const list = Array.isArray(data) ? data : data.results
      if (alive && Array.isArray(list) && list.length) { setEvents(list.map(normalizeEvent)); setApiState('live') }
      else if (alive) setApiState(import.meta.env.DEV ? 'demo' : 'live')
    }).catch(() => { if (alive) setApiState(import.meta.env.DEV ? 'demo' : 'live') }).finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])
  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 60000)
    return () => window.clearInterval(timer)
  }, [])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const source = events.length ? events : (import.meta.env.DEV ? demoEvents : [])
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
    <header className="discover-nav"><Link className="discover-brand" to="/"><span className="brand-mark">P</span><span>Pune <b>Scenes</b></span></Link><button className="location-pill" aria-label="Location Pune">⌖ <span>Pune</span>⌄</button><form className="nav-search" onSubmit={e=>{e.preventDefault();navigate(`/events?q=${encodeURIComponent(query)}`)}}><span>⌕</span><input aria-label="Search events" placeholder="Search events, activities, experiences" value={query} onChange={e=>setQuery(e.target.value)}/><button aria-label="Submit search">Search</button></form><nav className="nav-links"><Link to="/">Home</Link><Link to="/events">Explore</Link><a href="#categories">Categories</a><a href="#about">About</a></nav><div className="nav-auth">{user ? <>{user.role === 'host' && <Link className="host-quick-link" to="/dashboard/host?panel=add">Add event</Link>}<NotificationBell /><details className="profile-menu"><summary className="profile-trigger">My Profile <span aria-hidden="true">⌄</span></summary><div className="profile-menu-panel"><span className="profile-menu-email">{user.email}</span><Link to={`/dashboard/${user.role}`}>My Account</Link><button type="button" onClick={handleLogout}>Log out</button></div></details></> : <><Link className="nav-login" to={`/login?next=${encodeURIComponent(window.location.pathname)}`}>Log in</Link><Link className="nav-register" to="/register">Sign up</Link></>}</div></header>
    <main>
      {!explore && <section className="discovery-hero"><div className="hero-text"><span className="hero-kicker">YOUR CITY, YOUR SCENE</span><h1>Discover what’s<br/><em>happening in Pune.</em></h1><p>Find the live music, little-known workshops and big nights out that make this city yours.</p><form className="hero-search" onSubmit={e=>{e.preventDefault();navigate(`/events?q=${encodeURIComponent(query)}`)}}><span>⌕</span><input placeholder="What are you in the mood for?" value={query} onChange={e=>setQuery(e.target.value)}/><button>Explore events</button></form><div className="hero-proof"><span>✦ Curated for Pune</span><span>◷ Your next plan is here</span></div></div><div className="hero-art"><div className="hero-photo"></div><div className="hero-note"><span>THE CITY IS YOURS</span><b>Make a<br/>night of it.</b><small>Find your next Pune moment ↗</small></div><span className="hero-spark">✳</span><span className="hero-orbit">PUNE · PEOPLE · PLANS ·</span></div></section>}
      <section className="category-section" id="categories"><div className="section-heading"><div><span className="section-kicker">FIND YOUR KIND OF FUN</span><h2>What are you into?</h2></div><Link to="/events">All categories ↗</Link></div><div className="category-row">{categories.map(([label,icon],i)=><button className={`category-tile cat-${i}`} key={label} onClick={()=>chooseCategory(category===label?'':label)} aria-pressed={category===label}><span>{icon}</span><b>{label}</b></button>)}</div></section>
      <section className="events-area" id="events"><div className="section-heading"><div><span className="section-kicker">A GOOD PLACE TO START</span><h2>{explore?'Explore events':'Events worth stepping out for'}</h2></div><span className="demo-label">{apiState==='live'?'PUNE PICKS':'PREVIEW · SAMPLE EVENTS'}</span></div>
        <div className="filters-bar"><label className="filter-search"><span>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search event, venue or area" /></label><select aria-label="Filter by category" value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{categories.map(([c])=><option key={c}>{c}</option>)}</select><input aria-label="Filter by date" type="date" value={date} onChange={e=>setDate(e.target.value)}/><input aria-label="Filter by area" className="area-filter" placeholder="Area" value={area} onChange={e=>setArea(e.target.value)}/><select aria-label="Filter by price" value={price} onChange={e=>setPrice(e.target.value)}><option value="">Any price</option><option value="free">Free</option><option value="paid">Paid</option></select><select aria-label="Sort events" value={sort} onChange={e=>setSort(e.target.value)}><option value="upcoming">Upcoming first</option><option value="recent">Recently added</option><option value="price">Price: low to high</option></select></div>
        {explore ? <div className="event-grid">{visible.map(e=><EventCard event={e} key={e.id}/>)}</div> : <><div className="event-grid featured-grid">{visible.slice(0,4).map(e=><EventCard event={e} key={e.id}/>)}</div>{sections.map(([title,items])=>items.length>0&&<div className="event-strip" key={title}><div className="strip-heading"><h3>{title}</h3><Link to="/events">See all ↗</Link></div><div className="strip-grid">{items.map(e=><EventCard event={e} key={`${title}-${e.id}`}/>)}</div></div>)}</>}
        {!visible.length && <div className="empty-events"><span>⌕</span><h3>No events match those filters</h3><p>Try a different search or clear your filters to discover more in Pune.</p><button onClick={()=>{setQuery('');setCategory('');setArea('');setDate('');setPrice('')}}>Clear filters</button></div>}
        {loading && <p className="source-note">Loading published events…</p>}
      </section>
      <section className="city-callout" id="about"><div><span className="section-kicker">MADE FOR THE CITY WE LOVE</span><h2>There’s always more<br/>to Pune than you know.</h2><p>From a gig around the corner to a workshop you didn’t know you needed, find a reason to get out there.</p><Link to="/events" className="callout-button">Find your next plan ↗</Link></div><div className="callout-stamp">PUNE<br/><span>✳</span><br/>SCENES</div></section>
    </main><footer className="discover-footer"><Link className="discover-brand" to="/"><span className="brand-mark">P</span><span>Pune <b>Scenes</b></span></Link><span>Find your people. Find your Pune.</span><a href="#about">About Pune Scenes</a></footer>
  </div>
}
