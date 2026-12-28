import { createGlobe } from './globe.ts'
import { eachFrame, fitCanvas } from './kit/frame.ts'
import { clamp, ease } from './kit/maths.ts'
import { cities, type City } from './places.ts'
import { DAY, direction, dot, halfDay, RAD, sunAt, untilSunset, type Sun, type Vector } from './sun.ts'

const MINUTE = 60000

export interface Reading {
  /** What the dusk line is crossing: a city, a city it is about to reach, or open water. */
  kind: 'city' | 'soon' | 'sea'
  city: City | null
  sea: string
  also: City[]
  next: { city: City; away: number } | null
  /** The moment on show, and how far that is from the present. */
  time: number
  offset: number
  playing: boolean
}

interface Near {
  city: City
  /** Milliseconds until its sunset. */
  away: number
}

export interface Harp {
  /** Cities close to the dusk line, for the music to play. */
  near: Near[]
  /** Cities the line has passed since the last time this was emptied. */
  crossed: City[]
  moving: () => boolean
  ring: (city: City, delay: number) => void
}

const seaAt = (lng: number) => {
  const degrees = lng / RAD
  if (degrees > 20 && degrees < 100) return 'the Indian Ocean'
  if (degrees > -70 && degrees < 20) return 'the Atlantic Ocean'
  return 'the Pacific Ocean'
}

/** Keeps a time shift within half a day either way. */
const within = (offset: number) => offset - DAY * Math.round(offset / DAY)

export function createScene(ball: HTMLCanvasElement, overlay: HTMLCanvasElement, hole: HTMLElement, onRead: (reading: Reading) => void, onPick: (city: City) => void) {
  const globe = createGlobe(ball, cities)
  const ink = overlay.getContext('2d')!
  let ratio = 1
  let width = 0
  let height = 0

  let offset = 0
  let goal: number | null = null
  let drift = 0
  let playing = false
  let tilt = 16 * RAD
  let tiltGoal = tilt
  let chosen: City | null = null

  let sun: Sun = sunAt(Date.now())
  let east: Vector = [0, 1, 0]
  let north: Vector = [0, 0, 1]
  let front: Vector = [1, 0, 0]
  let x = 0
  let y = 0
  let radius = 1

  const harp: Harp = {
    near: [],
    crossed: [],
    moving: () => playing || Math.abs(drift) > 400000 || goal !== null,
    ring: (city, delay) => rings.push({ city, start: performance.now() / 1000 + delay }),
  }
  const rings: Array<{ city: City; start: number }> = []
  const shown = new Map<City, { alpha: number; wanted: boolean; left: boolean }>()
  let main: City | null = null
  let lastRead = 0
  let before = new Map<City, number>()

  const unfits = [
    fitCanvas(ball, (_w, _h, r) => {
      ratio = r
    }),
    fitCanvas(overlay, (w, h) => {
      width = w
      height = h
    }),
  ]

  function measure() {
    const box = hole.getBoundingClientRect()
    const page = overlay.getBoundingClientRect()
    x = box.left - page.left + box.width / 2
    y = box.top - page.top + box.height / 2
    radius = Math.max(40, Math.min(box.width, box.height) / 2)
  }

  function aim(time: number) {
    sun = sunAt(time)
    const half = halfDay(tilt, sun) ?? (tilt * sun.lat > 0 ? Math.PI : 0)
    const lng = sun.lng + half
    front = direction(tilt, lng)
    east = [-Math.sin(lng), Math.cos(lng), 0]
    north = [front[1] * east[2] - front[2] * east[1], front[2] * east[0] - front[0] * east[2], front[0] * east[1] - front[1] * east[0]]
  }

  const screen = (at: Vector) => {
    const z = dot(at, front)
    return z < 0.05 ? null : { x: x + dot(at, east) * radius, y: y - dot(at, north) * radius, z }
  }

  function read(time: number) {
    const near: Near[] = []
    const now = new Map<City, number>()
    for (const city of cities) {
      const away = untilSunset(city.lat, city.lng, sun)
      if (away === null) continue
      if (Math.abs(away) < 50 * MINUTE) {
        near.push({ city, away })
        now.set(city, away)
        const was = before.get(city)
        if (was !== undefined && was > 0 && away <= 0) harp.crossed.push(city)
      }
    }
    before = now
    harp.near = near

    const setting = near.filter(({ away }) => Math.abs(away) < 3.6 * MINUTE).sort((a, b) => a.city.rank - b.city.rank)
    const coming = near.filter(({ away }) => away >= 3.6 * MINUTE).sort((a, b) => a.away - b.away)
    let kind: Reading['kind'] = 'city'
    let city: City | null = setting[0]?.city ?? null
    // Someone asked for this one, so it comes first even if a larger city is on the line too.
    const asked = chosen
    if (asked && goal === null) {
      const away = untilSunset(asked.lat, asked.lng, sun)
      if (away !== null && Math.abs(away) < 3.6 * MINUTE) city = asked
    }
    if (!city) {
      const soon = coming.find(({ away }) => away < 14 * MINUTE)
      kind = soon ? 'soon' : 'sea'
      city = soon?.city ?? null
    }
    main = city
    const next = coming.find((one) => one.city !== city) ?? null
    onRead({
      kind,
      city,
      sea: seaAt(sun.lng + (halfDay(0, sun) ?? 0)),
      also: setting.filter((one) => one.city.id !== city?.id).slice(0, 2).map((one) => one.city),
      next,
      time,
      offset,
      playing,
    })
    chooseLabels(near)
  }

  /** Names the cities nearest the line, leaving out any that would sit on top of another. */
  function chooseLabels(near: Near[]) {
    const small = width < 700
    const most = small ? 5 : 9
    const taken: Array<[number, number, number, number]> = []
    for (const label of shown.values()) label.wanted = false
    const order = near.filter(({ away }) => Math.abs(away) < 42 * MINUTE).sort((a, b) => (a.city === main ? -1 : b.city === main ? 1 : Math.abs(a.away) + a.city.rank * 2500 - Math.abs(b.away) - b.city.rank * 2500))
    let count = 0
    for (const { city, away } of order) {
      if (count >= most) break
      const spot = screen(city.at)
      if (!spot || spot.z < 0.3) continue
      const old = shown.get(city)
      const left = old && old.alpha > 0.1 ? old.left : away > 0
      const wide = city.name.length * (city === main ? 9.5 : 7.6) + 20
      const box: [number, number, number, number] = left ? [spot.x - wide, spot.y - 12, spot.x + 6, spot.y + 12] : [spot.x - 6, spot.y - 12, spot.x + wide, spot.y + 12]
      if (box[0] < 6 || box[2] > width - 6 || taken.some((other) => box[0] < other[2] && other[0] < box[2] && box[1] < other[3] && other[1] < box[3])) continue
      taken.push(box)
      count++
      if (old) old.wanted = true
      else shown.set(city, { alpha: 0, wanted: true, left })
    }
  }

  function drawLabels(dt: number, time: number) {
    ink.setTransform(ratio, 0, 0, ratio, 0, 0)
    ink.clearRect(0, 0, width, height)
    ink.textBaseline = 'middle'
    for (const [city, label] of shown) {
      label.alpha = ease(label.alpha, label.wanted ? 1 : 0, playing ? 12 : 7, dt)
      if (label.alpha < 0.02 && !label.wanted) {
        shown.delete(city)
        continue
      }
      const spot = screen(city.at)
      if (!spot) continue
      const first = city === main
      ink.globalAlpha = label.alpha
      ink.beginPath()
      ink.arc(spot.x, spot.y, first ? 5 : 3, 0, 7)
      ink.fillStyle = '#fff'
      ink.fill()
      if (first) {
        ink.lineWidth = 2
        ink.strokeStyle = '#3b1220'
        ink.stroke()
      }
      ink.font = `${first ? 700 : 600} ${first ? 17 : 14}px 'Hanken Grotesk Variable', sans-serif`
      ink.textAlign = label.left ? 'right' : 'left'
      const at = spot.x + (label.left ? -1 : 1) * (first ? 12 : 9)
      // Dark letters on the day side and light ones on the night side, each with a soft edge of the other.
      ink.lineJoin = 'round'
      ink.lineWidth = 3.5
      ink.strokeStyle = label.left ? 'rgb(255 236 200 / 0.75)' : 'rgb(74 20 40 / 0.7)'
      ink.strokeText(city.name, at, spot.y + 0.5)
      ink.fillStyle = label.left ? '#3b1220' : '#fff'
      ink.fillText(city.name, at, spot.y + 0.5)
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const age = (time - rings[i].start) / 1.3
      if (age > 1) {
        rings.splice(i, 1)
        continue
      }
      const spot = age >= 0 && screen(rings[i].city.at)
      if (!spot) continue
      ink.globalAlpha = (1 - age) ** 2
      ink.beginPath()
      ink.arc(spot.x, spot.y, 3 + 22 * (1 - (1 - age) ** 3), 0, 7)
      ink.lineWidth = 2
      ink.strokeStyle = '#fff'
      ink.stroke()
    }
    ink.globalAlpha = 1
  }

  const halt = eachFrame((dt, time) => {
    if (asleep) return
    measure()
    if (goal !== null) {
      const left = within(goal - offset)
      offset = within(offset + left * (1 - Math.exp(-dt * 4)))
      if (Math.abs(left) < 20000) {
        offset = goal
        goal = null
      }
    } else if (playing) offset = within(offset + (dt * DAY) / 72)
    else if (!held && drift) {
      offset = within(offset + drift * dt)
      drift *= Math.exp(-dt * 4)
      if (Math.abs(drift) < 60000) drift = 0
    }
    tilt = ease(tilt, tiltGoal, 6, dt)
    const moment = Date.now() + offset
    aim(moment)
    if (time - lastRead > (playing ? 0.09 : 0.16)) {
      lastRead = time
      read(moment)
    }
    globe.draw({ east, north, front, sun: sun.toward, x: x * ratio, y: y * ratio, radius: radius * ratio })
    drawLabels(dt, time)
  })

  // Dragging the globe turns it, and turning it is the same thing as moving through the day.
  let held = false
  let last = { x: 0, y: 0, at: 0 }
  let began = { x: 0, y: 0, at: 0 }
  let asleep = false

  /** The named city under a finger, if there is one. */
  const cityAt = (px: number, py: number) => {
    let best: City | null = null
    let least = 26
    for (const [city, { alpha, wanted, left }] of shown) {
      const spot = wanted && alpha > 0.4 && screen(city.at)
      if (!spot) continue
      // Its name counts as well as its dot.
      const wide = city.name.length * (city === main ? 9.5 : 7.6) + 12
      const [from, to] = left ? [spot.x - wide, spot.x] : [spot.x, spot.x + wide]
      const away = Math.hypot(Math.max(from - px, 0, px - to), (py - spot.y) * 1.3)
      if (away < least) [best, least] = [city, away]
    }
    return best
  }
  const down = (event: PointerEvent) => {
    const box = overlay.getBoundingClientRect()
    if (Math.hypot(event.clientX - box.left - x, event.clientY - box.top - y) > radius * 1.06) return
    overlay.setPointerCapture(event.pointerId)
    held = true
    drift = 0
    goal = null
    chosen = null
    began = { x: event.clientX, y: event.clientY, at: event.timeStamp }
    last = { x: event.clientX, y: event.clientY, at: event.timeStamp }
    overlay.dataset.held = ''
  }
  const move = (event: PointerEvent) => {
    if (!held) {
      if (event.pointerType !== 'mouse') return
      const box = overlay.getBoundingClientRect()
      overlay.style.cursor = cityAt(event.clientX - box.left, event.clientY - box.top) ? 'pointer' : ''
      return
    }
    // A tap on a name may tremble a little.
    if (Math.hypot(event.clientX - began.x, event.clientY - began.y) < 6 && last.at === began.at) return
    playing = false
    const turn = (event.clientX - last.x) / radius
    const step = (turn / (Math.PI * 2)) * DAY
    offset = within(offset + step)
    const passed = Math.max(8, event.timeStamp - last.at) / 1000
    drift = drift * 0.6 + (step / passed) * 0.4
    tiltGoal = clamp(tiltGoal + (event.clientY - last.y) / radius, -58 * RAD, 62 * RAD)
    last = { x: event.clientX, y: event.clientY, at: event.timeStamp }
  }
  const up = (event: PointerEvent) => {
    if (!held) return
    held = false
    if (event.timeStamp - last.at > 90) drift = 0
    delete overlay.dataset.held
    if (event.type !== 'pointerup' || last.at !== began.at) return
    playing = false
    const box = overlay.getBoundingClientRect()
    const city = cityAt(event.clientX - box.left, event.clientY - box.top)
    if (city) onPick(city)
  }
  overlay.addEventListener('pointerdown', down)
  overlay.addEventListener('pointermove', move)
  overlay.addEventListener('pointerup', up)
  overlay.addEventListener('pointercancel', up)

  return {
    harp,
    /** Nothing turns and nothing is drawn while something else is on the screen. */
    sleep(on: boolean) {
      asleep = on
      if (!on) return
      harp.near = []
      harp.crossed.length = 0
      rings.length = 0
      playing = false
    },
    play(on: boolean) {
      playing = on
      goal = null
      drift = 0
      chosen = null
    },
    now() {
      playing = false
      drift = 0
      chosen = null
      goal = 0
    },
    shift(ms: number) {
      playing = false
      drift = 0
      goal = null
      chosen = null
      offset = ms
    },
    visit(city: City, at: number) {
      playing = false
      drift = 0
      chosen = city
      goal = within(at - Date.now())
      tiltGoal = clamp(city.lat * 0.8, -50 * RAD, 55 * RAD)
    },
    dispose() {
      halt()
      unfits.forEach((unfit) => unfit())
      globe.dispose()
      overlay.removeEventListener('pointerdown', down)
      overlay.removeEventListener('pointermove', move)
      overlay.removeEventListener('pointerup', up)
      overlay.removeEventListener('pointercancel', up)
    },
  }
}

export type Scene = ReturnType<typeof createScene>
