import { puneImage } from './puneImages'

const heroSlides = [
  { ...puneImage('temple'), quote: 'पुणे तिथे काय उणे.', subquote: 'Pune has everything. Tonight, it has a stage too.', ctaLabel: 'Explore temple events', ctaCategory: 'Cultural Events' },
  { ...puneImage('heritage'), quote: "Old walls, new stories. Find tonight's.", subquote: '', ctaLabel: 'Explore heritage events', ctaCategory: 'Cultural Events' },
  { ...puneImage('cafes'), quote: 'Chai first. Then the open mic.', subquote: '', ctaLabel: 'Explore cafe events', ctaCategory: 'Meetups' },
  { ...puneImage('flea-market'), quote: 'Hidden stalls, big finds, live music.', subquote: '', ctaLabel: 'Explore flea markets', ctaCategory: 'Food & Flea Markets' },
  { ...puneImage('river'), quote: "Golden evenings by the Mula-Mutha. What's on?", subquote: '', ctaLabel: 'Explore river events', ctaCategory: 'Sports & Fitness' },
]

export default heroSlides
