import { degree, major5, semitone, tick } from './kit/instruments.ts'
import { between, clamp } from './kit/maths.ts'
import { glow, soothe } from './kit/music.ts'
import { breeze, brook, crickets, sea } from './kit/nature.ts'
import { everyBeat, play, setUpSound, whenSoundStarts, type Desk } from './kit/sound.ts'
import type { City, View } from './places.ts'
import type { Harp } from './scene.ts'
import { RAD } from './sun.ts'

setUpSound({ tail: 5, brightness: 0.22 })

/** Notes from the far north (high) to the far south (low). */
const NOTES = 14
const noteOf = (city: City) => NOTES - 1 - clamp(Math.round(((66 - city.lat / RAD) / 116) * (NOTES - 1)), 0, NOTES - 1)

/** The E flat below middle C. */
const HOME = -18

interface Bed {
  gain: AudioParam
  stop: () => void
}

/** What can be heard in each kind of place, and how loud. Crickets wait for the dark. */
const beds: Record<View | 'globe', (desk: Desk) => { always: Bed[]; night?: Bed; loud?: number }> = {
  globe: (desk) => ({ always: [sea(desk, { gain: 0.16 }), crickets(desk, { gain: 0.012, room: 0.3 })] }),
  s: (desk) => ({ always: [sea(desk, { gain: 0.26 })], night: crickets(desk, { gain: 0, room: 0.4 }), loud: 0.008 }),
  d: (desk) => ({ always: [breeze(desk, { gain: 0.12 }, 340)], night: crickets(desk, { gain: 0, room: 0.4 }), loud: 0.01 }),
  a: (desk) => ({ always: [breeze(desk, { gain: 0.07 }, 460)], night: crickets(desk, { gain: 0, room: 0.3 }), loud: 0.028 }),
  m: (desk) => ({ always: [breeze(desk, { gain: 0.12 }, 300)], night: crickets(desk, { gain: 0, room: 0.4 }), loud: 0.012 }),
  p: (desk) => ({ always: [breeze(desk, { gain: 0.07 }, 520)], night: crickets(desk, { gain: 0, room: 0.3 }), loud: 0.026 }),
  n: (desk) => ({ always: [breeze(desk, { gain: 0.11 }, 380), brook(desk, { gain: 0.03 })] }),
  r: (desk) => ({ always: [brook(desk, { gain: 0.05 })], night: crickets(desk, { gain: 0, room: 0.3 }), loud: 0.028 }),
  j: (desk) => ({ always: [brook(desk, { gain: 0.08 })], night: crickets(desk, { gain: 0, room: 0.3 }), loud: 0.022 }),
  c: (desk) => ({ always: [breeze(desk, { gain: 0.09 }, 230)], night: crickets(desk, { gain: 0, room: 0.4 }), loud: 0.01 }),
}

let place: View | 'globe' = 'globe'
let dark = 0
/** Set while there is sound. */
let change: (() => void) | null = null
let darken: (() => void) | null = null

/** Goes to a kind of place, or back to the globe. */
export function around(view: View | null) {
  place = view ?? 'globe'
  change?.()
}

/** How dark it is there, 0 to 1. */
export function dusk(level: number) {
  if (Math.abs(level - dark) < 0.03) return
  dark = level
  darken?.()
}

function surround(desk: Desk) {
  const { ctx } = desk
  let here = beds[place](desk)
  let at = place
  const still = (gain: AudioParam) => {
    gain.cancelScheduledValues(ctx.currentTime)
    gain.setTargetAtTime(0, ctx.currentTime, 0.7)
  }
  darken = () => here.night?.gain.setTargetAtTime((here.loud ?? 0) * clamp(dark * 1.6 - 0.2), ctx.currentTime, 1.2)
  change = () => {
    if (place === at) return
    at = place
    const old = [...here.always, ...(here.night ? [here.night] : [])]
    for (const { gain } of old) still(gain)
    setTimeout(() => old.forEach((bed) => bed.stop()), 4200)
    here = beds[place](desk)
    darken?.()
  }
  return () => {
    change = darken = null
    for (const bed of [...here.always, ...(here.night ? [here.night] : [])]) bed.stop()
  }
}

/** The last of the sun: a chord that opens slowly and lets go. */
export const gone = () =>
  play((desk) => {
    const when = desk.ctx.currentTime + 0.05
    ;[0, 7, 14, 16, 23].forEach((step, i) => glow(desk, { freq: semitone(HOME + step), when: when + i * 0.4, length: 8, gain: 0.034 - i * 0.003, pan: (i - 2) * 0.22, room: 0.9 }, 0.35))
  })

/** Evening by the sea. Every so often a city on the dusk line lights up and sounds its own note, higher the further north it is. */
export const startMusic = (harp: Harp) =>
  whenSoundStarts((desk) => {
    const music = soothe(desk, {
      root: HOME,
      chords: [
        [0, 7, 11, 16],
        [-3, 4, 11, 14],
        [-7, 5, 9, 16],
        [-5, 2, 9, 14],
      ],
      slow: 10,
      gain: 0.046,
      hum: 0.044,
      air: 0,
      flute: { gain: 0.036, rest: [14, 28] },
      open: 0.48,
    })
    const leave = surround(desk)
    const sing = (city: City, when: number, gain: number, pan: number) => {
      glow(desk, { freq: degree(HOME, major5, noteOf(city)), when, length: between(Math.random, 3.4, 5.4), gain, pan, room: 0.9, out: desk.bed }, 0.2)
      harp.ring(city, when - desk.ctx.currentTime + 0.5)
    }
    let before = ''
    const cities = everyBeat(
      desk,
      () => (harp.moving() ? 0.55 : between(Math.random, 1.7, 3.4)),
      (when, count) => {
        const passed = harp.crossed.splice(0)
        if (harp.moving()) {
          const [city] = passed.sort((a, b) => a.rank - b.rank)
          if (city) sing(city, when, 0.03, between(Math.random, -0.5, 0.5))
          return
        }
        const near = harp.near.filter(({ city }) => city.name !== before)
        if (!count || !near.length) return
        const { city, away } = near[Math.floor(Math.random() * Math.min(9, near.length))]
        before = city.name
        sing(city, when, 0.03, clamp(-away / 3000000, -0.8, 0.8))
      },
      0.2,
    )
    return () => {
      cities()
      music.stop()
      leave()
    }
  })

export const click = () => play((desk) => tick(desk, 0.8))
