/** Where the sun is, from the US Naval Observatory's short formula. Good to about a hundredth of a degree. */

export const RAD = Math.PI / 180
const TURN = Math.PI * 2
export const DAY = 86400000

/** Sunset is when the sun's top edge disappears, which bent light delays until its middle is this far below the horizon. */
export const DUSK = -0.833 * RAD

export type Vector = [number, number, number]

export interface Sun {
  /** The point on Earth with the sun straight overhead, in radians. */
  lat: number
  lng: number
  toward: Vector
}

export const direction = (lat: number, lng: number): Vector => [Math.cos(lat) * Math.cos(lng), Math.cos(lat) * Math.sin(lng), Math.sin(lat)]

export const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** An angle between minus half a turn and half a turn. */
export const wrap = (angle: number) => angle - TURN * Math.round(angle / TURN)

export function sunAt(ms: number): Sun {
  const days = ms / DAY + 2440587.5 - 2451545
  const g = (357.529 + 0.98560028 * days) * RAD
  const L = (280.459 + 0.98564736 * days + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD
  const e = (23.439 - 0.00000036 * days) * RAD
  const lat = Math.asin(Math.sin(e) * Math.sin(L))
  const lng = wrap(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) - (280.46061837 + 360.98564736629 * days) * RAD)
  return { lat, lng, toward: direction(lat, lng) }
}

/** How far the Earth turns between noon and sunset at a latitude. Null where the sun doesn't set or doesn't rise. */
export function halfDay(lat: number, sun: Sun): number | null {
  const cos = (Math.sin(DUSK) - Math.sin(lat) * Math.sin(sun.lat)) / (Math.cos(lat) * Math.cos(sun.lat))
  return Math.abs(cos) > 1 ? null : Math.acos(cos)
}

/** Milliseconds until sunset, up to half a day either way. Negative once it has set. */
export function untilSunset(lat: number, lng: number, sun: Sun): number | null {
  const half = halfDay(lat, sun)
  return half === null ? null : (wrap(half - (lng - sun.lng)) / TURN) * DAY
}

/** The first sunset after a moment, or null if there isn't one that day. */
export function nextSunset(lat: number, lng: number, after: number): number | null {
  let at = after
  for (let i = 0; i < 4; i++) {
    const left = untilSunset(lat, lng, sunAt(at))
    if (left === null) return null
    at += i === 0 && left < 0 ? left + DAY : left
  }
  return at < after ? nextSunset(lat, lng, after + DAY / 4) : at
}
