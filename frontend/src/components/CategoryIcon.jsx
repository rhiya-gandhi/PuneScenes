const iconMatchers = [
  [/^for you$/i, 'sparkle'], [/free/i, 'ticket'], [/^today$/i, 'sun'], [/weekend/i, 'calendar-star'],
  [/plan my day/i, 'route'], [/my itinerary/i, 'list'], [/music|concert|gig/i, 'music'],
  [/comedy/i, 'mic'], [/sport|fitness/i, 'shoe'], [/workshop|learning/i, 'brush'],
  [/festival|cultural/i, 'lamp'], [/food|drink|cafe|market/i, 'cup'], [/art|exhibition/i, 'palette'],
  [/nightlife|night/i, 'moon'], [/trek|outdoor|hill/i, 'mountain'], [/kids|family/i, 'balloon'],
]

const iconPaths = {
  sparkle: <><path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z"/><path d="m19 14 .8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14Z"/></>,
  ticket: <><path d="M4 7a2 2 0 0 0 0 4v3a2 2 0 0 0 0 4h16a2 2 0 0 0 0-4v-3a2 2 0 0 0 0-4H4Z"/><path d="M13 7v2m0 3v2m0 3v1"/></>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>,
  'calendar-star': <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-9 3 1 2 2.3.3-1.7 1.6.4 2.3L12 18l-2 1.2.4-2.3-1.7-1.6L11 15l1-2Z"/></>,
  route: <><path d="M5 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm14 12a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM7 6h4a3 3 0 0 1 3 3v6a3 3 0 0 0 3 3m-8-7h4"/></>,
  list: <><path d="M7 4h13v17H7zM4 7h1m-1 4h1m-1 4h1m5-7h7m-7 4h7m-7 4h5"/></>,
  music: <><path d="M10 18V5l10-2v13"/><circle cx="7" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></>,
  mic: <><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v3m-4 0h8"/></>,
  shoe: <><path d="M4 15c3 0 4-2 5-6l3 3c2 2 4 2 6 2 2 0 3 1 3 3v2H4c-2 0-2-4 0-4Z"/><path d="m10 11 2-1m1 3 2-1"/></>,
  brush: <><path d="m14 4 6 6M4 20l5.5-1.5L20 8a2.8 2.8 0 0 0-4-4L5.5 15.5 4 20Z"/></>,
  lamp: <><path d="M5 14h14l-2 5H7l-2-5Zm2 0a5 5 0 1 1 10 0M12 3v3m-7 0 2 2m12-2-2 2"/></>,
  cup: <><path d="M4 9h13v6a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5V9Zm13 2h2a2 2 0 1 1 0 4h-2M7 5c-1-1 1-2 0-3m5 3c-1-1 1-2 0-3"/></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.5-3.3 2 2 0 0 1 1.5-3.3H19a2 2 0 0 0 2-2A9 9 0 0 0 12 3Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="15" cy="8" r="1"/></>,
  moon: <path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z"/>,
  mountain: <><path d="m3 19 6-11 4 7 3-5 5 9H3Z"/><path d="m7 12 2 2 2-1"/></>,
  balloon: <><path d="M12 3a6 7 0 0 0-6 7c0 4 6 8 6 8s6-4 6-8a6 7 0 0 0-6-7Zm0 15v3m-2 0h4"/></>,
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>,
}

export function categoryIconName(category = '') {
  return iconMatchers.find(([pattern]) => pattern.test(category))?.[1] || 'star'
}

export default function CategoryIcon({ category, active = false, className = '' }) {
  return <svg className={`category-icon${active ? ' is-active' : ''}${className ? ` ${className}` : ''}`} viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconPaths[categoryIconName(category)]}</svg>
}
