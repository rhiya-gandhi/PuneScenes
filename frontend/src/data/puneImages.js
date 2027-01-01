import temple from '../assets/pune/temple.webp'
import heritage from '../assets/pune/heritage.webp'
import cafes from '../assets/pune/cafes.webp'
import fleaMarket from '../assets/pune/flea-market.webp'
import house from '../assets/pune/house.webp'
import skyline from '../assets/pune/skyline.webp'
import river from '../assets/pune/river.webp'

const puneImages = [
  { key: 'temple', src: temple, alt: 'Dagdusheth Halwai Ganpati temple in Pune', place: 'Temples' },
  { key: 'heritage', src: heritage, alt: 'Historic Shaniwar Wada gate in Pune', place: 'Heritage' },
  { key: 'cafes', src: cafes, alt: 'Cafe street in Pune', place: 'Cafes' },
  { key: 'flea-market', src: fleaMarket, alt: 'Colorful flea market stalls in Pune', place: 'Flea markets' },
  { key: 'house', src: house, alt: 'Pune heritage house with arched windows and a tiled roof', place: 'Pune heritage' },
  { key: 'skyline', src: skyline, alt: 'Pune skyline with heritage landmarks', place: 'Pune skyline' },
  { key: 'river', src: river, alt: 'Mula-Mutha river, bridge and riverside ghat in Pune', place: 'Mula-Mutha river' },
]

export default puneImages
export const puneImage = key => puneImages.find(image => image.key === key)
