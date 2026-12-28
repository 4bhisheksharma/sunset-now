import { calm, eachFrame, fitCanvas } from '../kit/frame.ts'
import { between, clamp, seeded, smooth } from '../kit/maths.ts'
import type { City } from '../places.ts'
import { DAY } from '../sun.ts'
import { courseOf, spotOf, sunOver, type Course } from './course.ts'
import { lightAt } from './light.ts'
import { painterOf } from './places.ts'
import { createSky, type Framing } from './sky.ts'

/** Seconds for a whole evening. */
const LENGTH = 72
/** Half the sun, in degrees, as it's drawn. */
export const SIZE = 0.44

export interface Moment {
  course: Course
  time: number
  /** Where that is on the slider, 0 to 1. */
  part: number
  playing: boolean
  /** Showing what's in the sky there at this very moment. */
  live: boolean
}

export interface Tell {
  read: (moment: Moment) => void
  /** How dark it is, 0 to 1. Called all the time. */
  dusk: (dark: number) => void
  /** The last of the sun has just gone. */
  gone: (moment: Moment) => void
  end: () => void
}

interface Flock {
  x: number
  y: number
  way: number
  speed: number
  birds: Array<{ dx: number; dy: number; beat: number; size: number }>
}

/** How the view is framed on a screen: a degree of sky, the horizon, and where the sun goes down. */
export function frameOf(w: number, h: number): Framing {
  const wide = w > h
  return { degree: Math.max(Math.min(34, w / 10), Math.min(w / 21, h / 14.5)), horizon: h * (wide ? 0.66 : 0.6), across: w * (wide ? 0.58 : 0.5) }
}

export function paintLand(place: City, w: number, h: number, ratio: number, { degree, horizon, across }: Framing) {
  const land = document.createElement('canvas')
  land.width = Math.round(w * ratio)
  land.height = Math.round(h * ratio)
  const c = land.getContext('2d')!
  c.scale(ratio, ratio)
  painterOf(place)({ c, w, h, y: horizon, u: degree, x: across, random: seeded(place.id) })
  return land
}

export function createStage(canvas: HTMLCanvasElement, over: HTMLCanvasElement, tell: Tell) {
  const still = calm()
  const sky = createSky(canvas)
  const ink = over.getContext('2d')!
  let [width, height, ratio] = [1, 1, 1]
  let framing = frameOf(1, 1)
  let course: Course | null = null
  let part = 0
  let playing = false
  let live = false
  let dirty = true
  // Seconds until it moves on, once an evening has played to its end.
  let rest = 0
  // The moment on show in the frame before, to notice the sun going.
  let shown = 0
  let clouds = { cloud: 0.4, seed: 1, mood: 0 }
  let clock = 0
  // The evening before this one, fading away.
  let past: HTMLCanvasElement | null = null
  let fade = 0
  let flock: Flock | null = null
  let nextFlock = 0
  let inked = false
  let lastRead = -1

  const timeNow = () => (live ? Date.now() : course!.at(part))

  function paint() {
    if (!course) return
    framing = frameOf(width, height)
    sky.show(paintLand(course.city, width, height, ratio, framing), framing, ratio)
    dirty = true
  }

  function draw() {
    if (!course) return 0
    const time = timeNow()
    const degrees = (sunOver(course.city, time).height * 180) / Math.PI
    const light = lightAt(degrees, clouds.mood)
    sky.draw({ light, sun: spotOf(course, time, SIZE), cloud: clouds.cloud, seed: clouds.seed, time: clock })
    return light.dark
  }

  /** Birds on their way to where they sleep. */
  function fly(c: CanvasRenderingContext2D, dt: number) {
    if (!flock || !course) return
    flock.x += flock.way * flock.speed * dt
    c.lineCap = 'round'
    c.strokeStyle = 'rgb(38 24 44 / 0.82)'
    let here = false
    for (const { dx, dy, beat, size } of flock.birds) {
      const x = flock.x - flock.way * dx
      const y = flock.y + dy + Math.sin(clock * 0.7 + beat) * 3
      if (x > -20 && x < width + 20) here = true
      // A few beats, then a glide.
      const swing = Math.sin(clock * 9 + beat) * smooth(clamp(Math.sin(clock * 0.8 + beat) + 0.7))
      const lift = size * (0.32 + 0.5 * swing)
      c.lineWidth = Math.max(1, size * 0.17)
      c.beginPath()
      c.moveTo(x - size, y - lift * 0.55)
      c.quadraticCurveTo(x - size * 0.45, y - lift, x, y)
      c.quadraticCurveTo(x + size * 0.45, y - lift, x + size, y - lift * 0.55)
      c.stroke()
    }
    if (!here && (flock.way > 0 ? flock.x > width : flock.x < 0)) flock = null
  }

  function hatch() {
    const way = Math.random() < 0.5 ? 1 : -1
    const count = 5 + Math.floor(Math.random() * 9)
    const size = framing.degree * between(Math.random, 0.09, 0.15)
    const birds = Array.from({ length: count }, (_, i) => {
      // A ragged V, one arm longer than the other.
      const side = i % 2 ? 1 : -1
      const row = Math.ceil(i / 2)
      return { dx: row * size * 3.6 + between(Math.random, -1, 1) * size, dy: side * row * size * 1.7 + between(Math.random, -1, 1) * size * 0.6, beat: Math.random() * 6, size: size * between(Math.random, 0.85, 1.15) }
    })
    flock = { x: way > 0 ? -30 : width + 30, y: framing.horizon - framing.degree * between(Math.random, 3.4, 6), way, speed: framing.degree * between(Math.random, 0.7, 1), birds }
  }

  // As sharp as the screen, as long as that isn't an unreasonable number of pixels.
  const limit = clamp(Math.sqrt(3.4e6 / (innerWidth * innerHeight)), 1, 2)
  const unfits = [
    fitCanvas(
      over,
      () => {
        inked = true
      },
      limit,
    ),
    fitCanvas(
      canvas,
      (w, h, r) => {
        ;[width, height, ratio] = [w, h, r]
        paint()
      },
      limit,
    ),
  ]
  const restored = () => {
    dirty = true
  }
  canvas.addEventListener('webglcontextrestored', restored)

  const stop = eachFrame((dt) => {
    if (!course) return
    if (live && Date.now() > course.to) live = playing = false
    if (playing && !live) {
      part = Math.min(1, part + dt / LENGTH)
      if (part >= 1) {
        playing = false
        rest = 1.6
      }
    }
    if (live) part = course.part(Date.now())
    const time = timeNow()
    const moment = { course, time, part, playing, live }
    if (shown && shown < course.sunset && time >= course.sunset) tell.gone(moment)
    shown = time
    if (rest > 0) {
      rest -= dt
      if (rest <= 0) return tell.end()
    }
    if (!still) clock += dt
    if (still && !dirty && !playing && !live && !fade && !rest) return
    dirty = false
    tell.dusk(draw())

    if (!still && !flock && clock > nextFlock && time < course.sunset + (course.to - course.sunset) * 0.35) {
      hatch()
      nextFlock = clock + between(Math.random, 22, 45)
    }
    if (fade > 0 || flock || inked) {
      ink.setTransform(1, 0, 0, 1, 0, 0)
      ink.clearRect(0, 0, over.width, over.height)
      inked = false
      ink.setTransform(ratio, 0, 0, ratio, 0, 0)
      if (flock) {
        fly(ink, dt)
        inked = true
      }
      if (fade > 0 && past) {
        ink.globalAlpha = smooth(clamp(fade))
        ink.drawImage(past, 0, 0, width, height)
        ink.globalAlpha = 1
        fade -= dt / (still ? 0.01 : 1.3)
        inked = true
        if (fade <= 0) past = null
      }
    }
    // Ten times a second is plenty for the words and the slider.
    if (Math.abs(clock - lastRead) > 0.1 || still) {
      lastRead = clock
      tell.read(moment)
    }
  })

  const read = () => {
    dirty = true
    if (course) tell.read({ course, time: timeNow(), part, playing, live })
  }

  return {
    works: sky.works,
    /** Goes to a town and starts its evening. */
    show(city: City, sunset: number) {
      if (course && sky.works()) {
        draw()
        past = document.createElement('canvas')
        past.width = canvas.width
        past.height = canvas.height
        past.getContext('2d')!.drawImage(canvas, 0, 0)
        fade = 1
      }
      course = courseOf(city, sunset)
      const random = seeded(`${city.id} ${Math.round(sunset / DAY)}`)
      clouds = { cloud: between(random, 0.26, 0.62), seed: random() * 40, mood: between(random, -1, 1) }
      live = false
      rest = shown = 0
      flock = null
      nextFlock = clock + between(Math.random, 5, 14)
      // Without movement it opens on the best moment and waits.
      part = still ? course.part(sunset - course.sinking * 0.9) : 0
      playing = !still
      paint()
      read()
    },
    play(on: boolean) {
      if (on && part >= 1) part = 0
      rest = shown = 0
      live = false
      playing = on
      read()
    },
    seek(to: number) {
      live = playing = false
      part = clamp(to)
      rest = shown = 0
      read()
    },
    now(on: boolean) {
      live = on
      playing = false
      rest = shown = 0
      read()
    },
    /** What's on the screen, as a picture with a line of words under the sky. */
    picture(title: string, line: string) {
      draw()
      const out = document.createElement('canvas')
      out.width = canvas.width
      out.height = canvas.height
      const c = out.getContext('2d')!
      c.drawImage(canvas, 0, 0)
      c.scale(ratio, ratio)
      if (flock) fly(c, 0)
      const size = clamp(width * 0.075, 30, 64)
      const edge = clamp(width * 0.045, 18, 56)
      c.fillStyle = '#fff'
      c.shadowColor = 'rgb(20 14 40 / 0.5)'
      c.shadowBlur = size * 0.4 * ratio
      c.textBaseline = 'top'
      c.font = `600 ${size}px 'Bodoni Moda Variable', Didot, serif`
      c.fillText(title, edge, edge, width - edge * 2)
      c.font = `500 ${size * 0.36}px 'Hanken Grotesk Variable', sans-serif`
      c.fillText(line, edge + 2, edge + size * 1.2, width - edge * 2)
      return new Promise<Blob | null>((resolve) => {
        out.toBlob(resolve, 'image/jpeg', 0.92)
      })
    },
    dispose() {
      stop()
      for (const unfit of unfits) unfit()
      canvas.removeEventListener('webglcontextrestored', restored)
      sky.dispose()
    },
  }
}

export type Stage = ReturnType<typeof createStage>
