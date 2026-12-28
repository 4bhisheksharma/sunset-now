import type { City } from '../places.ts'
import { DUSK, RAD, sunAt, wrap } from '../sun.ts'

/** The way the sun goes down over one town on one day, and how fast it's shown. */

const MINUTE = 60000
/** The middle of the sun is this far under the horizon when its lower edge touches the sea. The rest is bent light. */
const TOUCH = -0.3 * RAD

/** The sun's height, and its direction from north by way of east. In radians. */
export function sunOver({ lat, lng }: Pick<City, 'lat' | 'lng'>, ms: number) {
  const sun = sunAt(ms)
  const hour = lng - sun.lng
  const height = Math.asin(Math.sin(lat) * Math.sin(sun.lat) + Math.cos(lat) * Math.cos(sun.lat) * Math.cos(hour))
  const bearing = Math.atan2(-Math.sin(hour) * Math.cos(sun.lat), Math.sin(sun.lat) * Math.cos(lat) - Math.cos(sun.lat) * Math.sin(lat) * Math.cos(hour))
  return { height, bearing }
}

export interface Course {
  city: City
  sunset: number
  from: number
  to: number
  /** Which way it goes down, in radians from north. */
  bearing: number
  /** How long the disc takes from touching the horizon to disappearing. */
  sinking: number
  /** The moment on show at a point of the slider, 0 to 1, and back again. */
  at: (part: number) => number
  part: (ms: number) => number
}

export function courseOf(city: City, sunset: number): Course {
  const high = (ms: number) => sunOver(city, ms).height
  let from = sunset
  while (from > sunset - 100 * MINUTE && high(from) < 4.5 * RAD) from -= MINUTE
  let to = sunset
  while (to < sunset + 150 * MINUTE && high(to) > -11 * RAD) to += MINUTE
  let touch = sunset
  while (touch > from && high(touch) < TOUCH) touch -= 2000

  // Time passes more slowly while the sun meets the horizon.
  const steps = 240
  const spent = [0]
  for (let i = 1; i <= steps; i++) {
    const degrees = high(from + ((to - from) * (i - 0.5)) / steps) / RAD
    spent.push(spent[i - 1] + 1 + 2.4 * Math.exp(-(((degrees + 0.5) / 1.1) ** 2)))
  }
  const whole = spent[steps]
  return {
    city,
    sunset,
    from,
    to,
    bearing: sunOver(city, sunset).bearing,
    sinking: sunset - touch,
    at(part) {
      const goal = Math.min(1, Math.max(0, part)) * whole
      let i = 1
      while (i < steps && spent[i] < goal) i++
      return from + ((to - from) * (i - 1 + (goal - spent[i - 1]) / (spent[i] - spent[i - 1]))) / steps
    },
    part(ms) {
      const t = Math.min(1, Math.max(0, (ms - from) / (to - from))) * steps
      const i = Math.min(steps - 1, Math.floor(t))
      return (spent[i] + (spent[i + 1] - spent[i]) * (t - i)) / whole
    },
  }
}

/** Where to draw the middle of the sun, in degrees from the point where it disappears. */
export function spotOf({ city, bearing }: Course, ms: number, size: number): [number, number] {
  const now = sunOver(city, ms)
  return [wrap(now.bearing - bearing) / RAD, (now.height - DUSK) / RAD - size]
}

const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
export const windOf = (bearing: number) => WINDS[(Math.round(bearing / (Math.PI / 4)) + 8) % 8]
