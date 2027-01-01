export default function ClockBadge({ className = '', label = 'Loading' }) {
  return <span className={`clock-badge${className ? ` ${className}` : ''}`} role="img" aria-label={label}><i className="clock-hand clock-hand-hour" /><i className="clock-hand clock-hand-minute" /></span>
}
