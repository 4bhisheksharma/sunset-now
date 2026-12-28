import { between, clamp, lerp, pick, seeded, smooth, type Random } from '../kit/maths.ts'

/**
 * Everything on the ground is painted once for each place, as facts rather than colours:
 * red is how much air lies in front of it, green how soon a lamp there comes on, and blue where it's wet.
 * A little blue marks what stands on this side of the water, so it isn't mirrored in it.
 * The sky then decides what it all looks like.
 */
export type Ink = CanvasRenderingContext2D

export interface Board {
  c: Ink
  w: number
  h: number
  /** The horizon, from the top. */
  y: number
  /** One degree of view. A tower three degrees high is a big one. */
  u: number
  /** Where the sun goes down. */
  x: number
  random: Random
}

const byte = (value: number) => Math.round(clamp(value) * 255)
export const far = (air: number, lamp = 0, wet = air < 0.1 ? 0.4 : 0) => `rgb(${byte(air)} ${byte(lamp)} ${byte(wet)})`

const TURN = Math.PI * 2

/** Smooth noise along a line, -1 to 1. */
export function wander(seed: number) {
  const random = seeded(seed)
  const values = Float32Array.from({ length: 512 }, () => random() * 2 - 1)
  return (t: number) => {
    const i = Math.floor(t)
    return lerp(values[i & 511], values[(i + 1) & 511], smooth(t - i))
  }
}

/* ---------- Land ---------- */

interface Ridge {
  seed: number
  /** Height of the foot and of the tallest part above it, in degrees above the horizon. */
  foot?: number
  tall: number
  air: number
  /** Extra air in the valleys. */
  mist?: number
  /** Peaks across the picture. */
  peaks?: number
  /** 1 is all edges, 0 is rolling. */
  sharp?: number
  /** How much small detail it has. Sand has little, rock has a lot. */
  rough?: number
  /** Leaves a gap where the sun goes down, from 0 to 1. */
  gap?: number
  /** A shape for the whole range: how high it is at each point across, 0 to 1. */
  shape?: (across: number) => number
  /** How far down it's filled, in pixels. */
  to?: number
}

/** A line of hills or mountains. Returns the height of the ground at any x, in pixels. */
export function ridge({ c, w, h, y, u, x: sun }: Board, { seed, foot = 0, tall, air, mist = 0.18, peaks = 5, sharp = 0.5, rough = 0.5, gap = 0, shape, to }: Ridge) {
  const line = wander(seed)
  const bottom = to ?? y + 1
  const at = (x: number) => {
    const t = (x / w) * peaks + seed * 7.13
    let sum = 0
    let part = 1
    let whole = 0
    for (let i = 0, k = 1; i < 7; i++, k *= 2.07) {
      const n = line(t * k + i * 31.7)
      sum += lerp(0.5 + 0.5 * n, 1 - Math.abs(n) * 1.35, sharp) * part
      whole += part
      part *= rough
    }
    const low = 1 - gap * Math.exp(-(((x - sun) / (u * 2.6)) ** 2))
    return y - u * (foot + tall * (sum / whole) * (shape?.(x / w) ?? 1) * low)
  }
  let top = bottom
  c.beginPath()
  c.moveTo(0, h > bottom ? bottom : h)
  for (let x = 0; x <= w + 2; x += 2) {
    const here = at(x)
    top = Math.min(top, here)
    c.lineTo(x, here)
  }
  c.lineTo(w + 2, bottom)
  c.closePath()
  const fade = c.createLinearGradient(0, top, 0, bottom)
  fade.addColorStop(0, far(air))
  fade.addColorStop(1, far(air + mist))
  c.fillStyle = fade
  c.fill()
  return at
}

/** The ground at your feet, from a height in pixels down to the bottom. Returns the height of its edge at any x. */
export function ground({ c, w, h, u }: Board, seed: number, top: number, rough: number, air = 0, slope = 0) {
  const line = wander(seed)
  const at = (x: number) => top + slope * (x / w - 0.5) * u + (line((x / u) * 0.35) * 0.6 + line((x / u) * 1.3 + 40) * 0.28 + line((x / u) * 4.6 + 80) * 0.12) * rough * u
  c.fillStyle = far(air)
  c.beginPath()
  c.moveTo(-4, h + 4)
  for (let x = -4; x <= w + 6; x += 3) c.lineTo(x, at(x))
  c.lineTo(w + 6, h + 4)
  c.closePath()
  c.fill()
  return at
}

/** Flat country, from the horizon down, with less and less air in front of it. */
export function plain({ c, w, h, y }: Board, air = 0.8, near = 0) {
  const fade = c.createLinearGradient(0, y - 1, 0, h)
  fade.addColorStop(0, far(air))
  fade.addColorStop(0.12, far(lerp(near, air, 0.62)))
  fade.addColorStop(0.4, far(lerp(near, air, 0.24)))
  fade.addColorStop(1, far(near))
  c.fillStyle = fade
  c.fillRect(0, y - 1, w, h - y + 2)
}

/** Water lying in the land: a paddy, a canal, a puddle. */
export function wet(c: Ink, path: () => void, air = 0) {
  c.fillStyle = far(air, 0, 1)
  c.beginPath()
  path()
  c.fill()
}

export function grass(b: Board, at: (x: number) => number, { from = 0, to = b.w, tall = 0.5, each = 2.2, air = 0 }: { from?: number; to?: number; tall?: number; each?: number; air?: number } = {}) {
  const { c, u, random } = b
  c.strokeStyle = far(air)
  c.lineCap = 'round'
  for (let x = from; x < to; x += each * (0.4 + random() * 1.2)) {
    const long = tall * u * (0.25 + 0.75 * random() ** 1.6)
    const lean = between(random, -0.42, 0.42) * long
    const foot = at(x) + 2
    c.lineWidth = Math.max(0.6, u * between(random, 0.008, 0.02))
    c.beginPath()
    c.moveTo(x, foot)
    c.quadraticCurveTo(x + lean * 0.2, foot - long * 0.6, x + lean, foot - long)
    c.stroke()
  }
}

/** Grass heavy with seed, or rice. */
export function ears(b: Board, at: (x: number) => number, { from = 0, to = b.w, tall = 0.8, each = 9 }: { from?: number; to?: number; tall?: number; each?: number } = {}) {
  const { c, u, random } = b
  c.strokeStyle = c.fillStyle = far(0)
  c.lineCap = 'round'
  for (let x = from; x < to; x += each * (0.4 + random() * 1.2)) {
    const long = tall * u * between(random, 0.55, 1)
    const lean = between(random, -0.35, 0.5) * long
    const foot = at(x) + 2
    c.lineWidth = Math.max(0.6, u * 0.011)
    c.beginPath()
    c.moveTo(x, foot)
    c.quadraticCurveTo(x + lean * 0.1, foot - long * 0.8, x + lean, foot - long)
    c.stroke()
    for (let i = 0; i < 9; i++) {
      const t = i / 9
      c.beginPath()
      c.ellipse(x + lean * (0.62 + t * 0.42), foot - long * (0.86 + t * 0.17) + (i % 2 ? 1 : -1) * u * 0.008, u * 0.022, u * 0.01, Math.atan2(-long, lean) + 0.5, 0, TURN)
      c.fill()
    }
  }
}

/* ---------- Trees ---------- */

/** A tapering, bending limb. */
function limb(c: Ink, x: number, y: number, x2: number, y2: number, bend: number, from: number, to: number) {
  const nx = -(y2 - y)
  const ny = x2 - x
  const mx = (x + x2) / 2 + nx * bend
  const my = (y + y2) / 2 + ny * bend
  const long = Math.hypot(nx, ny) || 1
  const [ax, ay] = [nx / long, ny / long]
  c.beginPath()
  c.moveTo(x + (ax * from) / 2, y + (ay * from) / 2)
  c.quadraticCurveTo(mx + (ax * (from + to)) / 4, my + (ay * (from + to)) / 4, x2 + (ax * to) / 2, y2 + (ay * to) / 2)
  c.lineTo(x2 - (ax * to) / 2, y2 - (ay * to) / 2)
  c.quadraticCurveTo(mx - (ax * (from + to)) / 4, my - (ay * (from + to)) / 4, x - (ax * from) / 2, y - (ay * from) / 2)
  c.closePath()
  c.fill()
}

/** A cloud of leaves with light showing through its edges. */
function leaves(c: Ink, random: Random, x: number, y: number, rx: number, ry: number, size: number, flat = 1) {
  const count = Math.round(clamp(((rx * ry) / (size * size)) * 2.3, 14, 1500))
  c.beginPath()
  for (let i = 0; i < count; i++) {
    const a = random() * TURN
    const r = Math.sqrt(random())
    // Thicker in the middle, loose at the edge.
    const reach = r * (1 + (random() < 0.12 ? 0.16 : 0))
    const px = x + Math.cos(a) * rx * reach
    const py = y + Math.sin(a) * ry * reach * (Math.sin(a) > 0 ? flat : 1)
    const s = size * between(random, 0.5, 1.25) * (1.1 - r * 0.45)
    c.moveTo(px + s, py)
    c.ellipse(px, py, s, s * between(random, 0.45, 0.8), random() * 3, 0, TURN)
  }
  c.fill()
}

export function palm(b: Board, x: number, y: number, tall: number, lean = 0.2, air = 0) {
  const { c, random } = b
  c.fillStyle = c.strokeStyle = far(air)
  const tx = x + lean * tall
  const ty = y - tall * 0.8
  // The trunk swells at the foot and bends more near the ground.
  const wide = tall * 0.034
  const steps = 26
  const spine = (t: number) => [x + (tx - x) * t ** 1.5, y + (ty - y) * t] as const
  c.beginPath()
  for (let i = 0; i <= steps; i++) {
    const [px, py] = spine(i / steps)
    const half = wide * (0.62 - 0.24 * (i / steps) + 0.7 * Math.exp((-i / steps) * 16)) + (i % 2) * wide * 0.05
    if (i) c.lineTo(px - half, py)
    else c.moveTo(px - half, py + 3)
  }
  for (let i = steps; i >= 0; i--) {
    const [px, py] = spine(i / steps)
    const half = wide * (0.62 - 0.24 * (i / steps) + 0.7 * Math.exp((-i / steps) * 16))
    c.lineTo(px + half, py + (i ? 0 : 3))
  }
  c.fill()
  const fronds = 15
  c.lineCap = 'round'
  for (let i = 0; i < fronds; i++) {
    const angle = -Math.PI * 1.14 + (Math.PI * 1.28 * (i + between(random, -0.3, 0.3))) / (fronds - 1)
    const long = tall * between(random, 0.36, 0.46) * (0.86 + 0.14 * Math.abs(Math.cos(angle)))
    const drop = tall * between(random, 0.13, 0.25)
    const rib = (t: number) => [tx + Math.cos(angle) * long * t * (1 - 0.12 * t), ty + Math.sin(angle) * long * t * (1 - 0.25 * t) + drop * t * t] as const
    c.lineWidth = Math.max(0.8, tall * 0.008)
    c.beginPath()
    c.moveTo(tx, ty)
    for (let k = 1; k <= 12; k++) c.lineTo(...rib(k / 12))
    c.stroke()
    c.lineWidth = Math.max(0.55, tall * 0.0042)
    c.beginPath()
    for (let k = 2; k < 34; k++) {
      const t = k / 34
      const [px, py] = rib(t)
      const [qx, qy] = rib(t + 0.02)
      const way = Math.atan2(qy - py, qx - px)
      const reach = long * 0.27 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1)) ** 0.7 * between(random, 0.75, 1.1)
      for (const side of [-1, 1]) {
        const turn = way + side * between(random, 0.75, 1)
        // Leaflets hang.
        const ex = px + Math.cos(turn) * reach * 0.8
        const ey = py + Math.sin(turn) * reach * 0.55 + reach * 0.42
        c.moveTo(px, py)
        c.quadraticCurveTo((px + ex) / 2, (py + ey) / 2 - reach * 0.12, ex, ey)
      }
    }
    c.stroke()
  }
  for (let i = 0; i < 6; i++) {
    c.beginPath()
    c.arc(tx + between(random, -1, 1) * tall * 0.022, ty + between(random, 0, 1) * tall * 0.03, tall * 0.014, 0, TURN)
    c.fill()
  }
}

/** The flat-topped tree of the savanna. */
export function acacia(b: Board, x: number, y: number, tall: number, air = 0) {
  const { c, random } = b
  c.fillStyle = far(air)
  const fork = y - tall * between(random, 0.3, 0.42)
  const lean = between(random, -0.05, 0.05) * tall
  limb(c, x, y + 2, x + lean, fork, 0.06, tall * 0.052, tall * 0.036)
  const arms = 5
  const tops: Array<[number, number, number]> = []
  for (let i = 0; i < arms; i++) {
    const side = (i / (arms - 1)) * 2 - 1
    const tx = x + lean + side * tall * between(random, 0.42, 0.62)
    const ty = y - tall * (0.86 - Math.abs(side) * between(random, 0.05, 0.14))
    limb(c, x + lean, fork, tx, ty, -side * 0.18, tall * 0.027, tall * 0.007)
    limb(c, lerp(x + lean, tx, 0.55), lerp(fork, ty, 0.55) - tall * 0.02, tx - side * tall * 0.16, ty - tall * 0.05, 0.1, tall * 0.012, tall * 0.004)
    tops.push([tx, ty, side])
  }
  for (const [tx, ty, side] of tops) {
    leaves(c, random, tx, ty - tall * 0.02, tall * 0.27, tall * 0.055, tall * 0.0105, 0.65)
    leaves(c, random, tx - side * tall * 0.17, ty - tall * 0.07, tall * 0.23, tall * 0.05, tall * 0.0105, 0.55)
  }
}

export function broadleaf(b: Board, x: number, y: number, tall: number, air = 0, wide = 0.42) {
  const { c, random } = b
  c.fillStyle = far(air)
  const grow = (px: number, py: number, angle: number, long: number, thick: number, depth: number) => {
    const ex = px + Math.cos(angle) * long
    const ey = py + Math.sin(angle) * long
    limb(c, px, py, ex, ey, between(random, -0.12, 0.12), thick, thick * 0.6)
    if (!depth) return
    for (let i = 0; i < 3; i++) grow(ex, ey, angle + (i - 1) * between(random, 0.35, 0.65) + between(random, -0.12, 0.12), long * between(random, 0.55, 0.72), thick * 0.55, depth - 1)
  }
  grow(x, y + 2, -Math.PI / 2 + between(random, -0.06, 0.06), tall * 0.34, tall * 0.055, 2)
  const crown = y - tall * 0.64
  leaves(c, random, x, crown - tall * 0.02, tall * wide * 0.55, tall * 0.23, tall * 0.0125)
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TURN + between(random, -0.2, 0.2)
    const out = between(random, 0.55, 0.78)
    leaves(c, random, x + Math.cos(a) * tall * wide * out, crown + Math.sin(a) * tall * out * 0.36, tall * between(random, 0.1, 0.16), tall * between(random, 0.06, 0.1), tall * 0.0105, 0.7)
  }
}

export function spruce(b: Board, x: number, y: number, tall: number, air = 0) {
  const { c, random } = b
  c.fillStyle = far(air)
  const wide = tall * between(random, 0.15, 0.2)
  const tiers = Math.round(clamp(tall / 6, 8, 24))
  c.fillRect(x - tall * 0.012, y - tall * 0.12, tall * 0.024, tall * 0.13 + 2)
  c.beginPath()
  c.moveTo(x, y - tall)
  const side = (way: number) => {
    const points: Array<[number, number]> = []
    for (let i = 1; i <= tiers; i++) {
      const t = i / tiers
      const reach = wide * t ** 0.85 * between(random, 0.72, 1.08)
      const level = y - tall * (1 - t * 0.93)
      points.push([x + way * reach, level + tall * 0.014], [x + way * reach * 0.42, level - tall * 0.004])
    }
    return points
  }
  for (const point of side(1)) c.lineTo(...point)
  for (const point of side(-1).reverse()) c.lineTo(...point)
  c.closePath()
  c.fill()
}

/** Tall and narrow: a poplar, or a cypress beside a chapel. */
export function cypress(b: Board, x: number, y: number, tall: number, air = 0, wide = 0.1) {
  const { c, random } = b
  c.fillStyle = far(air)
  c.fillRect(x - tall * 0.012, y - tall * 0.1, tall * 0.024, tall * 0.1 + 2)
  c.beginPath()
  const n = 30
  for (const way of [1, -1])
    for (let i = 0; i <= n; i++) {
      const t = way > 0 ? i / n : 1 - i / n
      const half = tall * wide * Math.sin(Math.PI * Math.min(1, t * 0.97 + 0.03)) ** 0.62 * (0.55 + 0.45 * t) * between(random, 0.86, 1.1)
      c.lineTo(x + way * half, y - tall * (1 - t * 0.95))
    }
  c.closePath()
  c.fill()
  leaves(c, random, x, y - tall * 0.45, tall * wide * 0.95, tall * 0.4, tall * 0.012)
}

/** The pines of Rome, like umbrellas. */
export function stonePine(b: Board, x: number, y: number, tall: number, air = 0) {
  const { c, random } = b
  c.fillStyle = far(air)
  const lean = between(random, -0.07, 0.07) * tall
  limb(c, x, y + 2, x + lean, y - tall * 0.66, 0.04, tall * 0.045, tall * 0.03)
  for (let i = 0; i < 6; i++) {
    const side = (i / 5) * 2 - 1
    limb(c, x + lean, y - tall * 0.64, x + lean + side * tall * 0.27, y - tall * between(random, 0.76, 0.86), -side * 0.1, tall * 0.018, tall * 0.006)
  }
  leaves(c, random, x + lean, y - tall * 0.83, tall * 0.4, tall * 0.1, tall * 0.02, 0.6)
  leaves(c, random, x + lean, y - tall * 0.9, tall * 0.29, tall * 0.09, tall * 0.02, 0.6)
}

/** The upside-down tree. */
export function baobab(b: Board, x: number, y: number, tall: number, air = 0) {
  const { c, random } = b
  c.fillStyle = far(air)
  const wide = tall * 0.085
  const top = y - tall * 0.72
  c.beginPath()
  c.moveTo(x - wide * 1.25, y + 3)
  c.bezierCurveTo(x - wide * 0.92, y - tall * 0.12, x - wide * 1.02, y - tall * 0.4, x - wide * 0.74, top)
  c.lineTo(x + wide * 0.74, top)
  c.bezierCurveTo(x + wide * 1.02, y - tall * 0.4, x + wide * 0.92, y - tall * 0.12, x + wide * 1.25, y + 3)
  c.closePath()
  c.fill()
  const arms = 9
  for (let i = 0; i < arms; i++) {
    const side = (i / (arms - 1)) * 2 - 1 + between(random, -0.08, 0.08)
    const tx = x + side * tall * between(random, 0.24, 0.31)
    const ty = top - tall * (0.2 - Math.abs(side) * 0.12) * between(random, 0.75, 1.1)
    limb(c, x + side * wide * 0.62, top + tall * 0.02, tx, ty, -side * 0.24, tall * 0.036, tall * 0.011)
    for (let k = 0; k < 4; k++) {
      const a = -Math.PI / 2 + side * 0.7 + between(random, -0.9, 0.9)
      const long = tall * between(random, 0.04, 0.085)
      const [ex, ey] = [tx + Math.cos(a) * long, ty + Math.sin(a) * long]
      limb(c, tx, ty, ex, ey, between(random, -0.2, 0.2), tall * 0.009, tall * 0.003)
      leaves(c, random, ex, ey, tall * 0.036, tall * 0.02, tall * 0.008)
    }
  }
}

/** A dead, twisting tree, good company for a desert. */
export function saguaro(b: Board, x: number, y: number, tall: number, air = 0) {
  const { c, random } = b
  c.strokeStyle = far(air)
  c.lineCap = c.lineJoin = 'round'
  c.lineWidth = tall * 0.11
  c.beginPath()
  c.moveTo(x, y + 2)
  c.lineTo(x, y - tall * 0.95)
  c.stroke()
  c.lineWidth = tall * 0.078
  for (const side of [-1, 1]) {
    const from = between(random, 0.34, 0.52)
    const up = between(random, 0.2, 0.34)
    c.beginPath()
    c.moveTo(x, y - tall * from)
    c.lineTo(x + side * tall * 0.13, y - tall * from)
    c.quadraticCurveTo(x + side * tall * 0.2, y - tall * from, x + side * tall * 0.2, y - tall * (from + 0.08))
    c.lineTo(x + side * tall * 0.2, y - tall * (from + up))
    c.stroke()
  }
}

/** A line of trees too far off to tell apart. */
export function woods(b: Board, { seed, foot = 0, tall, air, kind = 'round', from = 0, to = b.w, mist = 0.1 }: { seed: number; foot?: number; tall: number; air: number; kind?: 'round' | 'spruce' | 'palm'; from?: number; to?: number; mist?: number }) {
  const { c, u, y } = b
  const line = wander(seed)
  const random = seeded(seed * 97 + 5)
  const base = y - foot * u
  const fade = c.createLinearGradient(0, base - tall * u, 0, base + 1)
  fade.addColorStop(0, far(air))
  fade.addColorStop(1, far(air + mist))
  c.fillStyle = fade
  c.beginPath()
  if (kind === 'spruce') {
    for (let x = from - u; x < to + u; ) {
      const high = tall * u * (0.45 + 0.55 * random()) * (0.75 + 0.25 * line((x / u) * 0.5))
      const wide = high * 0.17
      c.moveTo(x - wide, base + 1)
      for (let i = 1; i <= 5; i++) {
        c.lineTo(x - wide * (1 - i / 5.4) - wide * 0.22, base - (high * (i - 0.55)) / 5)
        c.lineTo(x - wide * (1 - i / 5) * 0.62, base - (high * i) / 5)
      }
      for (let i = 5; i >= 1; i--) {
        c.lineTo(x + wide * (1 - i / 5) * 0.62, base - (high * i) / 5)
        c.lineTo(x + wide * (1 - i / 5.4) + wide * 0.22, base - (high * (i - 0.55)) / 5)
      }
      c.lineTo(x + wide, base + 1)
      x += wide * between(random, 0.7, 1.7)
    }
    c.rect(from, base - tall * u * 0.16, to - from, tall * u * 0.16 + 1)
  } else {
    for (let x = from - u * 0.4; x < to + u * 0.4; ) {
      const r = tall * u * between(random, 0.2, 0.42) * (0.8 + 0.35 * line((x / u) * 0.6))
      const up = tall * u * between(random, 0.25, 0.6)
      c.moveTo(x + r, base - up)
      c.ellipse(x, base - up, r, r * between(random, 0.7, 1), 0, 0, TURN)
      x += r * between(random, 0.35, 0.95)
    }
    c.rect(from, base - tall * u * 0.4, to - from, tall * u * 0.4 + 1)
  }
  c.fill()
  if (kind === 'palm') for (let x = from; x < to; x += u * between(random, 0.35, 1.6)) palm({ ...b, random }, x, base, tall * u * between(random, 1.2, 1.9), between(random, -0.16, 0.16), air)
}

/* ---------- Shapes ---------- */

type Point = readonly [number, number]

/** Draws in a space of its own: x to the right, y up, from the foot of the thing. */
export function stand(c: Ink, x: number, y: number, scale: number, draw: () => void, flip = false) {
  c.save()
  c.translate(x, y)
  c.scale(flip ? -scale : scale, -scale)
  draw()
  c.restore()
}

/** A shape that's the same on both sides, from the points down its right edge, foot first. */
export function twin(c: Ink, points: readonly Point[], x = 0, y = 0, k = 1) {
  c.beginPath()
  points.forEach(([px, py], i) => (i ? c.lineTo(x + px * k, y + py * k) : c.moveTo(x + px * k, y + py * k)))
  for (let i = points.length - 1; i >= 0; i--) c.lineTo(x - points[i][0] * k, y + points[i][1] * k)
  c.closePath()
  c.fill()
}

export function box(c: Ink, x: number, y: number, wide: number, tall: number) {
  c.fillRect(x - wide / 2, y, wide, tall)
}

/** `kind` runs from a half circle to an onion. */
export function dome(c: Ink, x: number, y: number, r: number, tall: number, kind: 'round' | 'full' | 'onion' = 'round') {
  c.beginPath()
  if (kind === 'round') {
    c.moveTo(x - r, y)
    c.bezierCurveTo(x - r, y + tall * 0.6, x - r * 0.5, y + tall * 0.94, x, y + tall)
    c.bezierCurveTo(x + r * 0.5, y + tall * 0.94, x + r, y + tall * 0.6, x + r, y)
  } else {
    const belly = kind === 'full' ? 1.12 : 1.36
    const neck = kind === 'full' ? 0.92 : 0.72
    c.moveTo(x - r * neck, y)
    c.bezierCurveTo(x - r * belly * 1.08, y + tall * 0.22, x - r * belly, y + tall * 0.52, x - r * 0.36, y + tall * 0.76)
    c.quadraticCurveTo(x - r * 0.07, y + tall * 0.87, x, y + tall)
    c.quadraticCurveTo(x + r * 0.07, y + tall * 0.87, x + r * 0.36, y + tall * 0.76)
    c.bezierCurveTo(x + r * belly, y + tall * 0.52, x + r * belly * 1.08, y + tall * 0.22, x + r * neck, y)
  }
  c.closePath()
  c.fill()
}

export function line(c: Ink, wide: number, ...points: Point[]) {
  c.lineWidth = wide
  c.beginPath()
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.stroke()
}

/** Lets the sky through a finished shape. */
export function cut(c: Ink, draw: () => void) {
  c.save()
  c.globalCompositeOperation = 'destination-out'
  c.fillStyle = c.strokeStyle = '#000'
  draw()
  c.restore()
}

/** An opening with a round or a pointed top. */
export function arch(c: Ink, x: number, y: number, wide: number, tall: number, pointed = false) {
  const half = wide / 2
  c.beginPath()
  c.moveTo(x - half, y)
  c.lineTo(x - half, y + tall - half)
  if (pointed) {
    c.quadraticCurveTo(x - half, y + tall - half * 0.4, x, y + tall)
    c.quadraticCurveTo(x + half, y + tall - half * 0.4, x + half, y + tall - half)
  } else c.arc(x, y + tall - half, half, Math.PI, 0, true)
  c.lineTo(x + half, y)
  c.closePath()
  c.fill()
}

/** Lit windows in a block, some of them earlier than others and some never. */
export function windows({ c, random }: Board, x: number, y: number, wide: number, tall: number, gap: number, air: number, share = 0.45) {
  const size = gap * 0.42
  for (let py = y + gap * 0.5; py < y + tall - gap * 0.5; py += gap)
    for (let px = x + gap * 0.4; px < x + wide - gap * 0.6; px += gap * 0.8)
      if (random() < share) {
        c.fillStyle = far(air, between(random, 0.12, 1))
        c.fillRect(px, py, size, size * 1.3)
      }
}

/** A row of houses with pitched roofs. Pixels, from the ground up. */
export function houses(b: Board, { from, to, y, tall, air = 0, lamps = 0.5, flat = 0.2 }: { from: number; to: number; y: number | ((x: number) => number); tall: number; air?: number; lamps?: number; flat?: number }) {
  const { c, u, random } = b
  for (let x = from; x < to; ) {
    const wide = tall * between(random, 0.7, 1.5)
    const high = tall * between(random, 0.55, 1)
    const foot = typeof y === 'number' ? y : y(x + wide / 2)
    c.fillStyle = far(air)
    c.fillRect(x, foot - high, wide + 0.8, high + 4)
    if (random() > flat) {
      const roof = tall * between(random, 0.25, 0.45)
      c.beginPath()
      c.moveTo(x - wide * 0.05, foot - high + 0.5)
      c.lineTo(x + wide * 0.5, foot - high - roof)
      c.lineTo(x + wide * 1.05, foot - high + 0.5)
      c.fill()
      if (random() < 0.5) c.fillRect(x + wide * 0.68, foot - high - roof * 0.9, tall * 0.09, roof * 0.7)
    }
    windows(b, x, foot - high, wide, high, Math.max(3.2, u * 0.13), air, lamps)
    x += wide * between(random, 0.94, 1.12)
  }
}

/** A city's towers, in pixels. `shape` says how tall they are across the row. */
export function towers(b: Board, { from, to, y, tall, air, lamps = 0.4, shape = () => 1 }: { from: number; to: number; y: number; tall: number; air: number; lamps?: number; shape?: (t: number) => number }) {
  const { c, u, random } = b
  for (let x = from; x < to; ) {
    const wide = u * between(random, 0.26, 0.62)
    const high = tall * between(random, 0.35, 1) * shape((x - from) / (to - from))
    const top = y - high
    c.fillStyle = far(air)
    c.fillRect(x, top, wide, high + 1)
    const hat = random()
    if (hat < 0.25) c.fillRect(x + wide * 0.2, top - high * 0.07, wide * 0.6, high * 0.08)
    else if (hat < 0.4) {
      c.beginPath()
      c.moveTo(x, top + 0.5)
      c.lineTo(x + wide * 0.5, top - high * 0.14)
      c.lineTo(x + wide, top + 0.5)
      c.fill()
    } else if (hat < 0.55) c.fillRect(x + wide * 0.46, top - high * 0.16, Math.max(0.8, wide * 0.06), high * 0.17)
    else if (hat < 0.68) {
      c.beginPath()
      c.moveTo(x, top + 0.5)
      c.lineTo(x + wide, top - wide * 0.4)
      c.lineTo(x + wide, top + 0.5)
      c.fill()
    }
    windows(b, x, top, wide, high, Math.max(3, u * 0.085), air, lamps)
    x += wide * between(random, 0.8, 1.35)
  }
}

/* ---------- Boats, animals, people ---------- */

const shapes = new Map<string, Path2D>()
/** A shape written as a path with y up, in a space 100 units high. */
export function figure(c: Ink, path: string, x: number, y: number, tall: number, flip = false) {
  let made = shapes.get(path)
  if (!made) {
    made = new Path2D(path)
    shapes.set(path, made)
  }
  stand(c, x, y, tall / 100, () => c.fill(made), flip)
}

export const GIRAFFE =
  'M20 0L23.500 0L24.500 -0L25.500 22L29 37Q37 40 45 38L46 20L45.500 0L49 0L50 20L52.500 40Q56 48 57 57L69.500 87.500Q72 88 78 87.500Q80.500 89 78.500 91.500L71.500 96L71 100L69.500 100L69.300 96.800L67 97.500L65 94Q60 83 50.500 66Q46 60 40 58Q28 56 20.500 52Q14.500 48 15 40L12 28L11 21L12.500 21L14 30L16.500 36Q17.500 28 18.500 20ZM29 36L31 20L30 0L33.500 0L35 20L36 38ZM52 38L56 20L55.500 0L59 0L59.500 21L57 44Z'
export const ELEPHANT =
  'M18 0L36 0L37 22Q38 33 47 34L72 32Q79 32 80 22L81 0L98 0L99 26Q100 38 106 46Q109 38 111 28Q113 13 118 5Q122 -1 126 3Q125 8 122 13Q118 27 119 41Q123 54 119 68Q115 82 101 87Q92 88 86 85Q69 98 45 96Q22 93 14 75Q9 60 12 42Q15 20 18 0ZM8 66Q4 50 7 34L9 34Q8 50 12 62Z'
export const CAMEL =
  'M22 0L26 0L27.500 20L32 40Q46 45 62 41L64 20L63.500 0L68 0L69.500 22L72 43Q81 45 87 53Q94 60 98 73Q99 81 104 82.500L112.500 81Q115 84 111 87L102 92Q95 93 92 85Q88 69 80 64Q72 63 68 67Q60 88 48 89Q38 88 32 69Q24 65 20 57Q17 47 19 38Q22 24 21 14ZM33 38L36 20L35 0L39 0L41 20L42 42ZM56 40L58 20L56.500 0L60.500 0L62.500 20L64 42Z'
export const WALKER = 'M-9 0L-4 0L-1 34L3 0L9 0L7 45Q9 60 8 78Q14 60 16 46L20 47Q17 68 11 82Q8 87 0 87Q-9 87 -11 82Q-17 66 -17 47L-13 46Q-12 62 -8 76Q-9 60 -9 45ZM-7 95A7 8 0 1 0 7 95A7 8 0 1 0 -7 95Z'

/** A small sailing boat. */
export function sail(b: Board, x: number, y: number, tall: number, air = 0.25, flip = false) {
  const { c } = b
  c.fillStyle = far(air)
  stand(c, x, y, tall / 100, () => {
    c.beginPath()
    c.moveTo(-34, 8)
    c.quadraticCurveTo(0, 5, 40, 11)
    c.quadraticCurveTo(30, -4, 20, -5)
    c.lineTo(-24, -5)
    c.quadraticCurveTo(-32, 0, -34, 8)
    c.moveTo(1, 12)
    c.lineTo(1, 100)
    c.quadraticCurveTo(-22, 50, -30, 15)
    c.closePath()
    c.moveTo(5, 13)
    c.lineTo(5, 88)
    c.quadraticCurveTo(24, 48, 34, 16)
    c.closePath()
    c.fill()
  }, flip)
}

/** A long wooden boat with raised ends, and somebody standing in it if asked. */
export function canoe(b: Board, x: number, y: number, long: number, air = 0, person = true, flip = false) {
  const { c } = b
  c.fillStyle = far(air)
  stand(c, x, y, long / 100, () => {
    c.beginPath()
    c.moveTo(-50, 11)
    c.quadraticCurveTo(-30, 1.500, 0, 2)
    c.quadraticCurveTo(32, 1.500, 52, 13)
    c.quadraticCurveTo(38, -4, 20, -5)
    c.lineTo(-20, -5)
    c.quadraticCurveTo(-40, -4, -50, 11)
    c.fill()
  }, flip)
  if (!person) return
  c.fillStyle = far(air)
  figure(c, WALKER, x + (flip ? -1 : 1) * -long * 0.26, y - long * 0.015, long * 0.3)
  c.strokeStyle = far(air)
  c.lineCap = 'round'
  const way = flip ? -1 : 1
  line(c, Math.max(0.8, long * 0.01), [x - way * long * 0.16, y - long * 0.32], [x - way * long * 0.36, y + long * 0.1])
}

/** Hills with something of the evening left between them: the usual background for a town. */
export function hills(b: Board, seed: number, tall = 1, sharp = 0.35) {
  ridge(b, { seed, tall: 1.5 * tall, air: 0.86, peaks: 3.2, sharp, gap: 0.5 })
  ridge(b, { seed: seed + 5, tall: 0.95 * tall, air: 0.68, peaks: 4.4, sharp, gap: 0.6 })
}

export { limb, leaves, pick }
