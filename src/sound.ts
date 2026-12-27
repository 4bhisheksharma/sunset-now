import { degree, major5, pad, pluck, tick } from './kit/instruments.ts'
import { between, clamp } from './kit/maths.ts'
import { everyBeat, play, setUpSound, tone, whenSoundStarts } from './kit/sound.ts'
import type { City } from './places.ts'
import type { Harp } from './scene.ts'
import { RAD } from './sun.ts'

setUpSound({ tail: 3.6, brightness: 0.45 })

/** Strings of the harp, from the far north (high notes) to the far south (low notes). */
const STRINGS = 22
const stringOf = (city: City) => clamp(Math.round(((66 - city.lat / RAD) / 116) * (STRINGS - 1)), 0, STRINGS - 1)
const noteOf = (string: number) => 15 - string

const chords = [
  [0, 7, 14, 16],
  [-3, 4, 12, 16],
  [-7, 5, 9, 16],
  [-5, 2, 11, 19],
]
const root = -14

/** The dusk line is a string of cities. The music runs down it, and each city it meets sounds a note. */
export const startMusic = (harp: Harp) =>
  whenSoundStarts((desk) => {
    const { bed } = desk
    const strike = (city: City, when: number, gain: number, pan: number) => {
      pluck(desk, { freq: degree(root, major5, noteOf(stringOf(city)) + 1), when, gain, pan, room: 0.45, out: bed }, 0.9955, 0.34)
      harp.ring(city, when - desk.ctx.currentTime)
    }
    let down = true
    const stops = [
      everyBeat(
        desk,
        () => (harp.moving() ? 0.14 : 0.27),
        (when, count) => {
          const passed = harp.crossed.splice(0)
          if (harp.moving()) {
            passed
              .sort((a, b) => a.rank - b.rank)
              .slice(0, 2)
              .forEach((city, i) => strike(city, when + i * 0.035, 0.24, between(Math.random, -0.4, 0.4)))
            return
          }
          const beat = count % 32
          if (beat === 0) down = !down
          if (beat >= STRINGS) return
          const string = down ? beat : STRINGS - 1 - beat
          const [one] = harp.near.filter(({ city }) => stringOf(city) === string).sort((a, b) => Math.abs(a.away) - Math.abs(b.away))
          if (one) strike(one.city, when, 0.2 - Math.min(0.1, Math.abs(one.away) / 3e7), clamp(-one.away / 3000000, -0.8, 0.8))
        },
        0.2,
      ),
      everyBeat(
        desk,
        () => 8.64,
        (when, count) => pad(desk, chords[count % chords.length].map((step) => 440 * 2 ** ((root - 12 + step) / 12)), { when, gain: 0.05, length: 12, dark: 760, room: 0.4, out: bed }),
        1,
      ),
      // Crickets, as there should be at dusk.
      everyBeat(desk, () => between(Math.random, 0.7, 1.5), (when) => {
        const freq = between(Math.random, 4100, 4500)
        const pan = between(Math.random, -0.9, 0.9)
        for (let i = 0; i < 3; i++) tone(desk, { freq, when: when + i * 0.055, attack: 0.008, decay: 0.03, gain: 0.0075, pan, room: 0.25, out: bed })
      }),
    ]
    return () => stops.forEach((stop) => stop())
  })

export const click = () => play((desk) => tick(desk, 0.8))
