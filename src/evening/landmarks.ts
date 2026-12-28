import { between, clamp, lerp } from '../kit/maths.ts'
import {
  acacia, arch, baobab, box, broadleaf, CAMEL, canoe, cut, cypress, dome, far, figure, GIRAFFE, grass, ground, hills, houses, limb, line, palm, plain, ridge, sail, spruce, stand, stonePine, towers, twin, WALKER, wander, wet, windows, woods, type Board, type Ink,
} from './paint.ts'
import { embankment, type Painter } from './views.ts'

/**
 * Places with a shape everyone knows, seen from the side people go to in the evening where there is one:
 * Manhattan from Brooklyn, the Golden Gate from the bay, Wat Arun from across the river. Sizes are stretched a little,
 * and what stands left or right of what is as it is there.
 */
export interface Landmark {
  /** Finishes the sentence "The sun goes down …". */
  over: string
  paint: Painter
}

const TURN = Math.PI * 2

/** So many degrees to the side of the sunset, on wide screens and on tall ones. */
const beside = ({ x, u, w, h }: Board, wide: number, tall: number) => x + u * (w > h ? wide : tall)

const set = (c: Ink, air: number, lamp = 0, wet?: number) => {
  c.fillStyle = c.strokeStyle = far(air, lamp, wet)
}

/** Small lamps scattered over something already painted. */
function lamps({ c, u, random }: Board, count: number, air: number, at: () => readonly [number, number], size = 0.045) {
  for (let i = 0; i < count; i++) {
    const [x, y] = at()
    c.fillStyle = far(air, between(random, 0.35, 1))
    c.fillRect(x, y, u * size, u * size * 1.2)
  }
}

/** The same view the other way round, for places where north is on the other side. */
const mirror =
  (paint: Painter): Painter =>
  (b) => {
    b.c.save()
    b.c.translate(b.w, 0)
    b.c.scale(-1, 1)
    paint({ ...b, x: b.w - b.x })
    b.c.restore()
  }

/** Streets and streets of houses, nearer and nearer, from so far under the horizon. */
function streets(b: Board, from: number, { to = 1.8, flat = 0.5, lit = 0.5 }: { to?: number; flat?: number; lit?: number } = {}) {
  // On a tall screen the town carries on, row after row, down to the window.
  for (let i = 0; i < 12; i++) {
    const t = i / 3
    const y = b.y + b.u * lerp(from, to, t ** 1.25)
    if (i > 3 && y > b.h - b.u) break
    houses(b, { from: -b.u, to: b.w + b.u, y, tall: b.u * lerp(0.32, 0.66, Math.min(t, 2.4)), air: Math.max(0.05, lerp(0.46, 0.13, t)), lamps: lit * clamp(1.4 - t * 0.55, 0.1, 1), flat })
  }
}

/** Dark roofs along the bottom, as if you were leaning out of a window. */
function rooftops(b: Board, high = 1.5) {
  const { c, w, h, u, random } = b
  for (let x = -u * random(); x < w; ) {
    const wide = u * between(random, 1.5, 2.9)
    const top = h - u * high * between(random, 0.72, 1.08)
    set(c, 0.03)
    c.beginPath()
    c.moveTo(x - u * 0.12, h + 2)
    c.lineTo(x - u * 0.12, top + u * 0.36)
    c.lineTo(x + wide * 0.5, top - u * 0.24)
    c.lineTo(x + wide + u * 0.12, top + u * 0.36)
    c.lineTo(x + wide + u * 0.12, h + 2)
    c.fill()
    c.fillRect(x + wide * 0.68, top - u * 0.34, u * 0.26, u * 0.7)
    c.fillRect(x + wide * 0.68 - u * 0.04, top - u * 0.38, u * 0.34, u * 0.07)
    if (random() < 0.5) {
      line(c, u * 0.025, [x + wide * 0.3, top], [x + wide * 0.3, top - u * 0.75])
      line(c, u * 0.02, [x + wide * 0.3 - u * 0.2, top - u * 0.62], [x + wide * 0.3 + u * 0.2, top - u * 0.62])
      line(c, u * 0.02, [x + wide * 0.3 - u * 0.14, top - u * 0.7], [x + wide * 0.3 + u * 0.14, top - u * 0.7])
    }
    if (random() < 0.7) {
      set(c, 0, between(random, 0.5, 1))
      c.fillRect(x + wide * 0.42, top + u * 0.34, u * 0.17, u * 0.22)
    }
    x += wide * between(random, 0.94, 1.06)
  }
}

/** Flat ones, with water tanks, and iron rods left for the next floor. */
function terraces(b: Board, high = 1.3) {
  const { c, w, h, u, random } = b
  for (let x = -u * random(); x < w; ) {
    const wide = u * between(random, 1.5, 2.6)
    const top = h - u * high * between(random, 0.62, 1.1)
    set(c, 0.03)
    c.fillRect(x, top, wide + 1, h - top + 2)
    c.fillRect(x - u * 0.05, top - u * 0.05, wide + u * 0.1, u * 0.09)
    if (random() < 0.65) {
      const room = x + wide * between(random, 0.5, 0.66)
      c.fillRect(room, top - u * 0.46, u * 0.56, u * 0.48)
      c.fillRect(room - u * 0.05, top - u * 0.5, u * 0.66, u * 0.07)
    }
    if (random() < 0.75) {
      const tank = x + wide * between(random, 0.16, 0.34)
      c.fillRect(tank - u * 0.13, top - u * 0.16, u * 0.03, u * 0.16)
      c.fillRect(tank + u * 0.1, top - u * 0.16, u * 0.03, u * 0.16)
      c.fillRect(tank - u * 0.17, top - u * 0.44, u * 0.34, u * 0.3)
      c.beginPath()
      c.ellipse(tank, top - u * 0.44, u * 0.17, u * 0.07, 0, 0, TURN)
      c.fill()
      c.fillRect(tank - u * 0.05, top - u * 0.55, u * 0.1, u * 0.08)
    }
    for (const t of [0.05, 0.42, 0.93]) for (const dx of [0, 0.05]) line(c, Math.max(0.6, u * 0.012), [x + wide * t + dx * u, top], [x + wide * t + dx * u + u * 0.01, top - u * between(random, 0.2, 0.34)])
    for (let i = 0; i < 3; i++) {
      if (random() < 0.5) continue
      set(c, 0, between(random, 0.5, 1))
      c.fillRect(x + wide * (0.16 + i * 0.27), top + u * 0.3, u * 0.16, u * 0.22)
    }
    x += wide + u * between(random, 0, 0.14)
  }
}

/** A thin tower with balconies and a pointed cap, `tall` units high. */
function minaret(c: Ink, x: number, tall: number, half: number, balconies = 2) {
  twin(c, [[half * 1.25, 0], [half * 1.25, tall * 0.2], [half, tall * 0.23], [half * 0.86, tall * 0.8], [0.01, tall]], x)
  for (let i = 0; i < balconies; i++) {
    const at = tall * (0.76 - i * 0.2)
    twin(c, [[half * 0.9, at - half * 1.2], [half * 1.8, at], [half * 1.8, at + half * 0.7], [half * 0.9, at + half * 0.7]], x)
  }
}

/** Town roofs in the middle distance, and a line of hills. */
function town(b: Board, seed: number, tall = 0.34, lit = 0.5) {
  const { u, w, y } = b
  hills(b, seed, 0.8)
  plain(b, 0.8, 0.04)
  houses(b, { from: -u, to: w + u, y: y + u * 0.12, tall: u * tall * 0.7, air: 0.68, lamps: lit * 0.6 })
  houses(b, { from: -u, to: w + u, y: y + u * 0.42, tall: u * tall, air: 0.52, lamps: lit })
}

/* ---------- Asia ---------- */

const kathmandu: Painter = (b) => {
  const { c, w, y, u, random } = b
  ridge(b, { seed: 71, foot: 0.7, tall: 3.4, air: 0.88, peaks: 3.4, sharp: 0.9, gap: 0.62 })
  hills(b, 4, 1.15)
  plain(b, 0.78, 0.04)
  houses(b, { from: -u, to: w + u, y: y + u * 0.18, tall: u * 0.24, air: 0.66, lamps: 0.4, flat: 0.8 })
  const at = beside(b, 2.7, 1.5)
  // Swayambhu's hill, wooded to the top.
  const top = y - u * 1.02
  set(c, 0.42)
  c.beginPath()
  c.moveTo(at - u * 4.4, y + u * 0.55)
  c.bezierCurveTo(at - u * 2.6, y + u * 0.2, at - u * 1.7, top + u * 0.05, at - u * 0.95, top)
  c.lineTo(at + u * 1.05, top)
  c.bezierCurveTo(at + u * 1.9, top + u * 0.1, at + u * 2.6, y + u * 0.2, at + u * 4.6, y + u * 0.55)
  c.fill()
  for (let i = 0; i < 26; i++) {
    const t = random() * 2 - 1
    const px = at + t * u * 2.7
    if (Math.abs(t) > 0.36) broadleaf(b, px, y + u * (0.28 - 1.15 * (1 - Math.abs(t)) ** 0.8), u * between(random, 0.34, 0.6), 0.36, 0.5)
  }
  set(c, 0.3)
  stand(c, at, top + 2, (u * 2.75) / 100, () => {
    // The mound, the box with the eyes, thirteen rings and the canopy.
    box(c, 0, 0, 66, 5)
    dome(c, 0, 5, 29, 25)
    box(c, 0, 28, 13, 3)
    box(c, 0, 31, 11, 11)
    box(c, 0, 42, 16, 2.5)
    for (let i = 0; i < 13; i++) box(c, 0, 44.5 + i * 2.5, 12.5 - i * 0.78, 2.1)
    twin(c, [[6.5, 78], [5, 80.5], [1.4, 82], [1.4, 84], [3.4, 85.5], [0.4, 92], [0.3, 100]])
    for (const side of [-1, 1]) {
      box(c, side * 39, 0, 8, 15)
      twin(c, [[5.5, 15], [2.8, 21], [1.6, 23], [0.2, 31]], side * 39)
    }
  })
  // Prayer flags from the top to the trees.
  c.lineWidth = Math.max(0.6, u * 0.012)
  for (const [dx, dy] of [[-2.1, 0.95], [-1.45, 0.4], [1.6, 0.45], [2.3, 1.05]]) {
    const [x1, y1, x2, y2] = [at, top - u * 2.6, at + dx * u, top + dy * u]
    const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2 + u * 0.42]
    c.beginPath()
    c.moveTo(x1, y1)
    c.quadraticCurveTo(mx, my, x2, y2)
    c.stroke()
    for (let i = 1; i < 20; i++) {
      const t = i / 20
      const px = (1 - t) ** 2 * x1 + 2 * t * (1 - t) * mx + t * t * x2
      const py = (1 - t) ** 2 * y1 + 2 * t * (1 - t) * my + t * t * y2
      c.fillRect(px - u * 0.03, py, u * 0.062, u * between(random, 0.07, 0.1))
    }
  }
  streets(b, 0.62, { flat: 0.8 })
  // An old temple among the new houses: three tiers, wide eaves.
  const near = beside(b, 6.3, 4.1)
  const foot = b.h - u * 0.5
  set(c, 0.02)
  stand(c, near, foot, u / 26, () => {
    for (const [level, half, tall] of [[0, 27, 20], [27, 20, 15], [48, 13, 12]] as const) {
      box(c, 0, level, half * 1.02, tall)
      c.beginPath()
      c.moveTo(-half * 1.12, level + tall - 1.5)
      c.quadraticCurveTo(-half * 0.55, level + tall + 3, -half * 0.36, level + tall + 10)
      c.lineTo(half * 0.36, level + tall + 10)
      c.quadraticCurveTo(half * 0.55, level + tall + 3, half * 1.12, level + tall - 1.5)
      c.closePath()
      c.fill()
    }
    twin(c, [[3.4, 68], [2.4, 73], [0.8, 75], [0.4, 84]])
  })
  terraces(b, 1.1)
}

const pokhara: Painter = (b) => {
  const { c, w, h, y, u, x, random } = b
  // From Lakeside: the wooded hills towards Panchase.
  ridge(b, { seed: 28, foot: 0.5, tall: 2.7, air: 0.86, peaks: 2.4, sharp: 0.3, rough: 0.44, gap: 0.6 })
  ridge(b, { seed: 61, foot: 0.1, tall: 2.5, air: 0.7, peaks: 1.9, sharp: 0.24, rough: 0.44, gap: 0.76 })
  const shoreline = ridge(b, { seed: 33, tall: 2.1, air: 0.52, peaks: 1.7, sharp: 0.16, rough: 0.44, gap: 0.9, mist: 0.24 })
  lamps(b, 26, 0.6, () => {
    const px = random() * w
    return [px, y - random() * (y - shoreline(px)) * 0.5]
  }, 0.03)
  woods(b, { seed: 44, foot: -0.05, tall: 0.28, air: 0.5 })
  // Tal Barahi's temple, on its island in the lake.
  const at = beside(b, 3.3, 2.5)
  const foot = y + u * 0.6
  set(c, 0.3)
  c.beginPath()
  c.ellipse(at, foot, u * 2.15, u * 0.13, 0, 0, TURN)
  c.fill()
  for (const [dx, tall] of [[-1.55, 1], [-1.02, 1.5], [1.12, 1.62], [1.62, 1.1], [0.72, 1.15], [-0.6, 0.95]]) broadleaf(b, at + dx * u, foot, u * tall, 0.3, 0.46)
  set(c, 0.24)
  stand(c, at + u * 0.04, foot + 1, (u * 1.75) / 50, () => {
    box(c, 0, 0, 30, 3)
    for (const [level, half, tall] of [[3, 17, 14], [22, 10.5, 11]] as const) {
      box(c, 0, level, half * 1.05, tall)
      c.beginPath()
      c.moveTo(-half * 1.14, level + tall - 1.4)
      c.quadraticCurveTo(-half * 0.6, level + tall + 2, -half * 0.36, level + tall + 8)
      c.lineTo(half * 0.36, level + tall + 8)
      c.quadraticCurveTo(half * 0.6, level + tall + 2, half * 1.14, level + tall - 1.4)
      c.closePath()
      c.fill()
    }
    twin(c, [[2.4, 40], [1.6, 44], [0.5, 45], [0.3, 51]])
    set(c, 0.24, 0.95)
    box(c, 0, 4, 3.4, 7)
    for (const px of [-11.5, 11.5]) box(c, px, 14.4, 1, 1.4)
  })
  // Painted wooden boats: one still out, two home for the night.
  canoe(b, x - u * (w > h ? 1.7 : 1.1), y + u * 0.95, u * 1.7, 0.16)
  const edge = ground(b, 61, h - u * 1.3, 0.3, 0, 0.8)
  for (const [px, long] of [[beside(b, 1.2, -0.9), 2.6], [beside(b, 3.1, 1.1), 2.7]]) {
    canoe(b, px, edge(px) - u * 0.12, u * long, 0.02, false)
    set(c, 0.02)
    for (const side of [-0.24, 0.2]) line(c, u * 0.035, [px + side * u * long, edge(px)], [px + side * u * long, edge(px) - u * 0.85])
    c.beginPath()
    c.moveTo(px - u * long * 0.33, edge(px) - u * 0.74)
    c.quadraticCurveTo(px, edge(px) - u * 1.08, px + u * long * 0.3, edge(px) - u * 0.74)
    c.fill()
  }
  const right = w * 0.96
  broadleaf(b, right, edge(right) + u * 0.4, u * 4.6, 0, 0.44)
  grass(b, edge, { tall: 0.6, each: 2.2 })
}

const agra: Painter = (b) => {
  const { c, w, h, y, u } = b
  woods(b, { seed: 18, tall: 0.42, air: 0.78 })
  const at = beside(b, 2.6, 1.3)
  set(c, 0.46)
  stand(c, at, y + 1, (u * (w > h ? 4.1 : 3.5)) / 73, () => {
    box(c, 0, 0, 150, 4)
    box(c, 0, 4, 96, 5)
    twin(c, [[28, 9], [28, 34], [26.5, 36]])
    box(c, 0, 9, 21, 30.5)
    for (const side of [-1, 1]) {
      box(c, side * 11, 38, 1.6, 6)
      box(c, side * 27.5, 34, 1.4, 6)
      // The small kiosks beside the great dome.
      box(c, side * 17.5, 36, 8, 4)
      dome(c, side * 17.5, 40, 4.4, 7, 'full')
      minaret(c, side * 46, 42, 2, 2)
      dome(c, side * 46, 37.5, 2.5, 5, 'full')
      // The mosque and its twin.
      box(c, side * 66, 4, 18, 11)
      dome(c, side * 66, 15, 5, 7, 'full')
      dome(c, side * 59.5, 15, 2.6, 4, 'full')
      dome(c, side * 72.5, 15, 2.6, 4, 'full')
    }
    twin(c, [[10.8, 36], [10.8, 42.5]])
    dome(c, 0, 42, 11.6, 24, 'full')
    twin(c, [[1.2, 65], [0.8, 68], [0.3, 74]])
    // Doorways, a shade darker than the marble.
    set(c, 0.34)
    arch(c, 0, 9, 13, 24, true)
    for (const side of [-1, 1]) for (const level of [9, 22]) for (const dx of [15.4, 23]) arch(c, side * dx, level, 5, 10, true)
  })
  for (let i = 0; i < 6; i++) for (const way of [-1, 1]) cypress(b, at + way * u * (3.4 + i * 0.5), y + 2, u * 0.75, 0.44, 0.1)
  canoe(b, b.x - u * (w > h ? 2.6 : 1.5), y + u * 0.95, u * 1.9, 0.14)
  const edge = ground(b, 52, h - u * 1.3, 0.2, 0, -0.6)
  grass(b, edge, { tall: 1.15, each: 2.1 })
  const right = w * 0.97
  broadleaf(b, right, edge(right) + u * 0.4, u * 4.4, 0, 0.42)
}

/** The curved tower of a North Indian temple. */
function shikhara(c: Ink, x: number, tall: number, half: number) {
  c.beginPath()
  c.moveTo(x - half, 0)
  c.bezierCurveTo(x - half, tall * 0.45, x - half * 0.62, tall * 0.74, x - half * 0.3, tall * 0.86)
  c.lineTo(x + half * 0.3, tall * 0.86)
  c.bezierCurveTo(x + half * 0.62, tall * 0.74, x + half, tall * 0.45, x + half, 0)
  c.fill()
  twin(c, [[half * 0.5, tall * 0.86], [half * 0.5, tall * 0.9], [half * 0.2, tall * 0.93], [half * 0.06, tall]], x)
}

const varanasi: Painter = (b) => {
  const { c, w, h, y, u, random } = b
  // Steps down to the river, with tall old houses and temple towers above them.
  for (const [air, tall, lamp] of [[0.66, 1.7, 0.3], [0.44, 1.35, 0.5]] as const) {
    for (let px = -u * random(); px < w + u; ) {
      const wide = u * between(random, 0.5, 1.15)
      const high = u * tall * between(random, 0.55, 1)
      if (random() < 0.3) {
        set(c, air)
        stand(c, px + wide / 2, y, 1, () => {
          box(c, 0, 0, wide * 0.9, high * 0.45)
          c.translate(0, high * 0.4)
          shikhara(c, 0, high * 0.95, wide * 0.27)
          for (const side of [-1, 1]) shikhara(c, side * wide * 0.3, high * 0.5, wide * 0.14)
        })
      } else {
        set(c, air)
        c.fillRect(px, y - high, wide + 1, high + 1)
        for (let i = 0; i < 4; i++) if (random() < 0.6) c.fillRect(px + (wide * i) / 4 + 1, y - high - u * 0.06, wide * 0.12, u * 0.07)
        if (random() < 0.4) stand(c, px + wide * 0.5, y - high, 1, () => dome(c, 0, 0, wide * 0.16, wide * 0.24, 'full'))
        windows(b, px, y - high, wide, high, Math.max(3.2, u * 0.12), air, lamp)
      }
      px += wide
    }
  }
  set(c, 0.42)
  for (let i = 0; i < 6; i++) c.fillRect(0, y - u * (0.3 - i * 0.055), w, u * 0.04)
  c.fillRect(0, y - u * 0.05, w, u * 0.08)
  // The evening lamps, along the lowest steps.
  lamps(b, Math.round(w / u) * 9, 0.42, () => [random() * w, y - u * between(random, 0.02, 0.26)], 0.032)
  for (const [dx, dy, long, flip] of [[-3.4, 0.5, 1.2, false], [-1.1, 0.78, 1.7, true], [1.7, 0.62, 1.4, false], [4.2, 0.9, 1.7, true]] as const) canoe(b, b.x + dx * u, y + dy * u, long * u, 0.22, dx !== 1.7, flip)
  const near = h - u * 1.15
  canoe(b, beside(b, 3.4, 2), near, u * 4.4, 0.03, true, true)
  set(c, 0.03, 0.9)
  c.fillRect(beside(b, 3.4, 2) + u * 0.2, near - u * 0.35, u * 0.09, u * 0.12)
}

const lhasa: Painter = (b) => {
  const { c, w, h, y, u, random } = b
  ridge(b, { seed: 71, foot: 0.5, tall: 4, air: 0.86, peaks: 2.6, sharp: 0.7, gap: 0.6 })
  ridge(b, { seed: 40, tall: 2, air: 0.7, peaks: 3, sharp: 0.6, gap: 0.62 })
  plain(b, 0.78, 0.04)
  const at = beside(b, 3.2, 1.7)
  set(c, 0.42)
  c.beginPath()
  c.moveTo(at - u * 4.6, y + u * 0.4)
  c.bezierCurveTo(at - u * 3.4, y - u * 0.1, at - u * 2.8, y - u * 0.75, at - u * 2.1, y - u * 0.85)
  c.lineTo(at + u * 2.1, y - u * 0.8)
  c.bezierCurveTo(at + u * 2.9, y - u * 0.6, at + u * 3.5, y, at + u * 4.8, y + u * 0.4)
  c.fill()
  set(c, 0.32)
  // Walls that lean in, one block above another, with the red palace in the middle.
  const wall = (x: number, foot: number, half: number, tall: number) => twin(c, [[half, foot], [half * 0.93, foot + tall], [half * 0.96, foot + tall], [half * 0.96, foot + tall + 1.2]], x)
  stand(c, at, y - u * 0.72, (u * 2.5) / 100, () => {
    wall(-62, -8, 24, 26)
    wall(-36, -10, 19, 46)
    wall(-10, -10, 16, 54)
    wall(20, -10, 26, 74)
    wall(52, -10, 17, 52)
    wall(74, -10, 13, 30)
    for (const [x, foot] of [[9, 65], [24, 65], [35, 65], [-10, 45]]) twin(c, [[5.5, foot], [6.5, foot + 1], [2.6, foot + 5], [0.3, foot + 9]], x)
    line(c, 3, [-88, -24], [-46, -8], [-70, 6], [-34, 12])
  })
  const k = (u * 2.5) / 100
  for (const [x, foot, half, tall] of [[-62, -8, 24, 26], [-36, -10, 19, 46], [-10, -10, 16, 54], [20, -10, 26, 74], [52, -10, 17, 52], [74, -10, 13, 30]])
    windows(b, at + (x - half * 0.86) * k, y - u * 0.72 - (foot + tall) * k, half * 1.72 * k, tall * 0.8 * k, Math.max(3.4, u * 0.13), 0.32, 0.7)
  streets(b, 0.6, { flat: 1, to: 1.6 })
  const edge = ground(b, 81, h - u * 1.4, 0.45, 0, 1.6)
  const pole = b.w > b.h ? w * 0.9 : w * 0.92
  set(c, 0)
  for (let i = 0; i < 4; i++) {
    const px = pole + (i - 1.4) * u * 0.42
    const tall = u * between(random, 2.2, 3.1)
    line(c, u * 0.04, [px, edge(px) + 3], [px, edge(px) - tall])
    c.beginPath()
    c.moveTo(px, edge(px) - tall)
    for (let k2 = 0; k2 <= 10; k2++) c.lineTo(px - u * (0.26 + 0.05 * Math.sin(k2 * 1.6 + i)), edge(px) - tall * (1 - k2 * 0.07))
    c.lineTo(px, edge(px) - tall * 0.3)
    c.fill()
  }
  grass(b, edge, { tall: 0.4, each: 2.6 })
}

/** A tower like a lotus bud. */
function bud(c: Ink, x: number, foot: number, tall: number, half: number) {
  const steps = 9
  for (let i = 0; i < steps; i++) {
    const t = i / steps
    const wide = half * (1 - t ** 1.9) ** 0.7
    twin(c, [[wide, foot + tall * t * 0.92], [wide * 0.92, foot + tall * (t * 0.92 + 0.1)]], x)
  }
  twin(c, [[half * 0.22, foot + tall * 0.86], [0.1, foot + tall]], x)
}

const siemReap: Painter = (b) => {
  const { c, w, h, y, u } = b
  woods(b, { seed: 53, tall: 0.8, air: 0.76, kind: 'palm' })
  const at = beside(b, 2.8, 1.4)
  set(c, 0.46)
  stand(c, at, y + 1, (u * (w > h ? 3.7 : 3.2)) / 65, () => {
    box(c, 0, 0, 150, 5)
    box(c, 0, 5, 108, 5)
    box(c, 0, 10, 74, 5)
    box(c, 0, 15, 50, 6)
    for (const side of [-1, 1]) {
      bud(c, side * 21, 19, 27, 5.6)
      bud(c, side * 43, 10, 21, 5)
      bud(c, side * 66, 5, 13, 4.4)
      c.beginPath()
      c.moveTo(side * 74, 5)
      c.lineTo(side * 62, 11)
      c.lineTo(side * 30, 11)
      c.lineTo(side * 30, 5)
      c.fill()
    }
    bud(c, 0, 20, 45, 7.6)
    cut(c, () => {
      for (let i = -11; i <= 11; i++) if (Math.abs(i) > 1) c.fillRect(i * 4.6 - 0.7, 6.2, 1.4, 2.6)
    })
  })
  for (const [dx, tall, lean] of [[-3.5, 2.2, 0.1], [-4.4, 1.7, -0.1], [4.6, 2.4, -0.1], [5.7, 1.9, 0.12]]) palm(b, at + dx * u, y + 2, u * tall, lean, 0.44)
  const edge = ground(b, 72, h - u * 1.2, 0.25)
  // Lilies on the pond.
  set(c, 0.16)
  for (let i = 0; i < 26; i++) {
    const t = b.random()
    const px = w * b.random()
    c.beginPath()
    c.ellipse(px, lerp(y + u * 0.9, h - u * 1.2, t), u * 0.22 * (0.4 + t), u * 0.045 * (0.4 + t), 0, 0, TURN)
    c.fill()
  }
  grass(b, edge, { tall: 0.8, each: 2.1 })
  const right = w * 0.96
  palm(b, right, edge(right) + u * 0.4, u * 5.2, -0.17)
}

const bangkok: Painter = (b) => {
  const { c, w, h, y, u } = b
  towers(b, { from: -u, to: w + u, y, tall: u * 1.3, air: 0.84, lamps: 0.2 })
  woods(b, { seed: 24, tall: 0.35, air: 0.6 })
  const at = beside(b, 2.7, 1.5)
  set(c, 0.42)
  const prang = (x: number, tall: number, half: number) => {
    twin(c, [[half * 2.1, 0], [half * 2.1, tall * 0.07], [half * 1.7, tall * 0.08], [half * 1.7, tall * 0.17], [half * 1.32, tall * 0.18], [half * 1.32, tall * 0.29], [half, tall * 0.31], [half, tall * 0.45], [half * 0.72, tall * 0.47], [half * 0.74, tall * 0.66], [half * 0.56, tall * 0.8], [half * 0.28, tall * 0.88], [half * 0.09, tall * 0.905], [half * 0.05, tall]], x)
    line(c, tall * 0.009, [x - half * 0.26, tall * 0.94], [x, tall * 0.915], [x + half * 0.26, tall * 0.94])
  }
  stand(c, at, y + 1, (u * 4.1) / 82, () => {
    box(c, 0, 0, 96, 3)
    prang(0, 82, 12)
    for (const side of [-1, 1]) {
      prang(side * 32, 34, 4.4)
      // Temple roofs with horns.
      const x = side * 58
      box(c, x, 0, 16, 9)
      for (const [level, half] of [[8, 12], [13, 9]]) {
        c.beginPath()
        c.moveTo(x - half, level)
        c.quadraticCurveTo(x - half * 0.4, level + 4, x, level + 14)
        c.quadraticCurveTo(x + half * 0.4, level + 4, x + half, level)
        c.fill()
      }
      line(c, 0.7, [x, 26], [x + side * 2, 31])
    }
  })
  houses(b, { from: -u, to: at - u * 3.8, y: y + 1, tall: u * 0.32, air: 0.5, lamps: 0.7 })
  houses(b, { from: at + u * 3.8, to: w + u, y: y + 1, tall: u * 0.32, air: 0.5, lamps: 0.7 })
  // A long-tail boat, prow up.
  const [bx, by] = [b.x - u * (w > h ? 1.8 : 1), y + u * 1.05]
  set(c, 0.14)
  stand(c, bx, by, u / 38, () => {
    c.beginPath()
    c.moveTo(-52, 5)
    c.quadraticCurveTo(-10, -1, 30, 3)
    c.quadraticCurveTo(46, 6, 58, 20)
    c.quadraticCurveTo(48, 0, 34, -5)
    c.lineTo(-46, -5)
    c.closePath()
    c.fill()
    for (const x of [-34, -14, 6]) box(c, x, 0, 1.2, 14)
    c.beginPath()
    c.moveTo(-42, 13)
    c.quadraticCurveTo(-14, 20, 14, 13)
    c.lineTo(14, 11.5)
    c.quadraticCurveTo(-14, 17, -42, 11.5)
    c.fill()
    line(c, 1.1, [-50, 4], [-72, -6])
  })
  figure(c, WALKER, bx - u * 1.28, by - u * 0.05, u * 0.5)
  embankment(b)
  palm(b, w * 0.96, h - u * 1.1, u * 5, -0.18)
}

const kualaLumpur: Painter = (b) => {
  const { c, w, h, y, u, random } = b
  hills(b, 7, 0.8)
  plain(b, 0.8, 0.04)
  towers(b, { from: -u, to: w + u, y: y + 2, tall: u * 1.8, air: 0.72, lamps: 0.25 })
  towers(b, { from: -u, to: w + u, y: y + 2, tall: u * 1.3, air: 0.56, lamps: 0.4 })
  const at = beside(b, 2.4, 1.3)
  const k = (u * 5.4) / 452
  const half = [[23, 0], [23, 252], [20.5, 255], [20.5, 312], [17.5, 315], [17.5, 350], [13.5, 354], [13.5, 380], [8.5, 384], [7, 402], [3, 410], [1.2, 416], [0.7, 452]] as const
  set(c, 0.34)
  stand(c, at, y + 2, k, () => {
    for (const side of [-1, 1]) {
      twin(c, half, side * 33)
      for (let level = 24; level < 384; level += 15) box(c, side * 33, level, 2 * (level < 252 ? 24.2 : level < 312 ? 21.6 : level < 350 ? 18.6 : 14.6), 4)
      box(c, side * 62, 0, 22, 190)
    }
    // The bridge between them, and its legs.
    c.fillRect(-12, 170, 24, 9)
    line(c, 2.6, [-12, 116], [0, 168], [12, 116])
  })
  for (const side of [-1, 1]) windows(b, at + (side * 33 - 21) * k, y + 2 - 376 * k, 42 * k, 372 * k, Math.max(3, u * 0.085), 0.34, 0.62)
  // The telecom tower on its hill.
  const mast = beside(b, 6.6, -3.2)
  set(c, 0.62)
  stand(c, mast, y, (u * 3.6) / 421, () => {
    twin(c, [[12, 0], [6.5, 40], [5, 276], [15, 296], [17, 312], [15, 326], [7, 336], [3, 345], [1.6, 421]])
  })
  streets(b, 0.4, { flat: 0.6, to: 1.7 })
  ground(b, 92, h - u * 1.1, 0.2)
  for (let px = -u * 0.5; px < w + u; px += u * between(random, 0.8, 1.5)) if (random() < 0.5) palm(b, px, h - u * 0.9, u * between(random, 1.7, 2.7), between(random, -0.12, 0.12))
    else broadleaf(b, px, h - u * 0.8, u * between(random, 1.4, 2.1), 0, 0.5)
}

const singapore: Painter = (b) => {
  const { c, w, y, u } = b
  towers(b, { from: -u, to: w + u, y, tall: u * 2.6, air: 0.8, lamps: 0.22, shape: (t) => 0.35 + 0.65 * Math.abs(Math.sin(t * 5.2 + 0.4)) })
  const at = beside(b, 3.6, 2.6)
  const k = (u * (w > b.h ? 3.1 : 2.7)) / 207
  set(c, 0.42)
  stand(c, at, y + 1, k, () => {
    for (const x of [-88, 0, 88]) {
      // Each tower is a pair of slabs leaning together.
      c.beginPath()
      c.moveTo(x - 32, 0)
      c.quadraticCurveTo(x - 16, 90, x - 15, 193)
      c.lineTo(x + 15, 193)
      c.lineTo(x + 24, 0)
      c.lineTo(x + 6, 0)
      c.quadraticCurveTo(x - 2, 70, x - 1, 96)
      c.quadraticCurveTo(x - 6, 60, x - 14, 0)
      c.fill()
    }
    // The garden that lies across them like a boat.
    c.beginPath()
    c.moveTo(-176, 206)
    c.quadraticCurveTo(-158, 192, -110, 192)
    c.lineTo(108, 192)
    c.quadraticCurveTo(122, 193, 128, 206)
    c.closePath()
    c.fill()
    for (let i = 0; i < 12; i++) dome(c, -140 + i * 21, 205, 6, 9)
    // The lotus museum.
    for (let i = -3; i <= 3; i++) {
      c.beginPath()
      c.moveTo(-318, 0)
      c.quadraticCurveTo(-318 + i * 13, 10, -318 + i * 18, 50 - Math.abs(i) * 7)
      c.quadraticCurveTo(-318 + i * 5, 24, -312, 0)
      c.fill()
    }
  })
  for (const x of [-88, 0, 88]) windows(b, at + (x - 14) * k, y - 188 * k, 28 * k, 150 * k, Math.max(3, u * 0.09), 0.42, 0.6)
  // The big wheel.
  const [fx, r] = [beside(b, -4.7, -3.6), u * 1.05]
  set(c, 0.56)
  c.lineWidth = Math.max(1, u * 0.03)
  c.beginPath()
  c.arc(fx, y - r * 1.12, r, 0, TURN)
  c.stroke()
  c.lineWidth = Math.max(0.5, u * 0.007)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TURN
    line(c, c.lineWidth, [fx, y - r * 1.12], [fx + Math.cos(a) * r, y - r * 1.12 + Math.sin(a) * r])
    c.fillStyle = far(0.56, 0.9)
    c.fillRect(fx + Math.cos(a) * r - u * 0.03, y - r * 1.12 + Math.sin(a) * r - u * 0.03, u * 0.06, u * 0.06)
  }
  set(c, 0.56)
  line(c, u * 0.05, [fx - r * 0.42, y], [fx, y - r * 1.12], [fx + r * 0.42, y])
  c.fillRect(0, y - u * 0.05, w, u * 0.09)
  embankment(b)
}

const shanghai: Painter = (b) => {
  const { c, w, h, y, u } = b
  towers(b, { from: -u, to: w + u, y, tall: u * 2.2, air: 0.8, lamps: 0.2 })
  towers(b, { from: -u, to: w + u, y, tall: u * 1.5, air: 0.62, lamps: 0.34 })
  const k = (u * (w > h ? 5.4 : 5)) / 632
  const at = beside(b, 3, 1.7)
  set(c, 0.5)
  stand(c, at + 135 * k, y + 1, k, () => {
    // The tall twisted one, the bottle opener and the pagoda.
    c.beginPath()
    c.moveTo(-42, 0)
    c.bezierCurveTo(-40, 240, -30, 460, -17, 612)
    c.lineTo(15, 632)
    c.bezierCurveTo(24, 470, 38, 250, 42, 0)
    c.fill()
    c.beginPath()
    c.moveTo(66, 0)
    c.lineTo(74, 300)
    c.lineTo(84, 492)
    c.lineTo(116, 492)
    c.lineTo(126, 300)
    c.lineTo(134, 0)
    c.fill()
    for (let i = 0; i < 12; i++) box(c, -98, 0, 54 * (1 - (i / 12) ** 2 * 0.75), 90 + i * 25)
    twin(c, [[6, 360], [2, 390], [1, 421]], -98)
  })
  cut(c, () => stand(c, at + 135 * k, y + 1, k, () => {
    c.beginPath()
    c.moveTo(91, 448)
    c.lineTo(88, 480)
    c.lineTo(112, 480)
    c.lineTo(109, 448)
    c.fill()
  }))
  windows(b, at + 104 * k, y - 560 * k, 58 * k, 540 * k, Math.max(3, u * 0.085), 0.5, 0.5)
  windows(b, at + 206 * k, y - 430 * k, 58 * k, 420 * k, Math.max(3, u * 0.085), 0.5, 0.5)
  windows(b, at + 14 * k, y - 330 * k, 46 * k, 320 * k, Math.max(3, u * 0.085), 0.5, 0.5)
  set(c, 0.34)
  stand(c, at - 150 * k, y + 1, k, () => {
    // Pearls on three columns.
    for (const x of [-13, 0, 13]) box(c, x, 0, 8, 280)
    line(c, 9, [-62, 0], [-14, 92])
    line(c, 9, [62, 0], [14, 92])
    const ball = (level: number, r: number) => {
      c.beginPath()
      c.arc(0, level, r, 0, TURN)
      c.fill()
    }
    ball(94, 31)
    for (let i = 0; i < 5; i++) ball(150 + i * 23, 8)
    ball(273, 25)
    twin(c, [[7, 290], [6, 335]])
    ball(342, 10)
    twin(c, [[4, 350], [2.4, 400], [0.9, 468]])
  })
  set(c, 0.34, 0.95)
  for (const [level, r] of [[94, 27], [273, 21]]) for (let i = -3; i <= 3; i++) c.fillRect(at - 150 * k + (i * r * k) / 3.6, y - level * k, u * 0.045, u * 0.05)
  set(c, 0.4)
  c.fillRect(0, y - u * 0.05, w, u * 0.09)
  embankment(b)
}

const tokyo: Painter = (b) => {
  const { c, w, h, y, u } = b
  const at = beside(b, -1.4, -0.7)
  // Fuji lies west-south-west of the city, and a hundred kilometres off.
  set(c, 0.84)
  c.beginPath()
  c.moveTo(at - u * 7, y + 1)
  c.bezierCurveTo(at - u * 3.6, y - u * 0.7, at - u * 1.7, y - u * 2.1, at - u * 0.66, y - u * 3.5)
  for (const [dx, dy] of [[-0.42, 3.42], [-0.2, 3.5], [0.08, 3.4], [0.36, 3.47], [0.62, 3.42]]) c.lineTo(at + dx * u, y - dy * u)
  c.bezierCurveTo(at + u * 1.7, y - u * 2.1, at + u * 3.7, y - u * 0.7, at + u * 7.4, y + 1)
  c.fill()
  ridge(b, { seed: 16, tall: 0.6, air: 0.74, peaks: 4, sharp: 0.4 })
  plain(b, 0.8, 0.04)
  towers(b, { from: -u, to: w + u, y: y + u * 0.1, tall: u * 1.3, air: 0.64, lamps: 0.3 })
  towers(b, { from: -u, to: w + u, y: y + u * 0.4, tall: u * 1.05, air: 0.46, lamps: 0.45 })
  const tower = beside(b, 3.3, 2.6)
  const k = (u * 5) / 333
  set(c, 0.24)
  stand(c, tower, y + u * 0.5, k, () => {
    twin(c, [[47, 0], [33, 45], [22, 95], [14.5, 140], [14.5, 144], [18, 146], [18, 158], [13, 160], [9, 200], [6.5, 244], [9, 246], [9, 256], [5, 258], [4, 270], [1.6, 300], [0.8, 333]])
    cut(c, () => {
      c.beginPath()
      c.moveTo(-30, 0)
      c.bezierCurveTo(-26, 18, -14, 34, 0, 34)
      c.bezierCurveTo(14, 34, 26, 18, 30, 0)
      c.fill()
      for (const [low, high, half] of [[52, 88, 17], [100, 134, 9.5], [168, 200, 5.4], [208, 238, 3.8]]) {
        line(c, 2.2, [-half, low], [half, high])
        line(c, 2.2, [half, low], [-half, high])
      }
    })
  })
  lamps(b, 34, 0.24, () => {
    const t = b.random()
    const half = lerp(38, 5, t ** 0.6)
    return [tower + (b.random() < 0.5 ? -1 : 1) * half * k * between(b.random, 0.7, 1), y + u * 0.5 - t * 250 * k]
  }, 0.04)
  streets(b, 0.75, { flat: 0.7 })
  // A five-storey pagoda among the trees.
  const foot = h - u * 1.2
  const temple = w > h ? w * 0.9 : w * 0.14
  set(c, 0)
  stand(c, temple, foot + 3, (u * 3.6) / 55, () => {
    for (let i = 0; i < 5; i++) {
      const level = i * 7.4
      box(c, 0, level, 10.5 - i * 0.8, 6)
      c.beginPath()
      const half = 11.8 - i * 1.15
      c.moveTo(-half, level + 5.6)
      c.quadraticCurveTo(-half * 0.6, level + 5.9, -half * 0.42, level + 8.4)
      c.lineTo(half * 0.42, level + 8.4)
      c.quadraticCurveTo(half * 0.6, level + 5.9, half, level + 5.6)
      c.fill()
    }
    twin(c, [[1.6, 37], [0.7, 40], [0.6, 55]])
    for (let i = 0; i < 6; i++) box(c, 0, 41 + i * 1.9, 3 - i * 0.24, 0.8)
  })
  ground(b, 38, foot, 0.2)
  for (let px = -u * 0.4; px < w + u; px += u * between(b.random, 0.9, 1.6)) if (Math.abs(px - temple) > u * 0.8) broadleaf(b, px, foot + u * 0.3, u * between(b.random, 1, 1.7), 0, 0.52)
}

const dubai: Painter = (b) => {
  const { c, w, h, y, u } = b
  // The marina, further down the coast.
  towers(b, { from: beside(b, 4.2, 3.2), to: w + u, y, tall: u * 1.9, air: 0.76, lamps: 0.3 })
  const at = beside(b, 2.3, 1.7)
  const k = (u * 4.4) / 321
  set(c, 0.4)
  c.fillRect(at - u * 1, y - u * 0.05, u * 2.9, u * 0.12)
  stand(c, at, y, k, () => {
    // The hotel like a sail: a mast, and cloth full of wind.
    line(c, 4.5, [-2, 0], [-2, 321])
    c.beginPath()
    c.moveTo(2, 8)
    c.lineTo(2, 268)
    c.bezierCurveTo(40, 232, 74, 130, 70, 8)
    c.fill()
    c.beginPath()
    c.moveTo(0, 292)
    c.bezierCurveTo(50, 250, 92, 130, 86, 0)
    c.lineTo(80, 0)
    c.bezierCurveTo(84, 126, 44, 242, 0, 282)
    c.fill()
    c.beginPath()
    c.ellipse(-24, 212, 22, 3.6, 0, 0, TURN)
    c.fill()
    line(c, 3, [-2, 190], [-26, 209])
    c.fillRect(16, 186, 66, 8)
  })
  windows(b, at + 6 * k, y - 210 * k, 58 * k, 200 * k, Math.max(3.2, u * 0.11), 0.4, 0.75)
  // Two dhows on their way in.
  for (const [dx, dy, size, flip] of [[-2.4, 0.3, 0.95, false], [-4.1, 0.16, 0.62, false]] as const) {
    set(c, 0.34)
    stand(c, b.x + dx * u, y + dy * u, (u * size) / 100, () => {
      c.beginPath()
      c.moveTo(-60, 16)
      c.quadraticCurveTo(-10, 2, 62, 24)
      c.quadraticCurveTo(48, -6, 34, -8)
      c.lineTo(-44, -8)
      c.closePath()
      c.fill()
      line(c, 3, [2, 6], [4, 104])
      c.beginPath()
      c.moveTo(-34, 22)
      c.quadraticCurveTo(18, 64, 34, 118)
      c.quadraticCurveTo(56, 60, 40, 20)
      c.closePath()
      c.fill()
    }, flip)
  }
  const edge = ground(b, 4, h - u * 1.7, 0.14, 0, -1)
  const right = w * 0.97
  palm(b, right, edge(right) + u * 0.3, u * 5, -0.06)
  palm(b, right - u * 1.3, edge(right) + u * 0.3, u * 3.3, -0.08)
  if (w > h) palm(b, u * 0.8, edge(0) + u * 0.4, u * 4, 0.1)
  grass(b, edge, { from: right - u * 2.2, tall: 0.45, each: 3 })
}

const bali: Painter = (b) => {
  const { c, w, h, y, u, x } = b
  // Tanah Lot: a temple on a rock that is an island at high tide.
  const at = beside(b, 3.3, 2.1)
  const foot = y + u * 0.72
  const crag = wander(14)
  const outline = [[-2.5, 0], [-2.35, 0.5], [-2.05, 0.72], [-1.85, 1.3], [-1.2, 1.52], [0, 1.6], [1.1, 1.5], [1.7, 1.24], [1.95, 0.7], [2.5, 0.42], [2.7, 0]]
  const top = (dx: number) => {
    const i = Math.max(1, outline.findIndex(([px]) => px >= dx))
    const [[x1, y1], [x2, y2]] = [outline[i - 1], outline[i]]
    return lerp(y1, y2, (dx - x1) / (x2 - x1)) + crag(dx * 7 + 60) * 0.07
  }
  set(c, 0.24)
  c.beginPath()
  for (let dx = -2.5; dx <= 2.7; dx += 0.03) c.lineTo(at + dx * u, foot - top(dx) * u)
  c.lineTo(at + 2.7 * u, foot + u * 0.08)
  c.lineTo(at - 2.5 * u, foot + u * 0.08)
  c.fill()
  for (const [dx, tall] of [[-1.55, 0.9], [-1.1, 1.15], [0.95, 1.2], [1.42, 0.95]]) broadleaf(b, at + dx * u, foot - u * top(dx) + 2, u * tall, 0.24, 0.5)
  /** Roofs of black palm fibre, always an odd number of them. */
  const meru = (dx: number, tiers: number, size: number) =>
    stand(c, at + dx * u, foot - u * 1.5, (u * size) / 40, () => {
      set(c, 0.22)
      box(c, 0, -4, 15, 11)
      for (let i = 0; i < tiers; i++) {
        const [level, half] = [6 + i * 6.4, 13 - i * (9 / tiers)]
        box(c, 0, level, half * 0.7, 6.6)
        c.beginPath()
        c.moveTo(-half, level)
        c.quadraticCurveTo(-half * 0.62, level + 3.4, -half * 0.3, level + 5)
        c.lineTo(half * 0.3, level + 5)
        c.quadraticCurveTo(half * 0.62, level + 3.4, half, level)
        c.closePath()
        c.fill()
      }
      twin(c, [[1.6, 5 + tiers * 6.4], [0.3, 12 + tiers * 6.4]])
    })
  meru(-0.35, 5, 1.35)
  meru(0.42, 3, 1.2)
  // Waves breaking on the reef.
  set(c, 0.5)
  for (let i = 0; i < 7; i++) c.fillRect(at + u * between(b.random, -3.8, 2.8), foot + u * between(b.random, 0.04, 0.16), u * between(b.random, 0.4, 1.1), Math.max(1, u * 0.02))
  sail(b, x - u * (w > h ? 3 : 2), y + u * 0.2, u * 0.66, 0.4)
  const edge = ground(b, 4, h - u * 1.6, 0.3, 0.02, -1.2)
  const right = w * 0.95
  palm(b, right, edge(right) + u * 0.4, u * 5.6, -0.2)
  if (w > h) palm(b, u * 0.7, edge(0) + u * 0.4, u * 4.4, 0.14)
  // Umbrellas put out for a ceremony.
  for (const dx of [0, 0.75]) {
    const px = beside(b, -0.9, -2.4) + dx * u
    set(c, 0)
    line(c, u * 0.035, [px, edge(px) + 3], [px, edge(px) - u * 1.5])
    c.beginPath()
    c.moveTo(px - u * 0.36, edge(px) - u * 1.18)
    c.quadraticCurveTo(px, edge(px) - u * 1.62, px + u * 0.36, edge(px) - u * 1.18)
    c.fill()
    for (let i = -4; i <= 4; i++) line(c, Math.max(0.6, u * 0.014), [px + i * u * 0.085, edge(px) - u * 1.18], [px + i * u * 0.085, edge(px) - u * 1.06])
  }
  grass(b, edge, { tall: 0.6, each: 2.2 })
}

/* ---------- Africa ---------- */

const giza: Painter = (b) => {
  const { c, w, h, y, u } = b
  plain(b, 0.86, 0.06)
  ridge(b, { seed: 12, foot: -0.4, tall: 0.6, air: 0.74, peaks: 2.2, sharp: 1, rough: 0.2, to: h })
  // Khufu, Khafre with the last of its casing, and Menkaure.
  const pyramid = (at: number, half: number, tall: number, foot: number, air: number, cap = false) => {
    set(c, air)
    c.beginPath()
    c.moveTo(at - half * u, y + foot * u)
    const steps = 34
    for (let i = 1; i < steps; i++) {
      const t = i / steps
      c.lineTo(at - half * u * (1 - t) - (i % 2 ? 0 : u * 0.012), y + foot * u - tall * u * (i % 2 ? t : t - 0.4 / steps))
    }
    c.lineTo(at, y + foot * u - tall * u)
    c.lineTo(at + half * u, y + foot * u)
    c.fill()
    // The side turned away from the light.
    set(c, air - 0.12)
    c.beginPath()
    c.moveTo(at, y + foot * u - tall * u)
    c.lineTo(at + half * u, y + foot * u)
    c.lineTo(at + half * u * 0.34, y + foot * u)
    c.fill()
    if (!cap) return
    set(c, air + 0.1)
    c.beginPath()
    c.moveTo(at, y + foot * u - tall * u - 1)
    c.lineTo(at - half * u * 0.22, y + foot * u - tall * u * 0.79)
    c.lineTo(at - half * u * 0.1, y + foot * u - tall * u * 0.76)
    c.lineTo(at + half * u * 0.06, y + foot * u - tall * u * 0.8)
    c.lineTo(at + half * u * 0.22, y + foot * u - tall * u * 0.775)
    c.fill()
  }
  const wide = w > h
  pyramid(beside(b, 5.4, 3.7), 1.5, 1.9, 0.3, 0.66)
  pyramid(beside(b, 2.5, 1.7), 2.5, 3.2, 0.42, 0.56, true)
  pyramid(beside(b, wide ? -2.9 : -2.2, -2.2), 2.7, 3.45, 0.58, 0.46)
  const crest = ridge(b, { seed: 47, foot: -1.7, tall: 1.05, air: 0.2, peaks: 1.7, sharp: 1, rough: 0.16, to: h, mist: 0 })
  set(c, 0.1)
  for (let i = 0; i < 3; i++) {
    const px = beside(b, 1.4 - i * 1.3, 0.9 - i * 1.25)
    figure(c, CAMEL, px, crest(px) + 2, u * 0.95)
  }
  const guide = beside(b, 2.35, 1.85)
  figure(c, WALKER, guide, crest(guide) + 2, u * 0.68)
  const edge = ridge(b, { seed: 66, foot: -3.4, tall: 1.2, air: 0.02, peaks: 1.2, sharp: 1, rough: 0.14, to: h, mist: 0 })
  const right = w * (wide ? 0.92 : 0.9)
  palm(b, right, edge(right) + 3, u * 4.3, 0.08)
  palm(b, right - u * 0.8, edge(right) + 3, u * 3.2, -0.12)
  grass(b, edge, { from: right - u * 1.5, to: right + u * 1.5, tall: 0.5, each: 3 })
}

const marrakesh: Painter = (b) => {
  const { c, w, h, y, u, random } = b
  hills(b, 15, 0.8)
  plain(b, 0.8, 0.04)
  houses(b, { from: -u, to: w + u, y: y + u * 0.1, tall: u * 0.34, air: 0.66, lamps: 0.4, flat: 1 })
  const at = beside(b, 2.5, 1.5)
  const k = (u * 4.9) / 77
  set(c, 0.34)
  stand(c, at, y + u * 0.35, k, () => {
    box(c, 0, 0, 13, 59)
    // Stepped battlements, a lantern, and three balls on a pole.
    for (let i = 0; i < 5; i++) box(c, -5.2 + i * 2.6, 59, 1.5, 2.4)
    box(c, 0, 59, 6.6, 9)
    for (let i = 0; i < 4; i++) box(c, -2.4 + i * 1.6, 68, 0.9, 1.2)
    dome(c, 0, 68, 2.7, 4)
    line(c, 0.5, [0, 71], [0, 79])
    for (const [level, r] of [[72.8, 0.95], [74.8, 0.75], [76.4, 0.5]]) {
      c.beginPath()
      c.arc(0, level, r, 0, TURN)
      c.fill()
    }
    set(c, 0.34, 0.9)
    for (const level of [44, 30, 16]) for (const x of [-2.6, 2.6]) arch(c, x, level, 1.7, 4.4, true)
    set(c, 0.3)
    box(c, -26, 0, 40, 10)
    for (let i = 0; i < 14; i++) box(c, -44.5 + i * 2.85, 10, 1.5, 1.7)
  })
  streets(b, 0.7, { flat: 1 })
  for (let i = 0; i < 11; i++) {
    const px = w * random()
    if (Math.abs(px - at) > u * 1.1) palm(b, px, y + u * between(random, 0.5, 0.9), u * between(random, 1.3, 2.3), between(random, -0.12, 0.12), 0.24)
  }
  // The city wall, close by.
  const top = h - u * 1.35
  set(c, 0.02)
  c.fillRect(0, top, w, h - top)
  for (let px = 0; px < w; px += u * 0.5) {
    c.fillRect(px, top - u * 0.24, u * 0.28, u * 0.26)
    c.beginPath()
    c.moveTo(px, top - u * 0.22)
    c.lineTo(px + u * 0.14, top - u * 0.38)
    c.lineTo(px + u * 0.28, top - u * 0.22)
    c.fill()
  }
  palm(b, w * 0.94, h, u * 5.6, -0.1)
}

const timbuktu: Painter = (b) => {
  const { c, w, h, y, u } = b
  plain(b, 0.86, 0.08)
  ridge(b, { seed: 31, tall: 0.4, air: 0.86, peaks: 3, sharp: 0.9, rough: 0.25 })
  houses(b, { from: -u, to: w + u, y: y + u * 0.2, tall: u * 0.34, air: 0.66, lamps: 0.35, flat: 1 })
  const at = beside(b, 2.8, 1.6)
  const foot = y + u * 0.75
  set(c, 0.3)
  // Mud towers bristling with palm-wood beams, which are also the ladder for replastering.
  stand(c, at, foot, (u * 4.2) / 100, () => {
    box(c, 0, 0, 150, 30)
    for (let i = 0; i < 16; i++) twin(c, [[3.1, 28], [2.4, 34], [0.5, 40 + (i % 2) * 3]], -72 + i * 9.6)
    c.lineCap = 'butt'
    for (const [x, half, tall] of [[-6, 16, 92], [54, 11, 60], [-56, 10, 54]]) {
      c.beginPath()
      c.moveTo(x - half, 0)
      c.bezierCurveTo(x - half * 0.92, tall * 0.4, x - half * 0.66, tall * 0.76, x - half * 0.36, tall * 0.94)
      c.quadraticCurveTo(x, tall * 1.04, x + half * 0.36, tall * 0.94)
      c.bezierCurveTo(x + half * 0.66, tall * 0.76, x + half * 0.92, tall * 0.4, x + half, 0)
      c.fill()
      twin(c, [[1.4, tall * 0.95], [0.4, tall * 1.09]], x)
      for (const s of tall > 80 ? [0.2, 0.34, 0.48, 0.62, 0.76, 0.9] : [0.36, 0.56, 0.76, 0.92]) {
        const q = 1 - s
        const reach = half * (q ** 3 + 2.76 * q * q * s + 1.98 * q * s * s + 0.36 * s ** 3)
        const level = tall * (1.2 * q * q * s + 2.28 * q * s * s + 0.94 * s ** 3)
        for (const side of [-1, 1]) c.fillRect(side > 0 ? x + reach - 1 : x - reach - 3, level, 4, 1.1)
      }
    }
    set(c, 0.3, 0.9)
    arch(c, 30, 0, 7, 15, true)
    arch(c, -32, 0, 6, 12, true)
  })
  set(c, 0.2)
  for (const [dx, tall] of [[-2.3, 0.5], [-1.9, 0.46], [-0.6, 0.48]]) figure(c, WALKER, at + dx * u, foot + u * 0.12, u * tall)
  figure(c, CAMEL, beside(b, -1.8, -1.9), foot + u * 0.15, u * 1.05)
  figure(c, CAMEL, beside(b, -3.3, -3.3), foot + u * 0.1, u * 0.95)
  const edge = ground(b, 12, h - u * 1.15, 0.2)
  const right = w * 0.94
  acacia(b, right, edge(right) + 3, u * 3.3)
  grass(b, edge, { tall: 0.45, each: 4 })
}

const nairobi: Painter = (b) => {
  const { c, w, h, y, u, x, random } = b
  // The savanna comes right up to this city.
  ridge(b, { seed: 5, tall: 0.75, air: 0.87, peaks: 2.4, sharp: 0.2, gap: 0.6 })
  const from = beside(b, 1.6, 1)
  towers(b, { from, to: from + u * 4.6, y: y + 1, tall: u * 1.5, air: 0.7, lamps: 0.5, shape: (t) => Math.sin(Math.PI * t) ** 0.8 })
  set(c, 0.7)
  stand(c, from + u * 2, y + 1, (u * 1.75) / 100, () => {
    box(c, 0, 0, 22, 74)
    twin(c, [[15, 74], [13, 82], [7, 86], [2, 88], [0.7, 100]])
  })
  plain(b, 0.84, 0.06)
  for (let i = 0; i < 8; i++) acacia(b, w * ((i + random()) / 8), y + u * 0.1, u * between(random, 0.35, 0.6), 0.64)
  const left = w > h ? x - u * 3.9 : x - u * 3.4
  acacia(b, left, y + u * 0.8, u * 3.6, 0.1)
  set(c, 0.14)
  const herd = beside(b, 1, 0.9)
  figure(c, GIRAFFE, herd, y + u * 0.95, u * 2.25)
  figure(c, GIRAFFE, herd + u * 2.3, y + u * 1.02, u * 1.95, true)
  figure(c, GIRAFFE, herd - u * 1.35, y + u * 0.92, u * 1.25)
  const edge = ground(b, 7, h - u * 1.3, 0.25)
  grass(b, edge, { tall: 1.05, each: 1.7 })
}

const morondava: Painter = (b) => {
  const { c, w, h, y, u, x } = b
  woods(b, { seed: 14, tall: 0.22, air: 0.76 })
  plain(b, 0.82, 0.1)
  // The avenue: a dirt road to the sunset, with giants along it.
  const road = c.createLinearGradient(0, y, 0, h)
  road.addColorStop(0, far(0.9))
  road.addColorStop(0.35, far(0.62))
  road.addColorStop(1, far(0.34))
  c.fillStyle = road
  c.beginPath()
  c.moveTo(x - u * 0.05, y)
  c.quadraticCurveTo(x - u * 0.4, y + u * 1.4, x - u * 2.7, h + 2)
  c.lineTo(x + u * 2.3, h + 2)
  c.quadraticCurveTo(x + u * 0.35, y + u * 1.4, x + u * 0.05, y)
  c.fill()
  for (const [side, away, tall, air] of [
    [-1, 0.42, 0.9, 0.62], [1, 0.45, 1, 0.6], [-1, 0.85, 1.7, 0.48], [1, 0.95, 1.9, 0.44], [1, 1.7, 2.9, 0.3], [-1, 1.55, 2.8, 0.32], [-1, 3, 4.7, 0.12], [1, 3.4, 5.3, 0.08],
  ] as const) baobab(b, x + side * away * u * (w > h ? 1.25 : 0.94), y + u * (0.05 + tall * 0.3), u * tall, air)
  if (w > h) baobab(b, x - u * 7.6, y + u * 1.9, u * 6.2, 0.02)
  // A cart going home.
  set(c, 0.26)
  const [px, foot] = [x + u * 0.12, y + u * 1.05]
  figure(c, WALKER, px - u * 0.5, foot, u * 0.42)
  figure(c, WALKER, px - u * 0.26, foot + 1, u * 0.38, true)
  const edge = ground(b, 19, h - u * 0.55, 0.14)
  grass(b, edge, { to: x - u * 2.2, tall: 0.6, each: 2.2 })
  grass(b, edge, { from: x + u * 1.9, tall: 0.6, each: 2.2 })
}

const capeTown: Painter = (b) => {
  const { c, w, h, y, u, x, random } = b
  const crag = wander(31)
  // Table Mountain with Devil's Peak on its left, and Lion's Head across the saddle.
  const table = (points: ReadonlyArray<readonly [number, number]>, air: number, mist: number) => {
    const fade = c.createLinearGradient(0, y - u * 2.6, 0, y)
    fade.addColorStop(0, far(air))
    fade.addColorStop(1, far(air + mist))
    c.fillStyle = fade
    c.beginPath()
    for (let i = 1; i < points.length; i++) {
      const [[x1, y1], [x2, y2]] = [points[i - 1], points[i]]
      const n = Math.max(2, Math.round(Math.abs(x2 - x1) * 12))
      for (let k = 0; k <= n; k++) {
        const px = lerp(x1, x2, k / n)
        c.lineTo(px, y - (lerp(y1, y2, k / n) + crag(px / u * 5) * 0.045 * (y1 + y2 > 0.4 ? 1 : 0)) * u)
      }
    }
    c.lineTo(points[points.length - 1][0], y + 1)
    c.lineTo(points[0][0], y + 1)
    c.fill()
  }
  const shift = w > h ? 0 : -1.7
  const s = w > h ? 1 : 0.86
  const p = (dx: number, dy: number) => [x + (dx * s + shift) * u, dy * s] as const
  table([p(-13, 0.3), p(-10.6, 0.9), p(-9.2, 2.35), p(-8.8, 2.5), p(-8.3, 1.75), p(-7.4, 1.6), p(-6.9, 2.45), p(-6.6, 2.62), p(-2.7, 2.66), p(-2.35, 2.35), p(-1.9, 1.5), p(-1.1, 0.75), p(-0.1, 0.52), p(1.2, 0.3), p(4, 0.02)], 0.66, 0.16)
  table([p(0.6, 0), p(1.9, 0.5), p(2.6, 1.1), p(2.95, 1.75), p(3.2, 1.92), p(3.5, 1.72), p(3.8, 1.15), p(4.7, 0.72), p(6.4, 0.6), p(8.2, 0.35), p(10.4, 0)], 0.5, 0.18)
  lamps(b, 130, 0.72, () => [x + (between(random, -8, 5) * s + shift) * u, y - u * random() ** 2 * 0.36], 0.03)
  towers(b, { from: beside(b, -5.2, -4), to: beside(b, 0.9, 0.6), y: y + 1, tall: u * 0.7, air: 0.42, lamps: 0.5, shape: (t) => Math.sin(Math.PI * t) ** 0.7 })
  set(c, 0.42)
  c.fillRect(0, y - u * 0.04, w, u * 0.08)
  sail(b, beside(b, 1.9, 1.4), y + u * 0.4, u * 1, 0.24, true)
  sail(b, beside(b, 4, 2.9), y + u * 0.22, u * 0.7, 0.36, true)
  const edge = ground(b, 25, h - u * 1.35, 0.5, 0, 1.4)
  grass(b, edge, { tall: 0.7, each: 2.1 })
  // Proteas.
  set(c, 0)
  for (let i = 0; i < 7; i++) {
    const px = (w > h ? w * 0.78 : w * 0.55) + i * u * 0.62 * between(random, 0.8, 1.2)
    const tall = u * between(random, 0.75, 1.25)
    limb(c, px, edge(px) + 2, px + u * 0.12, edge(px) - tall, 0.08, u * 0.05, u * 0.035)
    stand(c, px + u * 0.12, edge(px) - tall, u * 0.011, () => {
      for (let k = -4; k <= 4; k++) {
        c.beginPath()
        c.moveTo(0, -6)
        c.quadraticCurveTo(k * 6 - 3, 6, k * 5, 24 - Math.abs(k) * 1.6)
        c.quadraticCurveTo(k * 3, 8, 0, -6)
        c.fill()
      }
    })
  }
}

/* ---------- Europe ---------- */

const istanbul: Painter = (b) => {
  const { c, w, h, y, u } = b
  const at = beside(b, 2.8, 1.5)
  // The old city on its hill, across the water.
  ridge(b, { seed: 17, tall: 1.25, air: 0.7, peaks: 2, sharp: 0.1, rough: 0.35, gap: 0.45 })
  houses(b, { from: -u, to: w + u, y: y - u * 0.34, tall: u * 0.24, air: 0.62, lamps: 0.45 })
  const mosque = (x: number, foot: number, k: number, air: number) => {
    set(c, air)
    stand(c, x, foot, k, () => {
      box(c, 0, 0, 92, 13)
      box(c, 0, 12, 62, 10)
      box(c, 0, 22, 38, 6)
      for (const side of [-1, 1]) {
        dome(c, side * 24, 21, 8.5, 7)
        dome(c, side * 37, 12.5, 6, 5.5)
        dome(c, side * 15, 27, 4, 4)
        minaret(c, side * 35, 74, 1.7, 3)
        minaret(c, side * 52, 60, 1.6, 2)
        for (let i = 0; i < 3; i++) dome(c, side * (44 - i * 5.4), 12.6, 2.4, 2.6)
      }
      box(c, 0, 26, 28, 5)
      dome(c, 0, 30.5, 14.5, 16)
      twin(c, [[1, 46], [0.5, 49], [0.3, 53]])
      set(c, air, 0.95)
      for (let i = -9; i <= 9; i++) box(c, i * 4.6, 5, 1.2, 2.4)
      for (let i = -5; i <= 5; i++) box(c, i * 2.4, 27.6, 0.9, 1.7)
    })
  }
  mosque(beside(b, -4.7, -3.6), y - u * 0.62, (u * 1.75) / 74, 0.66)
  mosque(at, y - u * 0.5, (u * (w > h ? 4 : 3.5)) / 74, 0.42)
  houses(b, { from: -u, to: w + u, y: y + 1, tall: u * 0.36, air: 0.42, lamps: 0.55 })
  // A ferry, and the gulls that go with it.
  const [fx, fy] = [b.x - u * (w > h ? 2.1 : 1.1), y + u * 0.85]
  set(c, 0.16)
  stand(c, fx, fy, (u * 2.5) / 100, () => {
    c.beginPath()
    c.moveTo(-50, 9)
    c.lineTo(52, 12)
    c.lineTo(42, -4)
    c.lineTo(-46, -4)
    c.fill()
    box(c, -4, 8, 74, 9)
    box(c, -8, 17, 54, 8)
    box(c, 2, 25, 26, 5)
    box(c, -10, 25, 7, 15)
    line(c, 0.8, [26, 24], [26, 44])
    set(c, 0.16, 0.95)
    for (let i = 0; i < 9; i++) box(c, -34 + i * 7.5, 10.5, 4, 3.4)
    for (let i = 0; i < 6; i++) box(c, -28 + i * 7.5, 19, 4, 3)
  })
  gulls(b, fx + u * 0.6, fy - u * 1.5, 7, 0.1)
  embankment(b)
}

/** A few gulls, wings at different points of the beat. */
function gulls({ c, u, random }: Board, x: number, y: number, count: number, air: number) {
  set(c, air)
  c.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    const [px, py, s] = [x + u * between(random, -1.7, 1.7), y + u * between(random, -0.7, 0.7), u * between(random, 0.1, 0.2)]
    const lift = between(random, 0.1, 0.8)
    c.lineWidth = s * 0.17
    c.beginPath()
    c.moveTo(px - s, py - s * lift * 0.4)
    c.quadraticCurveTo(px - s * 0.5, py - s * lift, px, py)
    c.quadraticCurveTo(px + s * 0.5, py - s * lift, px + s, py - s * lift * 0.4)
    c.stroke()
  }
}

const athens: Painter = (b) => {
  const { c, w, h, y, u, random } = b
  hills(b, 11, 1.1, 0.4)
  plain(b, 0.8, 0.04)
  houses(b, { from: -u, to: w + u, y: y + u * 0.1, tall: u * 0.2, air: 0.7, lamps: 0.45, flat: 1 })
  const at = beside(b, 2.9, 1.5)
  const crag = wander(9)
  const top = y - u * 1.15
  set(c, 0.42)
  c.beginPath()
  for (let i = 0; i <= 90; i++) {
    const t = i / 45 - 1
    const wall = Math.abs(t) > 0.7 ? ((1 - Math.abs(t)) / 0.3) ** 0.62 : 1
    c.lineTo(at + t * u * 4, y + u * 0.35 - u * 1.5 * wall - (wall < 1 ? crag(i * 0.9) * u * 0.1 : 0))
  }
  c.fill()
  set(c, 0.36)
  stand(c, at, top + 1, (u * (w > h ? 4.6 : 3.9)) / 70, () => {
    // The Parthenon from its long side, with the gap in the middle.
    box(c, 0, 0, 72, 1)
    box(c, 0, 1, 70.5, 0.9)
    const standing = [1, 1, 1, 1, 1, 1, 0.98, 0.72, 0.4, 0.55, 0.96, 1, 1, 1, 1, 1, 1]
    standing.forEach((tall, i) => {
      const x = -32.8 + i * 4.1
      twin(c, [[0.98, 1.9], [0.78, 1.9 + 10.4 * tall]], x)
      if (tall > 0.9) box(c, x, 12, 2.3, 0.7)
    })
    c.fillRect(-34.4, 12.6, 27, 3)
    c.fillRect(7.2, 12.6, 27.2, 3)
    c.beginPath()
    c.moveTo(-34.6, 15.6)
    c.lineTo(-30, 17.6)
    c.lineTo(-27.5, 15.6)
    c.moveTo(34.6, 15.6)
    c.lineTo(28, 18.6)
    c.lineTo(24, 17)
    c.lineTo(21, 15.6)
    c.fill()
    box(c, 0, 1.9, 40, 5.2)
  })
  // The smaller temple at the edge.
  set(c, 0.4)
  stand(c, at - u * 2.75, top + u * 0.12, (u * 0.9) / 22, () => {
    box(c, 0, 0, 24, 1.4)
    for (let i = 0; i < 6; i++) box(c, -9 + i * 3.6, 1.4, 1.3, 8)
    box(c, 0, 9, 22, 2)
    twin(c, [[11, 11], [0.1, 14.6]])
  })
  lamps(b, 24, 0.42, () => [at + u * between(random, -2.6, 2.6), top + u * between(random, 0.02, 0.2)], 0.035)
  streets(b, 0.55, { flat: 0.95 })
  for (let i = 0; i < 12; i++) cypress(b, w * random(), y + u * between(random, 0.7, 1.7), u * between(random, 0.6, 1), 0.22, 0.12)
  terraces(b, 1.1)
  cypress(b, w * 0.95, h, u * 4.2)
  cypress(b, w * 0.95 - u * 0.9, h, u * 3.4)
}

const rome: Painter = (b) => {
  const { c, w, h, y, u } = b
  town(b, 13, 0.32, 0.45)
  const at = beside(b, 2.4, 1.2)
  set(c, 0.42)
  stand(c, at, y + u * 0.42, (u * 4.6) / 136, () => {
    box(c, 0, 0, 118, 44)
    twin(c, [[60, 44], [60, 47], [57, 48]])
    for (let i = -6; i <= 6; i++) twin(c, [[1.1, 48], [0.9, 52], [0.2, 53.5]], i * 8.8)
    for (const side of [-1, 1]) {
      box(c, side * 37, 44, 15, 8)
      dome(c, side * 37, 52, 7.4, 9)
      twin(c, [[1.6, 60], [1.4, 64], [0.3, 68]], side * 37)
    }
    // Drum, dome, lantern, ball and cross.
    box(c, 0, 44, 52, 9)
    box(c, 0, 53, 45, 22)
    box(c, 0, 72, 48, 3)
    dome(c, 0, 75, 22, 36)
    box(c, 0, 109, 9.4, 9)
    twin(c, [[5, 118], [2.2, 123], [0.9, 126]])
    c.beginPath()
    c.arc(0, 128, 1.7, 0, TURN)
    c.fill()
    box(c, 0, 129, 0.8, 7)
    box(c, 0, 132.6, 3.8, 0.8)
    set(c, 0.42, 0.9)
    for (let i = -3; i <= 3; i++) box(c, i * 5.8, 59, 1.7, 7)
    for (let i = -8; i <= 8; i++) box(c, i * 6.6, 14, 1.8, 6)
  })
  streets(b, 0.8, { flat: 0.15 })
  const edge = ground(b, 64, h - u * 1.1, 0.3, 0, 0.8)
  const left = beside(b, -5.6, -4.2)
  stonePine(b, left, edge(left) + u * 0.4, u * 5.3)
  stonePine(b, left + u * 2.1, edge(left) + u * 0.4, u * 3.9)
  const right = w * 0.95
  if (w > h) stonePine(b, right - u * 0.6, edge(right) + u * 0.4, u * 3.4)
  cypress(b, right + u * 0.5, edge(right) + u * 0.4, u * 2.8)
  grass(b, edge, { tall: 0.4, each: 2.6 })
}

/** A slim black boat with a comb at its prow, and somebody to row it. */
function gondola(b: Board, x: number, y: number, long: number, air: number, rower = true, flip = false) {
  const { c } = b
  const way = flip ? -1 : 1
  set(c, air)
  stand(c, x, y, long / 100, () => {
    c.beginPath()
    c.moveTo(-50, 16)
    c.quadraticCurveTo(-42, 3, -12, 1)
    c.quadraticCurveTo(26, 1, 43, 9)
    c.lineTo(47, 21)
    c.lineTo(51, 21)
    c.lineTo(49, 8)
    c.quadraticCurveTo(38, -5, 8, -5)
    c.lineTo(-24, -5)
    c.quadraticCurveTo(-46, -2, -50, 16)
    c.fill()
    for (let i = 0; i < 5; i++) c.fillRect(48.5, 9 + i * 2.2, 4, 1.1)
    c.fillRect(-10, 2, 16, 5)
  }, flip)
  if (!rower) return
  figure(c, WALKER, x - way * long * 0.36, y - long * 0.07, long * 0.29)
  line(c, Math.max(0.8, long * 0.009), [x - way * long * 0.28, y - long * 0.3], [x - way * long * 0.12, y + long * 0.06])
}

const oia: Painter = (b) => {
  const { c, w, h, y, u, random } = b
  // Therasia, across the flooded crater.
  ridge(b, { seed: 47, tall: 0.95, air: 0.8, peaks: 1.8, sharp: 0.2, rough: 0.36, shape: (t) => Math.max(0, Math.sin(Math.PI * Math.min(1, t * (w > h ? 2.1 : 2.4)))) ** 0.7 })
  const wide = w > h
  /** One layer of the village: white boxes and domes stepping down to the end of the cape. */
  const village = (from: number, low: number, high: number, air: number, size: number, bend: number) => {
    const height = (px: number) => lerp(low, high, Math.min(1, Math.max(0, (px - from) / (w - from))) ** bend)
    set(c, air)
    c.beginPath()
    c.moveTo(from - u * 0.5, h + 2)
    for (let px = from - u * 0.4; px <= w + u; px += u * 0.1) c.lineTo(px, y - u * (height(px) - size * 0.4))
    c.lineTo(w + u, h + 2)
    c.fill()
    for (let px = from; px < w + u; ) {
      const span = u * size * between(random, 0.7, 1.5)
      const top = y - u * (height(px + span / 2) + size * between(random, 0.12, 0.6))
      const foot = y - u * (height(px) - size * 0.9)
      set(c, air)
      c.fillRect(px, top, span + 1, foot - top)
      const roll = random()
      if (roll < 0.26) {
        stand(c, px + span / 2, top + 1, 1, () => {
          dome(c, 0, 0, span * 0.36, span * 0.36)
          box(c, 0, span * 0.34, span * 0.035, span * 0.24)
          box(c, 0, span * 0.46, span * 0.13, span * 0.035)
        })
      } else if (roll < 0.4) {
        // A bell in an arch.
        c.fillRect(px + span * 0.3, top - u * size * 0.62, u * size * 0.44, u * size * 0.64)
        cut(c, () => stand(c, px + span * 0.3 + u * size * 0.22, top - u * size * 0.12, 1, () => arch(c, 0, 0, u * size * 0.22, u * size * 0.36)))
      } else if (roll < 0.62) c.fillRect(px + span * 0.7, top - u * size * 0.22, u * size * 0.16, u * size * 0.24)
      for (let i = 0; i < 2; i++) {
        if (random() < 0.45) continue
        c.fillStyle = far(air, between(random, 0.5, 1))
        stand(c, px + span * (0.28 + i * 0.4), top + u * size * 0.62, 1, () => arch(c, 0, 0, u * size * 0.15, u * size * 0.3))
      }
      px += span * between(random, 0.82, 1.02)
    }
    return (px: number) => y - u * height(px)
  }
  const cape = beside(b, 1.1, 0.8)
  const ridgeline = village(cape, -0.1, wide ? 2.5 : 2.2, 0.42, 0.4, 0.75)
  // The windmill at the end of the village.
  const mill = beside(b, 3.2, 2.2)
  set(c, 0.36)
  stand(c, mill, ridgeline(mill) - u * 0.05, (u * 1.5) / 30, () => {
    twin(c, [[7, -8], [5.4, 15], [6, 15.6], [0.4, 24]])
    c.translate(0, 17)
    for (let i = 0; i < 10; i++) {
      c.save()
      c.rotate(0.2 + (i * TURN) / 10)
      line(c, 0.5, [0, 0], [0, 15])
      c.beginPath()
      c.moveTo(0, 14)
      c.lineTo(3.6, 11.4)
      c.lineTo(0, 5)
      c.fill()
      c.restore()
    }
  })
  sail(b, beside(b, -1.4, -1), y + u * 0.4, u * 0.9, 0.3)
  sail(b, beside(b, -3.4, -2.6), y + u * 0.18, u * 0.55, 0.44)
  village(beside(b, 1.7, 1.2), -2, wide ? 0.9 : 0.5, 0.2, 0.66, 0.8)
  village(beside(b, 0.2, -0.8), -4.4, wide ? -1.2 : -2, 0.02, 1.05, 0.7)
}

const venice: Painter = (b) => {
  const { c, w, h, y, u, random } = b
  houses(b, { from: -u, to: w + u, y: y + 1, tall: u * 0.42, air: 0.7, lamps: 0.4 })
  const bell = beside(b, -4.4, -3.5)
  set(c, 0.64)
  stand(c, bell, y, (u * 2.4) / 98, () => twin(c, [[6, 0], [5.6, 58], [6.4, 59], [6.4, 70], [5.2, 71], [5.2, 78], [0.6, 96], [0.3, 98]]))
  const at = beside(b, 2.7, 1.4)
  set(c, 0.42)
  // Santa Maria della Salute, at the mouth of the Grand Canal.
  stand(c, at, y + 1, (u * (w > h ? 4.2 : 3.7)) / 64, () => {
    box(c, 0, 0, 60, 3)
    box(c, 0, 3, 45, 17)
    twin(c, [[9, 3], [9, 22], [10, 23], [0.2, 29]])
    for (const side of [-1, 1]) {
      twin(c, [[5, 3], [5, 17], [5.6, 18], [0.2, 21.5]], side * 17)
      // Scrolls that hold the dome up.
      c.beginPath()
      c.moveTo(side * 21, 20)
      c.quadraticCurveTo(side * 20.5, 27.5, side * 13.6, 29)
      c.lineTo(side * 12, 20)
      c.fill()
    }
    box(c, 0, 20, 25, 13)
    box(c, 0, 32, 27, 1.6)
    dome(c, 0, 33.5, 12.6, 15.5)
    box(c, 0, 48, 4.4, 6)
    dome(c, 0, 54, 2.5, 4)
    box(c, 0, 57, 0.6, 7)
    box(c, 28, 3, 17, 21)
    dome(c, 28, 24, 8, 9.5)
    box(c, 28, 33, 2.4, 5)
    for (const x of [37.5, 42.5]) twin(c, [[1.7, 3], [1.6, 34], [2, 35], [1.8, 38], [0.2, 43]], x)
    set(c, 0.42, 0.9)
    for (const x of [-17, 17]) arch(c, x, 5, 3, 8)
    for (let i = -2; i <= 2; i++) arch(c, i * 4.6, 23, 1.6, 5.4)
  })
  houses(b, { from: at + u * 3.2, to: w + u, y: y + 1, tall: u * 0.7, air: 0.44, lamps: 0.6 })
  houses(b, { from: beside(b, -9, -5), to: beside(b, -2.4, -2), y: y + 1, tall: u * 0.6, air: 0.48, lamps: 0.6 })
  gondola(b, b.x - u * (w > h ? 1.6 : 0.8), y + u * 0.95, u * 1.9, 0.18)
  // Moorings in the foreground.
  const low = h - u * 1
  for (const [px, long, flip] of [[beside(b, 3.4, 1.7), 4, true], [beside(b, 6.2, 4), 4, true]] as const) gondola(b, px, low, u * long, 0.02, false, flip)
  for (let i = 0; i < (w > h ? 9 : 5); i++) {
    const px = beside(b, 0.6, -0.6) + i * u * 1.05
    const top = low - u * between(random, 1.3, 1.95)
    set(c, 0)
    limb(c, px, h, px + u * between(random, -0.07, 0.07), top, 0, u * 0.13, u * 0.1)
  }
  if (w > h) for (let i = 0; i < 3; i++) limb(c, u * (0.7 + i * 0.6), h, u * (0.74 + i * 0.6), low - u * between(random, 0.8, 1.5), 0, u * 0.13, u * 0.1)
}

const barcelona: Painter = (b) => {
  const { c, w, y, u, random } = b
  hills(b, 23, 1.2)
  plain(b, 0.8, 0.04)
  houses(b, { from: -u, to: w + u, y: y + u * 0.15, tall: u * 0.32, air: 0.64, lamps: 0.5, flat: 1 })
  const at = beside(b, 2.5, 1.4)
  /** A tower like a candle that has dripped, with slots all the way up. */
  const spindle = (x: number, tall: number, half: number) => {
    c.beginPath()
    c.moveTo(x - half, 0)
    c.bezierCurveTo(x - half * 0.98, tall * 0.5, x - half * 0.68, tall * 0.78, x - half * 0.2, tall * 0.93)
    c.lineTo(x + half * 0.2, tall * 0.93)
    c.bezierCurveTo(x + half * 0.68, tall * 0.78, x + half * 0.98, tall * 0.5, x + half, 0)
    c.fill()
    twin(c, [[half * 0.3, tall * 0.93], [half * 0.34, tall * 0.955], [half * 0.12, tall * 0.97], [half * 0.1, tall]], x)
  }
  const k = (u * (w > b.h ? 5.4 : 5)) / 172
  set(c, 0.4)
  stand(c, at, y + u * 0.4, k, () => {
    spindle(0, 164, 10.5)
    box(c, 0, 158, 1.6, 14)
    box(c, 0, 165, 8, 1.8)
    for (const side of [-1, 1]) {
      spindle(side * 15, 135, 6.4)
      spindle(side * 24, 128, 6)
    }
    spindle(38, 138, 7)
    box(c, 6, 0, 104, 45)
    for (let i = 0; i < 12; i++) twin(c, [[4.6, 44], [0.2, 58]], -41 + i * 8.6)
  })
  set(c, 0.28)
  stand(c, at - 34 * k, y + u * 0.4, k, () => {
    for (const [x, tall] of [[-21, 98], [-8, 107], [8, 107], [21, 98]]) spindle(x, tall, 6)
    c.beginPath()
    c.moveTo(-28, 0)
    c.lineTo(-26, 34)
    c.quadraticCurveTo(-8, 48, 0, 72)
    c.quadraticCurveTo(8, 48, 26, 34)
    c.lineTo(28, 0)
    c.fill()
    cut(c, () => {
      for (const [x, tall] of [[-21, 98], [-8, 107], [8, 107], [21, 98]]) for (let level = 44; level < tall * 0.86; level += 6.4) for (const side of [-1, 1]) c.fillRect(x + side * 1.9 - 0.55, level, 1.1, 3.8)
    })
    set(c, 0.28, 0.95)
    for (const x of [-15, 0, 15]) arch(c, x, 0, 6, 17 + (x ? 0 : 6), true)
  })
  // Cranes: it has been going up since 1882.
  set(c, 0.42)
  const crane = at + 52 * k
  line(c, u * 0.035, [crane, y], [crane, y - 150 * k])
  line(c, u * 0.025, [crane - 60 * k, y - 142 * k], [crane + 20 * k, y - 142 * k])
  line(c, u * 0.012, [crane - 56 * k, y - 142 * k], [crane, y - 152 * k], [crane + 18 * k, y - 142 * k])
  streets(b, 0.72, { flat: 1 })
  for (let i = 0; i < 9; i++) broadleaf(b, w * random(), y + u * between(random, 1.3, 1.9), u * between(random, 0.5, 0.8), 0.14, 0.55)
  rooftops(b, 1.15)
}

const paris: Painter = (b) => {
  const { c, w, h, y, u } = b
  houses(b, { from: -u, to: w + u, y: y + 1, tall: u * 0.44, air: 0.68, lamps: 0.45, flat: 0.1 })
  const at = beside(b, 2.4, 1.3)
  const k = (u * (w > h ? 5.7 : 5.3)) / 330
  set(c, 0.36)
  stand(c, at, y + 1, k, () => {
    twin(c, [[62.5, 0], [55, 14], [46.5, 34], [38.5, 55], [41, 57], [41, 62], [35, 63], [28.5, 84], [22, 113], [24, 115], [24, 120], [18, 122], [12.6, 160], [9, 200], [6.2, 245], [5, 274], [8, 276], [8, 281], [5, 283], [4, 292], [1.6, 299], [0.8, 330]])
    cut(c, () => {
      // The arch, the opening above it, and the lattice.
      c.beginPath()
      c.moveTo(-37.5, 0)
      c.bezierCurveTo(-31, 22, -21, 45, 0, 45)
      c.bezierCurveTo(21, 45, 31, 22, 37.5, 0)
      c.fill()
      c.beginPath()
      c.moveTo(-15.5, 66)
      c.lineTo(-5.4, 111)
      c.lineTo(5.4, 111)
      c.lineTo(15.5, 66)
      c.fill()
      for (let i = 0; i < 9; i++) {
        const low = 125 + i * 16.4
        const half = lerp(14.5, 4.2, (i / 9) ** 0.72)
        line(c, 1.7, [-half * 0.86, low], [half * 0.78, low + 14])
        line(c, 1.7, [half * 0.86, low], [-half * 0.78, low + 14])
      }
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) line(c, 1.5, [side * (56 - i * 7), 4 + i * 17], [side * (31 - i * 2.4), 15 + i * 15])
        for (let i = 0; i < 3; i++) line(c, 1.4, [side * (32 - i * 4), 68 + i * 15], [side * (15.4 - i * 3.2), 78 + i * 13])
      }
    })
  })
  lamps(b, 90, 0.36, () => {
    const t = b.random() ** 1.3
    const level = t * 300
    const half = level < 57 ? lerp(58, 40, level / 57) : level < 115 ? lerp(34, 22, (level - 57) / 58) : lerp(17, 3, ((level - 115) / 185) ** 0.6)
    return [at + (b.random() < 0.5 ? -1 : 1) * half * k * between(b.random, 0.72, 0.98), y - level * k]
  }, 0.036)
  woods(b, { seed: 35, tall: 0.24, air: 0.5 })
  // A bridge over the Seine, low and flat, with lamps on it.
  const span = y + u * 0.42
  set(c, 0.3)
  c.beginPath()
  c.rect(0, span - u * 0.1, w, u * 0.12)
  c.fill()
  const each = u * 2.3
  for (let px = (at % each) - each; px < w + each; px += each) {
    c.fillRect(px - u * 0.13, span, u * 0.26, u * 0.36)
    c.beginPath()
    c.moveTo(px - each * 0.5, span)
    c.quadraticCurveTo(px - u * 0.16, span + u * 0.02, px - u * 0.13, span + u * 0.24)
    c.lineTo(px + u * 0.13, span + u * 0.24)
    c.quadraticCurveTo(px + u * 0.16, span + u * 0.02, px + each * 0.5, span)
    c.fill()
    line(c, u * 0.025, [px, span], [px, span - u * 0.42])
    c.fillStyle = far(0.3, 1)
    c.fillRect(px - u * 0.045, span - u * 0.5, u * 0.09, u * 0.1)
    set(c, 0.3)
  }
  embankment(b)
  const right = w * 0.95
  broadleaf(b, right, h - u * 0.9, u * 4.3, 0, 0.42)
}

const london: Painter = (b) => {
  const { c, w, y, u } = b
  towers(b, { from: -u, to: w + u, y, tall: u * 0.75, air: 0.8, lamps: 0.25 })
  const at = beside(b, 1.6, 0.9)
  const k = (u * (w > b.h ? 4.7 : 4.3)) / 96
  set(c, 0.4)
  stand(c, at, y + 1, k, () => {
    twin(c, [[6.2, 0], [6.2, 53], [7.4, 54.5], [7.4, 68], [6.6, 69], [6.6, 74], [7.2, 75], [3.6, 84], [3.6, 88], [2.6, 89], [0.2, 98]])
    for (const side of [-1, 1]) {
      twin(c, [[0.6, 68], [0.1, 74]], side * 6.9)
      twin(c, [[0.5, 74], [0.1, 78]], side * 6.4)
    }
    // The long front on the river, all points.
    c.fillRect(8, 0, 190, 21)
    for (let i = 0; i < 25; i++) twin(c, [[1, 20], [0.9, 25], [0.1, 29.5]], 11 + i * 7.6)
    twin(c, [[5, 20], [5, 44], [4, 45], [3.4, 60], [0.2, 82]], 92)
    twin(c, [[11.4, 0], [11.4, 80], [12, 81]], 190)
    for (const side of [-1, 1]) twin(c, [[1.8, 78], [1.7, 86], [0.2, 92]], 190 + side * 10.4)
    box(c, 190, 80, 0.7, 24)
    c.fillRect(190, 97, 9, 5.5)
    // The clock comes on early.
    c.fillStyle = far(0.4, 1)
    c.beginPath()
    c.arc(0, 61.4, 4.3, 0, TURN)
    c.fill()
    set(c, 0.36)
    line(c, 0.7, [0, 61.4], [0, 65])
    line(c, 0.8, [0, 61.4], [-2.3, 59.8])
  })
  windows(b, at + 10 * k, y - 19 * k, 176 * k, 17 * k, Math.max(3, u * 0.1), 0.4, 0.5)
  windows(b, at + 181 * k, y - 70 * k, 18 * k, 62 * k, Math.max(3.2, u * 0.13), 0.4, 0.4)
  // Westminster Bridge.
  const deck = y - u * 0.12
  set(c, 0.32)
  c.fillRect(0, deck - u * 0.08, at - u * 0.42, u * 0.13)
  for (let px = at - u * 1.3; px > -u; px -= u * 1.5) {
    c.fillRect(px - u * 0.1, deck, u * 0.2, u * 0.34)
    for (const side of [-1, 1]) {
      c.beginPath()
      c.moveTo(px + side * u * 0.1, deck + u * 0.28)
      c.quadraticCurveTo(px + side * u * 0.2, deck + u * 0.05, px + side * u * 0.75, deck + u * 0.03)
      c.lineTo(px + side * u * 0.1, deck)
      c.fill()
    }
    line(c, u * 0.022, [px, deck], [px, deck - u * 0.36])
    c.fillStyle = far(0.32, 1)
    c.fillRect(px - u * 0.05, deck - u * 0.44, u * 0.1, u * 0.09)
    set(c, 0.32)
  }
  // A bus, on its way over.
  c.fillRect(at - u * 2.6, deck - u * 0.36, u * 0.52, u * 0.3)
  c.fillStyle = far(0.32, 0.95)
  for (let i = 0; i < 4; i++) for (const row of [0.32, 0.2]) c.fillRect(at - u * (2.56 - i * 0.12), deck - u * row, u * 0.07, u * 0.06)
  embankment(b)
}

const amsterdam: Painter = (b) => {
  const { c, w, h, y, u, random } = b
  woods(b, { seed: 21, tall: 0.26, air: 0.76 })
  plain(b, 0.8, 0.04)
  /** A Dutch mill: thatched tower, cap, and four long sails. */
  const mill = (x: number, foot: number, tall: number, air: number, turn: number) => {
    set(c, air)
    stand(c, x, foot, tall / 40, () => {
      box(c, 0, 0, 19, 8)
      twin(c, [[9, 7], [9, 9.5], [14, 9.5], [14, 11], [8.6, 11], [5.6, 25], [6.4, 26], [4.4, 30.5], [0.3, 32]])
      set(c, air, 0.9)
      box(c, 0, 3, 2.6, 3)
      box(c, 0, 15.5, 2, 2.6)
      set(c, air)
      c.translate(0, 28)
      for (let i = 0; i < 4; i++) {
        c.save()
        c.rotate(turn + (i * TURN) / 4)
        c.fillRect(-0.45, 0, 0.9, 21)
        c.lineWidth = 0.32
        for (let k = 0; k < 11; k++) line(c, 0.3, [0, 4 + k * 1.65], [4, 4 + k * 1.65])
        line(c, 0.36, [2, 4], [2, 20.5])
        line(c, 0.42, [4, 4], [4, 20.5])
        c.restore()
      }
    })
  }
  mill(beside(b, -5.4, -4), y + u * 0.2, u * 1.4, 0.62, 0.35)
  mill(beside(b, -3.3, -2.5), y + u * 0.3, u * 1.8, 0.54, 0.9)
  mill(beside(b, 5.9, 4.1), y + u * 0.35, u * 1.9, 0.52, 0.2)
  // The canal, straight to the sunset.
  wet(c, () => {
    c.moveTo(b.x - u * 0.06, y + u * 0.02)
    c.lineTo(b.x + u * 0.06, y + u * 0.02)
    c.quadraticCurveTo(b.x + u * 0.5, y + u * 1.2, b.x + u * 3, h)
    c.lineTo(b.x - u * 4.6, h)
    c.quadraticCurveTo(b.x - u * 0.7, y + u * 1.2, b.x - u * 0.06, y + u * 0.02)
  }, 0.2)
  const at = beside(b, 3, 1.95)
  mill(at, y + u * 1.1, u * 5, 0.12, 0.62)
  houses(b, { from: at + u * 1.4, to: at + u * 3, y: y + u * 1.15, tall: u * 0.55, air: 0.12, lamps: 0.8, flat: 0 })
  // Somebody cycling home along the bank.
  const px = beside(b, -1.75, -2.05)
  set(c, 0)
  const bank = ground(b, 88, h - u * 1.15, 0.12)
  c.lineWidth = u * 0.03
  for (const dx of [-0.27, 0.27]) {
    c.beginPath()
    c.arc(px + dx * u, bank(px) - u * 0.17, u * 0.17, 0, TURN)
    c.stroke()
  }
  set(c, 0)
  line(c, u * 0.034, [px - u * 0.27, bank(px) - u * 0.17], [px - u * 0.1, bank(px) - u * 0.42], [px + u * 0.17, bank(px) - u * 0.42], [px + u * 0.27, bank(px) - u * 0.17])
  line(c, u * 0.03, [px - u * 0.1, bank(px) - u * 0.42], [px, bank(px) - u * 0.16], [px + u * 0.17, bank(px) - u * 0.42], [px + u * 0.14, bank(px) - u * 0.56], [px + u * 0.05, bank(px) - u * 0.57])
  c.lineCap = 'round'
  line(c, u * 0.12, [px - u * 0.12, bank(px) - u * 0.52], [px - u * 0.02, bank(px) - u * 0.84])
  line(c, u * 0.055, [px - u * 0.02, bank(px) - u * 0.8], [px + u * 0.12, bank(px) - u * 0.58])
  line(c, u * 0.075, [px - u * 0.1, bank(px) - u * 0.5], [px + u * 0.09, bank(px) - u * 0.36], [px + u * 0.03, bank(px) - u * 0.12])
  c.beginPath()
  c.arc(px + u * 0.02, bank(px) - u * 0.99, u * 0.09, 0, TURN)
  c.fill()
  // Tulips, or in this light just their heads.
  for (let i = 0; i < w / (u * 0.17); i++) {
    const tx = w * random()
    const tall = u * between(random, 0.22, 0.42)
    line(c, u * 0.016, [tx, bank(tx) + 2], [tx, bank(tx) - tall])
    stand(c, tx, bank(tx) - tall, u * 0.0068, () => {
      c.beginPath()
      c.moveTo(-5, 0)
      c.quadraticCurveTo(-9, 9, -6, 17)
      c.lineTo(-3, 11)
      c.lineTo(0, 18)
      c.lineTo(3, 11)
      c.lineTo(6, 17)
      c.quadraticCurveTo(9, 9, 5, 0)
      c.fill()
    })
  }
}

const reykjavik: Painter = (b) => {
  const { c, w, h, y, u, x } = b
  // The glacier Snæfellsjökull stands across the bay on clear evenings.
  ridge(b, { seed: 41, tall: 0.8, air: 0.84, peaks: 3.2, sharp: 0.6, shape: (t) => Math.max(0, Math.abs(t - x / w) * 2.6 - 0.1) })
  const cone = beside(b, -3.2, -2.5)
  set(c, 0.8)
  c.beginPath()
  c.moveTo(cone - u * 3.4, y + 1)
  c.bezierCurveTo(cone - u * 1.5, y - u * 0.4, cone - u * 0.7, y - u * 1.1, cone - u * 0.24, y - u * 1.42)
  c.lineTo(cone - u * 0.08, y - u * 1.34)
  c.lineTo(cone + u * 0.12, y - u * 1.44)
  c.bezierCurveTo(cone + u * 0.7, y - u * 1.05, cone + u * 1.4, y - u * 0.4, cone + u * 3.4, y + 1)
  c.fill()
  const low = h - u * 1.15
  set(c, 0)
  c.fillRect(0, low, w, h - low)
  // Boulders along the sea wall.
  for (let px = -u * 0.3; px < w + u; px += u * between(b.random, 0.25, 0.5)) {
    c.beginPath()
    const [r, squash] = [u * between(b.random, 0.16, 0.34), between(b.random, 0.55, 0.8)]
    c.ellipse(px, low + u * 0.02, r, r * squash, between(b.random, -0.3, 0.3), 0, TURN)
    c.fill()
  }
  // The Sun Voyager: a dream of a boat, all ribs, facing the evening.
  const at = beside(b, 2.7, 1.1)
  const foot = low - u * 0.1
  stand(c, at, foot, (u * (w > h ? 6.6 : 5.6)) / 118, () => {
    c.lineCap = c.lineJoin = 'round'
    const bow = (rise: number, sag: number) => {
      c.beginPath()
      c.moveTo(-60, 22 + rise * 0.3)
      c.bezierCurveTo(-34, 11 + sag, 18, 8 + sag, 60, 34 + rise)
      c.stroke()
    }
    c.lineWidth = 1.7
    bow(0, 0)
    c.lineWidth = 1.3
    bow(3, 7)
    c.lineWidth = 1
    bow(1, 3.4)
    // Feet.
    line(c, 1.8, [-30, 0], [-30, 14])
    line(c, 1.8, [22, 0], [22, 15])
    // Ribs that turn up into oars and masts.
    for (const [px, tall, lean] of [[-42, 24, -6], [-28, 34, -7], [-13, 45, -7], [2, 52, -5], [17, 45, -2], [31, 34, 2]]) {
      const base = 12 + ((px - 0) / 60) ** 2 * 11
      c.lineWidth = 1.5
      c.beginPath()
      c.moveTo(px - 5, base - 3)
      c.quadraticCurveTo(px + 1, base + tall * 0.45, px + lean, base + tall)
      c.stroke()
      c.lineWidth = 1.1
      c.beginPath()
      c.moveTo(px + 5, base - 3)
      c.quadraticCurveTo(px + 5, base + tall * 0.28, px + lean * 0.5 + 6, base + tall * 0.66)
      c.stroke()
    }
  })
  figure(c, WALKER, beside(b, -0.9, -2.6), low + 2, u * 0.95)
  gulls(b, x - u * 1.4, y - u * 2.4, 5, 0.1)
}

const moscow: Painter = (b) => {
  const { c, w, y, u, random } = b
  town(b, 29, 0.3, 0.4)
  const at = beside(b, 2.5, 1.3)
  const k = (u * (w > b.h ? 4.7 : 4.3)) / 66
  /** A tower with an onion on it. */
  const onion = (x: number, foot: number, body: number, half: number) => {
    twin(c, [[half, foot], [half, foot + body], [half * 1.18, foot + body], [half * 1.18, foot + body + 1], [half * 0.86, foot + body + 1.4], [half * 0.8, foot + body + 4.4]], x)
    dome(c, x, foot + body + 4, half * 1.02, half * 3, 'onion')
    const tip = foot + body + 4 + half * 3
    box(c, x, tip - 0.8, 0.5, 5)
    box(c, x, tip + 1.9, 2.4, 0.5)
  }
  set(c, 0.34)
  stand(c, at, y + u * 0.42, k, () => {
    box(c, 0, 0, 58, 12)
    for (let i = 0; i < 9; i++) twin(c, [[3, 11.6], [0.2, 16]], -25 + i * 6.2)
    // The tent in the middle, and the crowd around it.
    twin(c, [[6.4, 10], [6.4, 26], [7.4, 27], [6, 30], [1.7, 52], [2.3, 53], [1.7, 55]])
    dome(c, 0, 55, 2.1, 6.4, 'onion')
    box(c, 0, 60.6, 0.5, 5.4)
    box(c, 0, 63.4, 2.6, 0.5)
    onion(-21, 10, 12, 4.8)
    onion(21, 10, 13.5, 4.8)
    onion(-11.4, 10, 19, 3.7)
    onion(12, 10, 20.5, 3.7)
    onion(-29, 4, 8.4, 3.2)
    onion(29.4, 4, 9.6, 3.2)
    set(c, 0.34, 0.9)
    for (let i = 0; i < 8; i++) arch(c, -22 + i * 6.2, 3, 2, 4.6)
    for (const [x, level] of [[-21, 16], [21, 17], [-11.4, 23], [12, 24], [0, 20]]) arch(c, x, level, 1.4, 3.6)
  })
  // The Kremlin wall and the tower with the clock and the star.
  const gate = beside(b, -3.3, -2.9)
  set(c, 0.44)
  c.fillRect(0, y + u * 0.02, gate + u * 0.2, u * 0.42)
  for (let px = 0; px < gate; px += u * 0.13) c.fillRect(px, y - u * 0.06, u * 0.07, u * 0.1)
  stand(c, gate, y + u * 0.42, (u * 3.7) / 71, () => {
    twin(c, [[9, 0], [8.6, 26], [9.4, 27], [9.4, 30], [6.4, 31], [6.4, 45], [7, 46], [4.6, 48], [4.6, 53], [5, 54], [0.8, 68]])
    for (const side of [-1, 1]) twin(c, [[1, 29], [0.9, 33], [0.1, 38]], side * 8.2)
    c.fillStyle = far(0.44, 1)
    c.beginPath()
    c.arc(0, 40, 3.3, 0, TURN)
    for (let i = 0; i < 10; i++) {
      const [a, r] = [Math.PI / 2 + (i * Math.PI) / 5, i % 2 ? 0.9 : 2.3]
      if (i) c.lineTo(Math.cos(a) * r, 70 + Math.sin(a) * r)
      else c.moveTo(Math.cos(a) * r, 70 + Math.sin(a) * r)
    }
    c.fill()
  })
  streets(b, 0.85, { flat: 0.3 })
  for (let i = 0; i < 16; i++) spruce(b, w * random(), y + u * between(random, 1.2, 1.9), u * between(random, 0.6, 1.1), 0.14)
  rooftops(b, 1.05)
}

/* ---------- The Americas ---------- */

const newYork: Painter = (b) => {
  const { c, w, h, y, u } = b
  const wide = w > h
  towers(b, { from: -u, to: w + u, y, tall: u * 2.3, air: 0.8, lamps: 0.24, shape: (t) => 0.5 + 0.5 * Math.abs(Math.sin(t * 7)) })
  const k = (u * (wide ? 5.4 : 4.9)) / 541
  set(c, 0.56)
  const empire = beside(b, -4.3, -3.4)
  stand(c, empire, y, k * 0.86, () => twin(c, [[44, 0], [44, 26], [34, 27], [34, 92], [28, 93], [28, 300], [22, 301], [22, 322], [12, 323], [12, 368], [7, 381], [3, 386], [1.4, 443]]))
  windows(b, empire - 26 * k * 0.86, y - 296 * k * 0.86, 52 * k * 0.86, 290 * k * 0.86, Math.max(3, u * 0.085), 0.56, 0.55)
  towers(b, { from: -u, to: w + u, y, tall: u * 2, air: 0.56, lamps: 0.4, shape: (t) => 0.35 + 0.65 * Math.exp(-(((t - (wide ? 0.72 : 0.68)) / 0.2) ** 2)) })
  const at = beside(b, 2.9, 1.6)
  set(c, 0.38)
  stand(c, at, y + 1, k, () => {
    // One World Trade Center, square at the foot and turned at the top.
    c.beginPath()
    c.moveTo(-31, 0)
    c.lineTo(-31, 57)
    c.lineTo(-22, 417)
    c.lineTo(22, 417)
    c.lineTo(31, 57)
    c.lineTo(31, 0)
    c.fill()
    twin(c, [[9, 417], [9, 424], [3, 426], [1.6, 480], [0.7, 541]])
    for (const [x, half, tall] of [[-86, 22, 226], [-142, 24, 288], [74, 25, 298], [130, 22, 241], [186, 26, 190], [-198, 20, 180]]) {
      box(c, x, 0, half * 2, tall)
      if (tall > 280) twin(c, [[half, tall], [half * 0.5, tall + 16], [half * 0.5, tall + 28]], x)
      else if (tall < 200) twin(c, [[half, tall], [0.5, tall + 42]], x)
    }
  })
  for (const [x, half, tall] of [[0, 23, 400], [-86, 20, 220], [-142, 22, 282], [74, 23, 292], [130, 20, 236], [186, 24, 184], [-198, 18, 174]]) windows(b, at + (x - half) * k, y - tall * k, half * 2 * k, tall * 0.96 * k, Math.max(3, u * 0.085), 0.38, 0.55)
  set(c, 0.38)
  c.fillRect(0, y - u * 0.05, w, u * 0.09)
  // Brooklyn Bridge, near enough to read its arches.
  const tower = beside(b, -1.9, -1.5)
  const deck = y + u * 0.02
  set(c, 0.2)
  stand(c, tower, y + u * 0.75, (u * 2.5) / 84, () => {
    box(c, 0, 0, 27, 74)
    box(c, 0, 73, 30, 5)
    box(c, 0, 78, 28, 3)
    cut(c, () => {
      for (const side of [-1, 1]) arch(c, side * 6.2, 28, 7.4, 36, true)
    })
  })
  const top = y + u * 0.75 - (u * 2.5 * 80) / 84
  c.lineWidth = u * 0.03
  c.fillRect(0, deck, tower + u * 6.4, u * 0.055)
  for (const [from, to, dip] of [[tower - u * 9, tower, 1.25], [tower, tower + u * 6.4, 1.05]]) {
    const low = deck - u * 0.12
    const cable = (t: number) => (from < tower && to === tower ? lerp(low - u * dip, top, t ** 1.7) : lerp(top, low, 1 - (1 - t) ** 1.9))
    c.beginPath()
    for (let i = 0; i <= 40; i++) c.lineTo(lerp(from, to, i / 40), cable(i / 40))
    c.stroke()
    for (let i = 1; i < 40; i++) line(c, Math.max(0.5, u * 0.008), [lerp(from, to, i / 40), cable(i / 40)], [lerp(from, to, i / 40), deck])
    c.lineWidth = u * 0.03
  }
  embankment(b)
}

const stLouis: Painter = (b) => {
  const { c, w, h, y, u } = b
  towers(b, { from: -u, to: w + u, y, tall: u * 1.6, air: 0.72, lamps: 0.3, shape: (t) => 0.3 + 0.7 * Math.abs(Math.sin(t * 6 + 1)) })
  const at = beside(b, 0.4, 0)
  // An upside-down hanging chain, 192 metres each way. The sun goes down through it.
  const k = (u * (w > h ? 6 : 6.2)) / 192
  const inner = (x: number, tall: number, half: number) => tall - (tall / (Math.cosh(3.0022) - 1)) * (Math.cosh((3.0022 * x) / half) - 1)
  set(c, 0.28)
  stand(c, at, y + 2, k, () => {
    c.beginPath()
    for (let i = 0; i <= 80; i++) c.lineTo(-96 + (i * 192) / 80, Math.max(0, inner(-96 + (i * 192) / 80, 192, 96)))
    for (let i = 80; i >= 0; i--) c.lineTo(-80 + (i * 160) / 80, Math.max(0, inner(-80 + (i * 160) / 80, 186, 80)))
    c.closePath()
    c.fill()
  })
  woods(b, { seed: 8, tall: 0.26, air: 0.44 })
  set(c, 0.42)
  c.fillRect(0, y - u * 0.04, w, u * 0.09)
  // A paddle steamer.
  const [bx, by] = [beside(b, 3.7, 2.2), y + u * 0.95]
  set(c, 0.14)
  stand(c, bx, by, (u * 3.1) / 100, () => {
    c.beginPath()
    c.moveTo(-50, 7)
    c.lineTo(44, 7)
    c.lineTo(40, -4)
    c.lineTo(-44, -4)
    c.fill()
    for (const [level, wide, x] of [[7, 76, -2], [15, 68, -2], [23, 50, -4]]) {
      box(c, x, level + 6, wide + 5, 1.5)
      box(c, x, level, wide - 8, 7)
    }
    box(c, -22, 31, 13, 7)
    twin(c, [[8, 38], [6.4, 39.4]], -22)
    for (const x of [-34, -30]) {
      box(c, x, 30, 1.8, 20)
      twin(c, [[1.2, 50], [2, 53]], x)
    }
    c.lineWidth = 1.6
    c.beginPath()
    c.arc(47, 9, 11, 0, TURN)
    c.stroke()
    for (let i = 0; i < 6; i++) line(c, 1.1, [47 + Math.cos((i * Math.PI) / 6) * 11, 9 + Math.sin((i * Math.PI) / 6) * 11], [47 - Math.cos((i * Math.PI) / 6) * 11, 9 - Math.sin((i * Math.PI) / 6) * 11])
    set(c, 0.14, 0.95)
    for (const level of [9, 17, 25]) for (let i = 0; i < 9 - (level > 20 ? 3 : 0); i++) box(c, -33 + i * 7.4, level, 3.4, 3)
  })
  const edge = ground(b, 56, h - u * 1.2, 0.25)
  grass(b, edge, { tall: 0.75, each: 2.1 })
  const right = w * 0.97
  broadleaf(b, right, edge(right) + u * 0.4, u * 4.6, 0, 0.42)
}

const sanFrancisco: Painter = (b) => {
  const { c, w, h, y, u, x } = b
  const wide = w > h
  ridge(b, { seed: 33, tall: 1.9, air: 0.74, peaks: 2.6, sharp: 0.25, rough: 0.42, shape: (t) => Math.max(0, (t - (wide ? 0.72 : 0.66)) * 4.2) })
  ridge(b, { seed: 20, tall: 1, air: 0.82, peaks: 3, sharp: 0.2, rough: 0.4, shape: (t) => Math.max(0, 1 - t * (wide ? 3.4 : 4.4)) })
  // Seen along its length, so the far tower is the smaller one.
  const near = { x: beside(b, 3.9, 2.9), foot: y + u * 0.72, tall: u * (wide ? 5.6 : 5) }
  const away = { x: beside(b, -4, -2.6), foot: y + u * 0.14, tall: u * (wide ? 2.3 : 2) }
  const tower = ({ x: px, foot, tall }: typeof near, air: number) => {
    set(c, air)
    stand(c, px, foot, tall / 100, () => {
      for (const side of [-1, 1]) twin(c, [[2.6, 0], [2.6, 30], [2.3, 31], [2.3, 52], [2, 53], [2, 72], [1.7, 73], [1.7, 100]], side * 6.6)
      box(c, 0, 0, 22, 4)
      for (const [level, thick] of [[94, 6], [74, 5], [54, 5], [36, 4]]) box(c, 0, level, 14, thick)
      line(c, 1, [-5, 6], [5, 26])
      line(c, 1, [5, 6], [-5, 26])
    })
  }
  const level = (t: { foot: number; tall: number }) => t.foot - t.tall * 0.31
  const crown = (t: { foot: number; tall: number }) => t.foot - t.tall
  const deck = (px: number) => lerp(level(away), level(near), ((px - away.x) / (near.x - away.x)) ** 1.55)
  tower(away, 0.5)
  c.fillStyle = far(0.3)
  c.beginPath()
  for (let i = 0; i <= 60; i++) {
    const px = lerp(away.x, near.x, i / 60)
    c.lineTo(px, deck(px))
  }
  c.lineTo(near.x, deck(near.x) + u * 0.17)
  for (let i = 60; i >= 0; i--) {
    const px = lerp(away.x, near.x, i / 60)
    c.lineTo(px, deck(px) + u * lerp(0.05, 0.17, i / 60))
  }
  c.fill()
  set(c, 0.42)
  c.fillRect(0, level(away) - 1, away.x, u * 0.05)
  set(c, 0.22)
  c.beginPath()
  c.moveTo(near.x, deck(near.x))
  c.lineTo(w + 4, deck(near.x) - u * 0.5)
  c.lineTo(w + 4, deck(near.x) - u * 0.26)
  c.lineTo(near.x, deck(near.x) + u * 0.17)
  c.fill()
  const cable = (t: number) => {
    const px = lerp(away.x, near.x, t)
    const sag = deck(px) - u * lerp(0.1, 0.2, t)
    // Down from the far tower, and up to the near one, which is closer and so steeper.
    return t < 0.42 ? lerp(crown(away), sag, 1 - (1 - t / 0.42) ** 2) : lerp(sag, crown(near), ((t - 0.42) / 0.58) ** 2)
  }
  set(c, 0.28)
  c.lineWidth = Math.max(1, u * 0.036)
  c.beginPath()
  for (let i = 0; i <= 80; i++) c.lineTo(lerp(away.x, near.x, i / 80), cable(i / 80))
  c.stroke()
  for (let i = 1; i < 46; i++) {
    const t = (i / 46) ** 0.86
    const px = lerp(away.x, near.x, t)
    line(c, Math.max(0.5, u * lerp(0.006, 0.014, t)), [px, cable(t)], [px, deck(px)])
  }
  c.beginPath()
  for (let i = 0; i <= 30; i++) c.lineTo(lerp(near.x, w + u, i / 30), lerp(crown(near), deck(near.x) - u * 0.5, 1 - (1 - i / 30) ** 1.6))
  c.lineWidth = Math.max(1, u * 0.036)
  c.stroke()
  c.beginPath()
  c.moveTo(away.x, crown(away))
  c.quadraticCurveTo(away.x - u * 1.6, level(away) - u * 0.2, away.x - u * 4, level(away))
  c.lineWidth = Math.max(0.7, u * 0.018)
  c.stroke()
  tower(near, 0.16)
  sail(b, x - u * 0.6, y + u * 0.36, u * 0.85, 0.3)
  sail(b, x - u * 2.3, y + u * 0.2, u * 0.55, 0.44)
  const edge = ground(b, 25, h - u * 1.4, 0.45, 0, -1.6)
  grass(b, edge, { tall: 0.7, each: 2 })
  // A bent cypress on the bluff.
  const right = w * 0.94
  set(c, 0)
  limb(c, right, edge(right) + 4, right + u * 0.7, edge(right) - u * 1.5, 0.16, u * 0.2, u * 0.1)
  c.beginPath()
  for (let i = 0; i < 260; i++) {
    const [px, py] = [right + u * between(b.random, -0.5, 2), edge(right) - u * (1.45 + between(b.random, 0, 0.6) * b.random())]
    c.moveTo(px + 3, py)
    c.ellipse(px, py, u * 0.1, u * 0.05, -0.2, 0, TURN)
  }
  c.fill()
}

const rio: Painter = (b) => {
  const { c, w, h, y, u, random } = b
  ridge(b, { seed: 47, foot: 0.2, tall: 2.6, air: 0.84, peaks: 4.6, sharp: 0.14, rough: 0.36, gap: 0.45 })
  // Corcovado, with the figure on top a little larger than life so it can be seen.
  const peak = beside(b, -3.6, -2.7)
  set(c, 0.68)
  c.beginPath()
  c.moveTo(peak - u * 3.8, y + 1)
  c.bezierCurveTo(peak - u * 2, y - u * 0.8, peak - u * 1, y - u * 1.4, peak - u * 0.42, y - u * 3)
  c.quadraticCurveTo(peak - u * 0.18, y - u * 3.5, peak, y - u * 3.55)
  c.quadraticCurveTo(peak + u * 0.2, y - u * 3.5, peak + u * 0.3, y - u * 3)
  c.bezierCurveTo(peak + u * 0.6, y - u * 1.9, peak + u * 1.8, y - u * 0.9, peak + u * 3.2, y + 1)
  c.fill()
  set(c, 0.6)
  stand(c, peak, y - u * 3.5, (u * 0.72) / 38, () => {
    box(c, 0, 0, 5.4, 8)
    twin(c, [[3.7, 8], [2.9, 22], [3.3, 27], [2, 32], [1.2, 33]])
    c.beginPath()
    c.arc(0, 35, 2.1, 0, TURN)
    c.fill()
    c.beginPath()
    c.moveTo(-14, 29.5)
    c.lineTo(14, 29.5)
    c.lineTo(14, 27.8)
    c.lineTo(3, 25)
    c.lineTo(-3, 25)
    c.lineTo(-14, 27.8)
    c.fill()
  })
  // Sugarloaf and the smaller hill beside it, joined by the cable car.
  const loaf = beside(b, 3.4, 2.1)
  set(c, 0.44)
  c.beginPath()
  c.moveTo(loaf - u * 4, y + 1)
  c.bezierCurveTo(loaf - u * 3.7, y - u * 0.9, loaf - u * 3.2, y - u * 1.35, loaf - u * 2.5, y - u * 1.35)
  c.bezierCurveTo(loaf - u * 1.9, y - u * 1.35, loaf - u * 1.6, y - u * 0.8, loaf - u * 1.2, y - u * 0.62)
  c.bezierCurveTo(loaf - u * 0.95, y - u * 2.2, loaf - u * 0.75, y - u * 3.1, loaf - u * 0.12, y - u * 3.15)
  c.bezierCurveTo(loaf + u * 0.72, y - u * 3.15, loaf + u * 0.85, y - u * 1.9, loaf + u * 1.2, y - u * 1.1)
  c.bezierCurveTo(loaf + u * 1.5, y - u * 0.6, loaf + u * 2.2, y - u * 0.5, loaf + u * 2.7, y + 1)
  c.fill()
  c.lineWidth = Math.max(0.7, u * 0.014)
  c.beginPath()
  c.moveTo(loaf - u * 2.5, y - u * 1.4)
  c.quadraticCurveTo(loaf - u * 1.3, y - u * 1.9, loaf - u * 0.2, y - u * 3.2)
  c.stroke()
  c.fillRect(loaf - u * 1.46, y - u * 2.02, u * 0.16, u * 0.12)
  towers(b, { from: -u, to: loaf - u * 3.6, y: y + 1, tall: u * 0.5, air: 0.5, lamps: 0.6 })
  lamps(b, 60, 0.5, () => [random() * w, y - u * random() * 0.22], 0.03)
  set(c, 0.5)
  c.fillRect(0, y - u * 0.04, w, u * 0.07)
  sail(b, beside(b, 0.3, 0.2) - u * 1.5, y + u * 0.5, u * 1, 0.26)
  sail(b, beside(b, 1.6, 1.4), y + u * 0.24, u * 0.62, 0.42, true)
  const edge = ground(b, 4, h - u * 1.4, 0.2, 0, -1)
  const right = w * 0.95
  palm(b, right, edge(right) + u * 0.4, u * 5.3, -0.17)
  palm(b, right - u * 1.6, edge(right) + u * 0.4, u * 3.8, 0.1)
  grass(b, edge, { tall: 0.7, each: 2.2 })
}

/* ---------- The Pacific ---------- */

const hangaRoa: Painter = (b) => {
  const { c, w, h, y, u, x } = b
  ridge(b, { seed: 8, tall: 0.9, air: 0.82, peaks: 2.4, sharp: 0.2, shape: (t) => Math.max(0, 1 - t * 3) })
  const edge = ground(b, 28, h - u * 1.35, 0.16, 0.02)
  // Moai stand with their backs to the sea, on platforms of fitted stone.
  const top = h - u * 1.75
  const from = beside(b, 0.9, -2.4)
  set(c, 0.02)
  c.fillRect(from - u * 0.9, top, u * (w > h ? 9 : 7.4), h - top)
  for (let px = from - u * 0.9; px < from + u * (w > h ? 8.1 : 6.5); px += u * 0.42) c.fillRect(px, top - u * 0.05, u * 0.38, u * 0.1)
  const moai = 'M-15 0L18 0L19 -0L21 26Q23 38 17 45L18 60L17.500 88Q17 95 10 95.500L-9 94Q-14 93 -14.500 86L-13.500 82L-21 66L-15 62.500L-16.500 58.500L-13.500 56L-15 51L-9 46Q-16 40 -17 27Z'
  const hat = 'M-13 92L15 93L14 110Q1 114 -12 110Z'
  ;([[0, 2.75, true], [1.55, 3.15, false], [3.25, 3.6, true], [5, 3.3, false], [6.6, 2.5, false]] as const).forEach(([dx, tall, crowned], i) => {
    if (w <= h && i > 3) return
    set(c, 0.02)
    figure(c, moai, from + dx * u, top + 2, u * tall)
    if (crowned) figure(c, hat, from + dx * u, top + 2, u * tall)
  })
  grass(b, edge, { tall: 0.5, each: 2 })
  gulls(b, x - u * 2.6, y - u * 2.6, 4, 0.12)
}

const honolulu: Painter = (b) => {
  const { c, w, h, y, u, x, random } = b
  // The Waiʻanae hills, at the dry end of the island.
  const from = beside(b, 1.6, 1.2) / w
  ridge(b, { seed: 52, tall: 1.5, air: 0.78, peaks: 3.4, sharp: 0.6, shape: (t) => Math.min(1, Math.max(0, (t - from) / 0.24)) ** 0.8 })
  // An outrigger with six paddlers.
  const [bx, by] = [x - u * (w > h ? 2.3 : 1.2), y + u * 0.72]
  set(c, 0.2)
  stand(c, bx, by, (u * 2.7) / 100, () => {
    c.beginPath()
    c.moveTo(-52, 9)
    c.quadraticCurveTo(0, 1, 52, 11)
    c.quadraticCurveTo(44, -4, 34, -4)
    c.lineTo(-40, -4)
    c.closePath()
    c.fill()
    line(c, 1.3, [-20, 4], [-24, -11])
    line(c, 1.3, [16, 4], [12, -11])
    line(c, 2, [-34, -11], [26, -11])
    for (let i = 0; i < 6; i++) {
      const px = -34 + i * 13
      line(c, 4.4, [px, 4], [px + 3, 14])
      c.beginPath()
      c.arc(px + 4.4, 18.4, 2.6, 0, TURN)
      c.fill()
      line(c, 1, [px + 6, 14], [px + 10, -6])
    }
  })
  sail(b, x + u * 1.1, y + u * 0.26, u * 0.9, 0.36, true)
  const edge = ground(b, 4, h - u * 2.1, 0.16, 0.02, -1)
  // Two people with boards, looking for one more wave.
  set(c, 0)
  for (const [px, tall, flip] of [[beside(b, 0.4, -1.4), 1.15, false], [beside(b, 1.1, -0.7), 1.05, true]] as const) {
    figure(c, WALKER, px, edge(px) + 3, u * tall, flip)
    stand(c, px + u * (flip ? 0.24 : -0.26), edge(px) + 3, (u * tall) / 100, () => {
      c.beginPath()
      c.ellipse(0, 66, 8, 66, 0.05, 0, TURN)
      c.fill()
    })
  }
  const right = w * 0.92
  palm(b, right, edge(right) + u * 0.3, u * 6.5, -0.28)
  palm(b, right - u * 0.9, edge(right) + u * 0.3, u * 4.5, 0.1)
  if (w > h) palm(b, u * 0.6, edge(0) + u * 0.4, u * 4.7, 0.16)
  // Torches along the sand.
  for (let i = 0; i < (w > h ? 5 : 3); i++) {
    const px = right - u * (2.2 + i * 1.5)
    set(c, 0)
    limb(c, px, edge(px) + 3, px + u * between(random, -0.04, 0.04), edge(px) - u * 1.05, 0, u * 0.05, u * 0.04)
    c.fillStyle = far(0, 1)
    c.beginPath()
    c.ellipse(px, edge(px) - u * 1.16, u * 0.055, u * 0.12, 0, 0, TURN)
    c.fill()
  }
  grass(b, edge, { from: right - u * 1.4, tall: 0.5, each: 2.6 })
}

const sydney: Painter = (b) => {
  const { c, w, h, y, u } = b
  const wide = w > h
  ridge(b, { seed: 37, tall: 0.42, air: 0.78, peaks: 3, sharp: 0.1 })
  towers(b, { from: -u, to: beside(b, -4.6, -3.2), y, tall: u * 2.4, air: 0.66, lamps: 0.4 })
  houses(b, { from: beside(b, 5.4, 4), to: w + u, y: y + 1, tall: u * 0.26, air: 0.66, lamps: 0.5 })
  // The bridge: two curves that never quite meet, on stone pylons. The sun goes down through it.
  const mid = beside(b, 2.7, 1.7)
  set(c, 0.5)
  stand(c, mid, y, (u * (wide ? 8.4 : 7)) / 503, () => {
    const lower = (x: number) => 116 * (1 - (x / 251) ** 2)
    const upper = (x: number) => 57 + 77 * (1 - (x / 251) ** 2)
    c.lineWidth = 5
    for (const curve of [lower, upper]) {
      c.beginPath()
      for (let i = 0; i <= 60; i++) c.lineTo(-251 + (i * 502) / 60, curve(-251 + (i * 502) / 60))
      c.stroke()
    }
    for (let i = 0; i <= 28; i++) {
      const x = -251 + (i * 502) / 28
      line(c, 2, [x, lower(x)], [x, upper(x)])
      if (i < 28) line(c, 1.7, [x, lower(x)], [x + 502 / 28, upper(x + 502 / 28)])
      if (lower(x) > 54) line(c, 1.4, [x, lower(x)], [x, 52])
    }
    c.fillRect(-470, 49, 940, 6.4)
    for (const side of [-1, 1]) for (const dx of [262, 284]) twin(c, [[11, 0], [9.6, 84], [8.4, 89]], side * dx)
    for (const side of [-1, 1]) for (const dx of [320, 360, 400, 440]) box(c, side * dx, 0, 6, 50)
  })
  // The opera house: two halls, each a row of sails, the tallest facing the harbour.
  const at = beside(b, -3.7, -2.6)
  const shell = (from: number, tip: number, foot: number, tall: number, air: number) => {
    const long = tip - from
    c.beginPath()
    c.moveTo(from, 0)
    c.bezierCurveTo(from + long * 0.06, tall * 0.5, from + long * 0.5, tall * 0.9, tip, tall)
    c.bezierCurveTo(tip - (tip - foot) * 0.42, tall * 0.7, foot + (tip - foot) * 0.1, tall * 0.36, foot, 0)
    c.closePath()
    set(c, air)
    c.fill()
    set(c, air + 0.2)
    c.lineWidth = 0.9
    c.stroke()
  }
  const hall = (air: number) => {
    shell(24, 62, 49, 25, air + 0.03)
    shell(-4, 42, 26, 38, air + 0.02)
    shell(-18, -58, -45, 28, air + 0.02)
    shell(-36, 16, -2, 51, air)
  }
  stand(c, at, y + u * 0.4, (u * (wide ? 3.1 : 2.6)) / 67, () => {
    c.save()
    c.translate(-16, 11)
    c.scale(1.13, 1.13)
    hall(0.42)
    c.restore()
    c.save()
    c.translate(6, 10)
    hall(0.28)
    c.restore()
    set(c, 0.24)
    c.beginPath()
    c.moveTo(-92, 0)
    c.lineTo(-84, 11)
    c.lineTo(68, 11)
    c.lineTo(78, 0)
    c.fill()
    set(c, 0.24, 0.95)
    for (let i = 0; i < 21; i++) box(c, -76 + i * 7, 3, 3, 4)
  })
  set(c, 0.26)
  c.fillRect(at - u * 4.6, y + u * 0.38, u * 8.3, u * 0.08)
  sail(b, beside(b, 1.2, 0.9), y + u * 0.66, u * 0.95, 0.24)
  sail(b, beside(b, 4.6, 3.4), y + u * 0.3, u * 0.6, 0.4, true)
  const edge = ground(b, 25, h - u * 1.3, 0.35, 0, -1)
  const right = w * 0.96
  // A gum tree.
  broadleaf(b, right, edge(right) + u * 0.4, u * 4.6, 0, 0.4)
  grass(b, edge, { tall: 0.6, each: 2.2 })
}

const KANGAROO =
  'M18 0L40 0Q43 2 40 5L30 6L33 20Q44 26 50 38Q53 46 52 54L60 50L64 45L67 47L63 54L53 62Q52 72 55 80L60 84L66 84Q69 86 66 89L59 92L57 100L54 93L51 99L50 90Q45 84 44 72Q38 60 29 50Q18 38 17 26Q10 14 -14 6Q-30 1 -44 4Q-28 -4 -10 -1Q4 2 14 10Q12 4 18 0Z'

const uluru: Painter = (b) => {
  const { c, w, h, y, u, random } = b
  plain(b, 0.84, 0.05)
  woods(b, { seed: 14, tall: 0.12, air: 0.76 })
  const at = beside(b, 0.7, 0.2)
  const s = w > h ? 1 : 0.8
  const crag = wander(5)
  const outline = [[-5.3, 0], [-4.9, 0.55], [-4.3, 1.18], [-3.6, 1.5], [-2.2, 1.62], [-0.6, 1.66], [1, 1.6], [2.6, 1.5], [3.7, 1.22], [4.5, 0.72], [5, 0.3], [5.5, 0]]
  set(c, 0.6)
  c.beginPath()
  for (let i = 1; i < outline.length; i++) {
    const [[x1, y1], [x2, y2]] = [outline[i - 1], outline[i]]
    for (let k = 0; k < 14; k++) {
      const [px, py] = [lerp(x1, x2, k / 14), lerp(y1, y2, k / 14)]
      c.lineTo(at + px * s * u, y + u * 0.1 - (py + crag(px * 3.2 + 40) * 0.05 * Math.min(1, py * 2)) * s * u)
    }
  }
  c.lineTo(at + 5.5 * s * u, y + u * 0.1)
  c.fill()
  // Gullies worn by rain.
  set(c, 0.52)
  for (let i = 0; i < 26; i++) {
    const px = at + between(random, -4, 4.2) * s * u
    limb(c, px, y + u * 0.08, px + u * between(random, -0.12, 0.12), y + u * 0.1 - u * between(random, 0.5, 1.15) * s, between(random, -0.1, 0.1), u * 0.09, u * 0.015)
  }
  for (let i = 0; i < 13; i++) acacia(b, w * ((i + random()) / 13), y + u * between(random, 0.16, 0.5), u * between(random, 0.34, 0.62), 0.46)
  const edge = ground(b, 7, h - u * 1.45, 0.22)
  set(c, 0)
  const spot = beside(b, 3.3, 1.9)
  figure(c, KANGAROO, spot, edge(spot) + 3, u * 1.5, true)
  figure(c, KANGAROO, spot + u * 1.7, edge(spot + u * 1.7) + 3, u * 1.15, true)
  // Spinifex, in round tufts.
  c.lineCap = 'round'
  for (let i = 0; i < w / (u * 0.75); i++) {
    const [px, r] = [w * random(), u * between(random, 0.24, 0.5)]
    if (Math.abs(px - spot - u * 0.7) < u * 1.9) continue
    for (let k = 0; k < 34; k++) {
      const a = Math.PI * (0.04 + 0.92 * random())
      line(c, Math.max(0.6, u * 0.011), [px, edge(px) + 3], [px + Math.cos(a) * r, edge(px) + 3 - Math.sin(a) * r * 0.9])
    }
  }
  const right = w * 0.95
  acacia(b, right, edge(right) + 3, u * 3.3)
}

/** By name and country, as they are in the lists of towns. */
export const landmarks: Record<string, Landmark> = {
  'Kathmandu|NP': { over: 'behind Swayambhu', paint: kathmandu },
  'Pokhara|NP': { over: 'over Phewa Lake', paint: pokhara },
  'Agra|IN': { over: 'behind the Taj Mahal', paint: agra },
  'Varanasi|IN': { over: 'behind the ghats', paint: varanasi },
  'Lhasa|CN': { over: 'behind the Potala Palace', paint: lhasa },
  'Denpasar|ID': { over: 'behind Tanah Lot', paint: bali },
  'Siem Reap|KH': { over: 'over Angkor Wat', paint: siemReap },
  'Bangkok|TH': { over: 'behind Wat Arun', paint: bangkok },
  'Kuala Lumpur|MY': { over: 'behind the Petronas Towers', paint: kualaLumpur },
  'Singapore|SG': { over: 'over Marina Bay', paint: mirror(singapore) },
  'Shanghai|CN': { over: 'behind the towers of Pudong', paint: shanghai },
  'Tokyo|JP': { over: 'beside Mount Fuji', paint: tokyo },
  'Dubai|AE': { over: 'over the Persian Gulf', paint: mirror(dubai) },
  'Cairo|EG': { over: 'behind the pyramids', paint: mirror(giza) },
  'Marrakesh|MA': { over: 'behind the Koutoubia', paint: marrakesh },
  'Timbuktu|ML': { over: 'over the Sahara', paint: timbuktu },
  'Nairobi|KE': { over: 'over the savanna', paint: nairobi },
  'Morondava|MG': { over: 'down the avenue of the baobabs', paint: morondava },
  'Cape Town|ZA': { over: 'beside Lion’s Head', paint: capeTown },
  'Istanbul|TR': { over: 'behind the old city', paint: istanbul },
  'Oia|GR': { over: 'over the Aegean', paint: oia },
  'Athens|GR': { over: 'behind the Acropolis', paint: athens },
  'Rome|IT': { over: 'behind St Peter’s', paint: rome },
  'Venice|IT': { over: 'behind Santa Maria della Salute', paint: venice },
  'Barcelona|ES': { over: 'behind the Sagrada Família', paint: barcelona },
  'Paris|FR': { over: 'behind the Eiffel Tower', paint: paris },
  'London|GB': { over: 'behind the Houses of Parliament', paint: mirror(london) },
  'Amsterdam|NL': { over: 'over the windmills', paint: amsterdam },
  'Reykjavík|IS': { over: 'over Faxaflói bay', paint: reykjavik },
  'Moscow|RU': { over: 'behind St Basil’s', paint: moscow },
  'New York|US': { over: 'behind Manhattan', paint: mirror(newYork) },
  'St. Louis|US': { over: 'through the Gateway Arch', paint: stLouis },
  'San Francisco|US': { over: 'beyond the Golden Gate', paint: sanFrancisco },
  'Rio de Janeiro|BR': { over: 'behind Sugarloaf', paint: mirror(rio) },
  'Hanga Roa|CL': { over: 'behind the moai', paint: hangaRoa },
  'Honolulu|US': { over: 'off Waikiki', paint: honolulu },
  'Sydney|AU': { over: 'through the Harbour Bridge', paint: sydney },
  'Yulara|AU': { over: 'behind Uluru', paint: uluru },
}
