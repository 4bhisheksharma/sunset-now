import { cities, plain, type City, type View } from '../places.ts'
import { recall, remember } from '../kit/memory.ts'
import { DAY, nextSunset } from '../sun.ts'
import { landmarks, type Landmark } from './landmarks.ts'
import { beach, city, desert, fields, mountains, north, paddies, river, savanna, shore, type Painter } from './views.ts'

const MINUTE = 60000

const keyOf = ({ name, code }: City) => `${name}|${code}`
/** The best known of two towns with one name is the larger one, which comes first. */
const first = new Map<string, City>()
for (const one of cities) if (!first.has(keyOf(one))) first.set(keyOf(one), one)

export const landmarkOf = (place: City): Landmark | undefined => (first.get(keyOf(place))?.id === place.id ? landmarks[keyOf(place)] : undefined)
export const famous = Object.keys(landmarks).flatMap((key) => first.get(key) ?? [])

const painters: Record<View, Painter> = { s: beach, d: desert, a: savanna, m: mountains, p: fields, n: north, r: paddies, j: river, c: city }
/** Beaches in the warm half of the world, rocks and a lighthouse in the cold one. */
export const painterOf = (place: City) => landmarkOf(place)?.paint ?? (place.view === 's' && Math.abs(place.lat) > 0.6 ? shore : painters[place.view])

const usual: Record<View, string> = { s: 'over the sea', d: 'over the desert', a: 'over the savanna', m: 'behind the mountains', p: 'over the fields', n: 'over the forest', r: 'over the rice fields', j: 'over the river', c: 'over the rooftops' }

/** Finishes "The sun goes down …". */
export function overOf(place: City) {
  const known = landmarkOf(place)
  if (known) return known.over
  if (!place.region) return usual[place.view]
  const the = /^Gulf St|(Bay|Sound|Inlet)$/.test(place.region) ? '' : 'the '
  return `${place.view === 'm' ? 'behind' : 'over'} ${the}${place.region}`
}

/** Someone travelling west would see this one next: soon after, somewhere worth seeing if there is one, and not twice. */
export function nextAfter(place: City, sunset: number, been: ReadonlySet<string>) {
  let best: { city: City; sunset: number } | null = null
  let least = Infinity
  for (const other of cities) {
    if (other.id === place.id || been.has(other.id)) continue
    const at = nextSunset(other.lat, other.lng, sunset + 2 * MINUTE)
    if (at === null || at > sunset + 0.25 * DAY) continue
    const wait = (at - sunset) / MINUTE
    const worth = landmarkOf(other) ? 0 : 28 + other.rank * 0.05
    if (wait + worth < least) {
      least = wait + worth
      best = { city: other, sunset: at }
    }
  }
  return best
}

/** The evenings someone has watched: true for those they watched as they happened. */
export type Seen = Record<string, boolean>
export const seen = () => recall<Seen>('sunset-seen', {})
export function saw(place: City, live: boolean) {
  const before = seen()
  if (before[place.id] || (place.id in before && !live)) return
  remember('sunset-seen', { ...before, [place.id]: live })
}

/** A short name for the address, such as #kathmandu-np. */
export const slugOf = ({ name, code }: City) => `${plain(name).replace(/[^a-z0-9]+/g, '-')}-${code.toLowerCase()}`
