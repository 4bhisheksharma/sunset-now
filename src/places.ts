import { cities as lines, regions, zones } from './cities.ts'
import { direction, RAD, type Vector } from './sun.ts'

/** What lies to the west: sea, desert, savanna, mountains, fields, northern forest, rice, a river, or more city. */
export type View = 's' | 'd' | 'a' | 'm' | 'p' | 'n' | 'r' | 'j' | 'c'

export interface City {
  id: string
  name: string
  /** Two-letter country code. */
  code: string
  /** Radians. */
  lat: number
  lng: number
  zone: string
  at: Vector
  /** 0 for the largest. */
  rank: number
  view: View
  /** The sea, desert or mountains to the west, where they have a name. */
  region: string
}

function read(line: string, rank: number): City {
  const [name, code, lat, lng, zone, west] = line.split('|')
  const y = Number(lat) * RAD
  const x = Number(lng) * RAD
  return { id: `${name} ${code} ${lat}`, name, code, lat: y, lng: x, zone: zones[parseInt(zone, 36)], at: direction(y, x), rank, view: west[0] as View, region: west.length > 1 ? regions[parseInt(west.slice(1), 36)] : '' }
}

export const cities = lines.split('\n').map(read)

let towns: Promise<City[]> | undefined

/** Every town, largest first. The smaller ones are fetched the first time someone searches. */
export const allPlaces = () => (towns ??= import('./atlas.ts').then(({ towns: rest }) => [...cities, ...rest.split('\n').map((line, i) => read(line, cities.length + i))]))

const names = 'DisplayNames' in Intl ? new Intl.DisplayNames(['en-GB'], { type: 'region' }) : null
export const country = (code: string) => (code === 'CN' ? 'China' : names?.of(code) ?? code)

const clocks = new Map<string, Intl.DateTimeFormat>()

/** Local time on a city's own clocks. */
export function clock(zone: string, ms: number) {
  let format = clocks.get(zone)
  if (!format) {
    try {
      format = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: zone })
    } catch {
      // A browser too old to know this time zone.
      format = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
    }
    clocks.set(zone, format)
  }
  return format.format(ms)
}

/** Browsers disagree on spellings such as Katmandu and Kathmandu, so both sides are put through the same one. */
const spelling = (zone: string) => {
  try {
    return new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone
  } catch {
    return zone
  }
}

/** The largest city on the visitor's own time zone. It is a guess, so there is a way to change it. */
export function guessHome(): City {
  const mine = Intl.DateTimeFormat().resolvedOptions().timeZone
  const last = mine.split('/').pop()!.replace(/_/g, ' ')
  return cities.find((city) => city.name === last) ?? cities.find((city) => city.zone === mine) ?? cities.find((city) => spelling(city.zone) === spelling(mine)) ?? cities.find((city) => city.name === 'Kathmandu')!
}

/** Lower case without accents, so "sao" finds São Paulo. */
export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
