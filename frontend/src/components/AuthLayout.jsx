import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import Brand from './Brand'
import { puneImage } from '../data/puneImages'

const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/').replace(/accounts\/?$/, '').replace(/\/$/, '')

function localDay(value) {
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function LoginSpotlight({ events, now }) {
  const spotlight = useMemo(() => {
    const upcoming = events
      .map(event => ({ ...event, spotlightDate: new Date(event.date || event.starts_at) }))
      .filter(event => Number.isFinite(event.spotlightDate.getTime()) && event.spotlightDate > now)
      .sort((a, b) => a.spotlightDate - b.spotlightDate)
    const tonight = upcoming.find(event => localDay(event.spotlightDate) === localDay(now) && event.spotlightDate.getHours() >= 17)
    return tonight ? { event: tonight, tonight: true } : { event: upcoming[0], tonight: false }
  }, [events, now])

  if (!spotlight?.event) return null

  const { event, tonight } = spotlight
  const poster = event.image || event.poster
  const date = event.spotlightDate
  const eventDate = date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
  const eventTime = date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })

  return (
    <Link className="login-spotlight" to={`/events/${event.id}`} aria-label={`${tonight ? 'Tonight in Pune' : `Next up, ${eventDate}`}: ${event.title}, ${eventTime}, ${event.venue}`}>
      {poster && <img className="login-spotlight-poster" src={poster} alt={`${event.title} poster`} />}
      <span className="login-spotlight-copy">
        <span className="login-spotlight-kicker">{tonight ? 'Tonight in Pune' : `Next up · ${eventDate}`}</span>
        <strong>{event.title}</strong>
        <span className="login-spotlight-details">{eventTime} · {event.venue}</span>
      </span>
      <span className="login-spotlight-arrow" aria-hidden="true">↗</span>
    </Link>
  )
}

export default function AuthLayout({ children, mode }) {
  const isRegister = mode === 'register'
  const isLogin = mode === 'login'
  const hasArtworkPanel = isLogin || isRegister
  const artwork = isLogin ? puneImage('house').src : puneImage('cafes').src
  const storyRef = useRef(null)
  const [events, setEvents] = useState([])
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    if (!isLogin) return undefined
    let active = true
    async function loadEvents() {
      try {
        let url = `${apiBase}/events/`
        const list = []
        while (url && list.length < 5000) {
          const { data } = await axios.get(url, { params: url.endsWith('/events/') ? { page_size: 100 } : undefined })
          if (Array.isArray(data)) {
            list.push(...data)
            break
          }
          list.push(...(Array.isArray(data.results) ? data.results : []))
          url = data.next || ''
        }
        if (active) setEvents(list.map(event => ({ ...event, date: event.date || event.starts_at })))
      } catch {
        if (active) setEvents([])
      }
    }
    loadEvents()
    const clock = window.setInterval(() => setNow(new Date()), 60000)
    return () => {
      active = false
      window.clearInterval(clock)
    }
  }, [isLogin])

  useEffect(() => {
    if (!hasArtworkPanel) return undefined
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!finePointer.matches || navigator.maxTouchPoints > 0 || reducedMotion.matches) return undefined

    const section = storyRef.current
    if (!section) return undefined
    function move(event) {
      const bounds = section.getBoundingClientRect()
      const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * -10
      const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * -8
      section.style.setProperty('--parallax-x', `${x.toFixed(1)}px`)
      section.style.setProperty('--parallax-y', `${y.toFixed(1)}px`)
    }
    function reset() {
      section.style.setProperty('--parallax-x', '0px')
      section.style.setProperty('--parallax-y', '0px')
    }
    section.addEventListener('pointermove', move)
    section.addEventListener('pointerleave', reset)
    return () => {
      section.removeEventListener('pointermove', move)
      section.removeEventListener('pointerleave', reset)
      reset()
    }
  }, [hasArtworkPanel])

  return (
    <main className={`auth-page${hasArtworkPanel ? ' auth-page--artwork' : ''}`}>
      <section ref={storyRef} className="auth-story" aria-label={hasArtworkPanel ? 'PuneScene artwork and upcoming Pune event' : 'PuneScene introduction'}>
        {hasArtworkPanel && <img className="login-artwork" src={artwork} alt={isLogin ? puneImage('house').alt : puneImage('cafes').alt} fetchPriority="high" />}
        {hasArtworkPanel ? <div className="auth-image-brand"><Brand /></div> : <Brand />}
        {hasArtworkPanel && <div className="auth-quote-card"><p>Your city, your events.</p></div>}
        {!hasArtworkPanel && <>
          <div className="story-copy">
            <span className="eyebrow">Made for Pune</span>
            <h1>{isRegister ? 'Find your people. Make a scene.' : 'The city is better when you go out.'}</h1>
            <p>Discover the experiences, gatherings and local communities that make Pune feel like home.</p>
          </div>
          <div className="story-notes" aria-label="Account types">
            <span className="story-chip">For curious locals</span>
            <span className="story-chip">For event hosts</span>
            <span className="story-chip">Built around Pune</span>
          </div>
        </>}
        {isLogin && <LoginSpotlight events={events} now={now} />}
      </section>
      <section className="auth-main">{children}</section>
    </main>
  )
}
