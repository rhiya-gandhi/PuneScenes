import { Link } from 'react-router-dom'
import { puneImage } from '../data/puneImages'

export default function NotFoundPage() {
  return <main className="not-found-page">
    <Link className="not-found-brand" to="/">PuneScene</Link>
    <img src={puneImage('house').src} alt={puneImage('house').alt} fetchPriority="high" />
    <p className="eyebrow">404 · THIS LANE ENDS HERE</p>
    <h1>We couldn’t find that page.</h1>
    <p>Head back to PuneScene and find another plan.</p>
    <Link className="callout-button" to="/">Back to PuneScene</Link>
  </main>
}
