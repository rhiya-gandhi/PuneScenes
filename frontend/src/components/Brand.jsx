import { Link } from 'react-router-dom'
import ClockBadge from './theme/ClockBadge'

export default function Brand() {
  return (
    <Link className="brand" to="/" aria-label="PuneScene home">
      <ClockBadge className="brand-clock" label="PuneScene" />
      <span>PuneScene</span>
    </Link>
  )
}
