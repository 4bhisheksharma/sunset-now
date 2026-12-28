import { between, lerp } from '../kit/maths.ts'
import {
  acacia, box, broadleaf, CAMEL, canoe, cut, cypress, dome, ears, ELEPHANT, far, figure, GIRAFFE, grass, ground, houses, line, palm, plain, ridge, sail, spruce, stand, towers, twin, WALKER, wander, wet, windows, woods, type Board,
} from './paint.ts'

/** The kinds of country a town can lie in. The letters are the ones in the lists of towns. */

export type Painter = (board: Board) => void

const TURN = Math.PI * 2

/** Places along the picture: on a wide screen the words are on the left, so the weight goes on the right. */
const side = ({ w, h }: Board, wide: number, tall: number) => w * (w > h ? wide : tall)

/** Warm coasts: palms, sand and a boat pulled up on it. */
export const beach: Painter = (b) => {
  const { c, w, h, y, u, x } = b
  ridge(b, { seed: 3, tall: 0.95, air: 0.84, peaks: 3, sharp: 0.3, shape: (t) => Math.max(0, 1 - t * 2.6) })
  ridge(b, { seed: 8, tall: 0.75, air: 0.72, peaks: 4, sharp: 0.3, shape: (t) => Math.max(0, t * 3 - 2.1) })
  sail(b, x - u * 2.1, y + u * 0.12, u * 0.62, 0.5)
  sail(b, x + u * 1.5, y + u * 0.3, u * 1.1, 0.3, true)
  const edge = ground(b, 4, h - u * 2.3, 0.18, 0.02, -1.2)
  c.fillStyle = far(0)
  canoe(b, side(b, 0.42, 0.26), edge(side(b, 0.42, 0.26)) + u * 0.12, u * 2.1, 0, false)
  const right = side(b, 0.9, 0.93)
  palm(b, right, edge(right) + u * 0.3, u * 6.6, -0.26)
  palm(b, right + u * 0.8, edge(right) + u * 0.5, u * 5.1, 0.1)
  palm(b, right - u * 1.4, edge(right) + u * 0.4, u * 3.9, -0.12)
  if (w > h) palm(b, w * 0.045, edge(0) + u * 0.4, u * 4.6, 0.13)
  grass(b, edge, { from: right - u * 2.4, tall: 0.62, each: 2.4 })
  grass(b, edge, { to: u * 1.6, tall: 0.5, each: 3 })
}

/** Cool coasts: a cliff, a lighthouse and a few boats going home. */
export const shore: Painter = (b) => {
  const { c, w, h, y, u, x } = b
  ridge(b, { seed: 14, tall: 1.1, air: 0.86, peaks: 3, sharp: 0.45, shape: (t) => Math.max(0, 1 - t * 2.4) })
  ridge(b, { seed: 21, tall: 0.6, air: 0.74, peaks: 5, sharp: 0.4, shape: (t) => Math.max(0, 1 - t * 3.6) })
  sail(b, x - u * 1.8, y + u * 0.2, u * 0.75, 0.46, true)
  sail(b, x - u * 3.1, y + u * 0.12, u * 0.5, 0.56, true)
  // The headland drops into the sea in ledges, and a few rocks have broken off its end.
  const start = side(b, 0.72, 0.62)
  const water = y + u * 0.42
  const crag = wander(77)
  const top = (px: number) => {
    const t = (px - start) / u
    const step = t < 0.12 ? 0.35 * Math.max(0, t / 0.12) : t < 0.5 ? 0.42 + 0.1 * t : t < 0.62 ? lerp(0.47, 1.05, (t - 0.5) / 0.12) : 1.05 + 0.32 * Math.min(1, (t - 0.62) / 1.4)
    return water - u * (step + (0.05 * crag(t * 2.2) + 0.035 * crag(t * 9 + 30)) * Math.min(1, Math.max(0, t * 6)))
  }
  c.fillStyle = far(0.12)
  c.beginPath()
  c.moveTo(start, water)
  for (let px = start; px <= w + 4; px += 2) c.lineTo(px, top(px))
  c.lineTo(w + 4, water)
  c.fill()
  for (const [dx, wide, tall] of [[-0.42, 0.3, 0.24], [-0.95, 0.2, 0.12], [-1.5, 0.12, 0.06]]) {
    c.beginPath()
    for (let i = 0; i <= 14; i++) {
      const t = i / 14
      c.lineTo(start + (dx + (t - 0.5) * wide) * u, water + u * 0.02 - u * tall * Math.sin(Math.PI * t) ** 0.6 * (0.8 + 0.3 * crag(i * 1.3 + dx * 20)))
    }
    c.closePath()
    c.fill()
  }
  const light = start + u * 1.5
  const foot = top(light) + 2
  c.fillStyle = far(0.06)
  stand(c, light, foot, u / 100, () => {
    twin(c, [[24, 0], [20, 12], [15, 180], [22, 184], [22, 192], [13, 192], [13, 222], [18, 224], [0, 246]])
    box(c, 0, 240, 3, 20)
    c.fillStyle = far(0.06, 1)
    box(c, 0, 194, 19, 26)
    box(c, 0, 60, 6, 12)
    box(c, 0, 120, 6, 12)
  })
  houses(b, { from: light + u * 0.35, to: light + u * 1.7, y: (px) => top(px) + 2, tall: u * 0.42, air: 0.06, lamps: 0.8, flat: 0 })
  const near = ground(b, 9, h - u * 1.5, 0.4, 0, 1.4)
  grass(b, top, { from: start + u * 0.4, tall: 0.16, each: 1.6, air: 0.1 })
  grass(b, near, { tall: 0.75, each: 2.1 })
  ears(b, near, { to: side(b, 0.34, 0.5), tall: 1.3, each: 13 })
}

/** Sand, a well-worn path, and people who know the way. */
export const desert: Painter = (b) => {
  const { c, w, h, u, x } = b
  plain(b, 0.88, 0.1)
  ridge(b, { seed: 31, tall: 0.62, air: 0.88, peaks: 4, sharp: 0.9, rough: 0.3, gap: 0.4 })
  ridge(b, { seed: 12, foot: -0.5, tall: 1.15, air: 0.66, peaks: 2.4, sharp: 1, rough: 0.2, gap: 0.35, to: h })
  const crest = ridge(b, { seed: 47, foot: -1.7, tall: 1.75, air: 0.36, peaks: 1.7, sharp: 1, rough: 0.16, to: h, mist: 0.1 })
  c.fillStyle = far(0.2)
  const lead = x - u * (w > h ? 1.3 : 0.4)
  for (let i = 0; i < 4; i++) {
    const at = lead - i * u * 0.92
    figure(c, CAMEL, at, crest(at) + 1, u * 0.66)
    if (i % 2 === 0) figure(c, WALKER, at + u * 0.62, crest(at + u * 0.62) + 1, u * 0.4)
  }
  const edge = ridge(b, { seed: 66, foot: -3.3, tall: 1.5, air: 0.02, peaks: 1.2, sharp: 1, rough: 0.14, to: h, mist: 0 })
  const right = side(b, 0.87, 0.86)
  palm(b, right, edge(right) + 3, u * 4.6, 0.09)
  palm(b, right - u * 0.75, edge(right) + 3, u * 3.4, -0.12)
  palm(b, right + u * 0.85, edge(right) + 3, u * 3.7, 0.18)
  grass(b, edge, { from: right - u * 1.5, to: right + u * 1.7, tall: 0.55, each: 3 })
  if (h > w) grass(b, edge, { from: u * 0.6, to: u * 1.4, tall: 0.45, each: 3 })
}

/** Grassland with flat-topped trees, and the ones who live there. */
export const savanna: Painter = (b) => {
  const { c, w, h, y, u, x, random } = b
  ridge(b, { seed: 5, tall: 0.7, air: 0.87, peaks: 2.4, sharp: 0.2, gap: 0.6 })
  plain(b, 0.84, 0.06)
  for (let i = 0; i < 9; i++) acacia(b, w * ((i + random()) / 9), y + u * 0.08, u * between(random, 0.35, 0.62), 0.68)
  acacia(b, x - u * 2.6, y + u * 0.35, u * 1.35, 0.44)
  const right = side(b, 0.8, 0.78)
  acacia(b, right, y + u * 0.75, u * 3.9, 0.1)
  c.fillStyle = far(0.16)
  const herd = w > h ? x - u * 1.1 : x - u * 1.7
  figure(c, GIRAFFE, herd, y + u * 0.72, u * 1.45)
  figure(c, GIRAFFE, herd - u * 0.95, y + u * 0.78, u * 1.2, true)
  figure(c, GIRAFFE, herd + u * 0.72, y + u * 0.7, u * 0.82)
  if (w > h) for (const [dx, tall] of [[-4.6, 0.95], [-5.75, 0.82], [-3.75, 0.5]]) figure(c, ELEPHANT, x + dx * u, y + u * 0.82, u * tall)
  const edge = ground(b, 7, h - u * 1.35, 0.25)
  grass(b, edge, { tall: 1.05, each: 1.7 })
  ears(b, edge, { tall: 1.35, each: 26 })
}

/** Ridge behind ridge, a village in the valley, and firs on the near slope. */
export const mountains: Painter = (b) => {
  const { c, w, h, u, random } = b
  ridge(b, { seed: 71, foot: 0.4, tall: 5.2, air: 0.86, peaks: 3.1, sharp: 0.86, rough: 0.49, gap: 0.76 })
  ridge(b, { seed: 28, tall: 3.3, air: 0.68, peaks: 3.8, sharp: 0.7, gap: 0.72, mist: 0.24 })
  plain(b, 0.8, 0.1)
  const slope = ridge(b, { seed: 90, foot: -0.6, tall: 2, air: 0.44, peaks: 2.6, sharp: 0.42, gap: 0.7, to: h, mist: 0.22 })
  // From here a village is mostly its lamps.
  const village = side(b, 0.44, 0.24)
  for (let i = 0; i < 26; i++) {
    const [px, wide] = [village + u * between(random, -1.7, 1.7) * random() ** 0.6, u * between(random, 0.1, 0.16)]
    const py = slope(px) + u * between(random, 0.16, 0.85)
    c.fillStyle = far(0.3)
    c.beginPath()
    c.moveTo(px - wide * 0.62, py - wide * 0.55)
    c.lineTo(px, py - wide * 1.05)
    c.lineTo(px + wide * 0.62, py - wide * 0.55)
    c.lineTo(px + wide * 0.5, py - wide * 0.55)
    c.lineTo(px + wide * 0.5, py)
    c.lineTo(px - wide * 0.5, py)
    c.lineTo(px - wide * 0.5, py - wide * 0.55)
    c.fill()
    c.fillStyle = far(0.3, between(random, 0.4, 1))
    c.fillRect(px - wide * 0.16, py - wide * 0.44, wide * 0.3, wide * 0.28)
  }
  for (let px = 0; px < w; px += u * between(random, 0.1, 0.26)) if (Math.abs(px - village) > u * 2) spruce(b, px, slope(px) + 3, u * between(random, 0.24, 0.5), 0.34)
  const edge = ground(b, 15, h - u * 1.9, 0.5, 0, -2.2)
  const right = side(b, 0.7, 0.72)
  for (let px = right; px < w + u; px += u * between(random, 0.35, 0.8)) spruce(b, px, edge(px) + u * 0.4, u * between(random, 2.1, 4.4) * lerp(0.7, 1.15, (px - right) / (w - right)))
  for (let px = -u * 0.2; px < u * (w > h ? 2.6 : 0.9); px += u * between(random, 0.5, 0.95)) spruce(b, px, edge(px) + u * 0.3, u * between(random, 1.3, 2.4))
  grass(b, edge, { tall: 0.35, each: 2.4 })
}

/** Farmland: hedges, poplars, and one lit window. */
export const fields: Painter = (b) => {
  const { c, w, h, y, u, x, random } = b
  ridge(b, { seed: 17, tall: 0.85, air: 0.86, peaks: 3, sharp: 0.12, rough: 0.36, gap: 0.5 })
  // Wind turbines on the far hills.
  c.strokeStyle = c.fillStyle = far(0.78)
  c.lineCap = 'round'
  for (let i = 0; i < 5; i++) {
    const px = x + u * (w > h ? -5.6 + i * 1.25 : -2.9 + i * 0.75)
    const tall = u * between(random, 0.75, 0.95)
    line(c, Math.max(0.9, u * 0.022), [px, y], [px, y - tall])
    const turn = random() * 2
    for (let k = 0; k < 3; k++) line(c, Math.max(0.8, u * 0.016), [px, y - tall], [px + Math.cos(turn + (k * TURN) / 3) * tall * 0.46, y - tall + Math.sin(turn + (k * TURN) / 3) * tall * 0.46])
  }
  plain(b, 0.8, 0.06)
  woods(b, { seed: 23, foot: -0.1, tall: 0.3, air: 0.66 })
  const mid = ridge(b, { seed: 52, foot: -1.1, tall: 1.05, air: 0.4, peaks: 1.8, sharp: 0.1, rough: 0.34, gap: 0.35, to: h, mist: 0.12 })
  const row = side(b, 0.72, 0.66)
  for (let i = 0; i < 8; i++) cypress(b, row + i * u * 0.46, mid(row + i * u * 0.46) + 3, u * between(random, 1.5, 2) * (1 - i * 0.035), 0.3, 0.11)
  const farm = side(b, 0.36, 0.2)
  houses(b, { from: farm, to: farm + u * 0.9, y: (px) => mid(px) + 3, tall: u * 0.5, air: 0.32, lamps: 0.85, flat: 0 })
  broadleaf(b, farm + u * 1.6, mid(farm + u * 1.6) + 3, u * 1.35, 0.32, 0.5)
  broadleaf(b, farm - u * 0.5, mid(farm - u * 0.5) + 3, u * 1, 0.34, 0.5)
  const edge = ground(b, 25, h - u * 1.5, 0.22, 0, -0.8)
  const right = side(b, 0.93, 0.95)
  broadleaf(b, right, edge(right) + u * 0.3, u * 5.4, 0, 0.44)
  grass(b, edge, { tall: 0.7, each: 2 })
  ears(b, edge, { tall: 1.25, each: 8 })
}

/** Lakes and spruce, a cabin and its jetty. */
export const north: Painter = (b) => {
  const { c, w, h, u, x, random } = b
  ridge(b, { seed: 41, tall: 1.2, air: 0.88, peaks: 2.4, sharp: 0.2, gap: 0.6 })
  woods(b, { seed: 11, tall: 0.55, air: 0.72, kind: 'spruce' })
  woods(b, { seed: 29, foot: -0.08, tall: 0.95, air: 0.5, kind: 'spruce', to: x - u * 1.6 })
  woods(b, { seed: 37, foot: -0.1, tall: 1.15, air: 0.46, kind: 'spruce', from: x + u * 2 })
  const edge = ground(b, 33, h - u * 1.35, 0.4, 0, -1)
  const cabin = side(b, 0.76, 0.7)
  const foot = h - u * 2.55
  c.fillStyle = far(0.04)
  // The bank the cabin stands on.
  c.beginPath()
  c.moveTo(cabin - u * 1.3, h)
  c.quadraticCurveTo(cabin - u * 0.9, foot - u * 0.05, cabin - u * 0.2, foot)
  c.lineTo(w + 5, foot - u * 0.35)
  c.lineTo(w + 5, h)
  c.fill()
  stand(c, cabin + u * 0.7, foot, u / 100, () => {
    box(c, 0, -14, 150, 82)
    c.beginPath()
    c.moveTo(-96, 58)
    c.lineTo(0, 118)
    c.lineTo(96, 58)
    c.closePath()
    c.fill()
    box(c, 44, 80, 14, 52)
    c.fillStyle = far(0.04, 1)
    c.fillRect(-46, 18, 28, 26)
    c.fillRect(24, 18, 28, 26)
  })
  // Planks out over the water.
  c.strokeStyle = far(0.05)
  c.lineCap = 'butt'
  const level = foot + u * 0.42
  line(c, u * 0.07, [cabin + u * 0.2, level], [cabin - u * 2.5, level])
  for (let i = 0; i < 5; i++) line(c, u * 0.055, [cabin - u * (0.4 + i * 0.5), level], [cabin - u * (0.4 + i * 0.5), level + u * 0.55])
  canoe(b, cabin - u * 3.3, level + u * 0.42, u * 1.5, 0.05, false)
  for (let px = cabin + u * 1.8; px < w + u; px += u * between(random, 0.4, 0.8)) spruce(b, px, foot + u * 0.2, u * between(random, 2.6, 4.6))
  if (w > h) for (let px = -u * 0.3; px < u * 2.2; px += u * between(random, 0.5, 0.9)) spruce(b, px, edge(px) + u * 0.3, u * between(random, 1.5, 3))
  grass(b, edge, { tall: 0.8, each: 2.2 })
}

/** Rice in standing water, which is a second sky. */
export const paddies: Painter = (b) => {
  const { c, w, h, y, u, x, random } = b
  ridge(b, { seed: 6, tall: 1.5, air: 0.88, peaks: 2.8, sharp: 0.4, gap: 0.7 })
  ridge(b, { seed: 19, tall: 0.8, air: 0.76, peaks: 4, sharp: 0.3, gap: 0.6 })
  plain(b, 0.78, 0.02)
  woods(b, { seed: 43, foot: -0.05, tall: 0.34, air: 0.62, kind: 'palm' })
  // Flooded fields between banks of earth, wider the closer they are.
  const deep = h - y - u * 1.2
  let top = 0.05
  for (let row = 0; row < 9 && top < 1; row++) {
    const next = Math.min(1, top + 0.03 + top * 0.44)
    const [from, to] = [y + deep * top + u * 0.1, y + deep * next + u * 0.03]
    const cell = w * (0.13 + top * 0.55)
    for (let px = -cell * random(); px < w; px += cell * between(random, 0.8, 1.2)) {
      const end = Math.min(w + 10, px + cell * between(random, 0.82, 0.97))
      const bow = (to - from) * 0.16
      wet(c, () => {
        c.moveTo(px + (to - from) * 0.4, from + bow)
        c.quadraticCurveTo((px + end) / 2, from - bow, end - (to - from) * 0.2, from + bow * between(random, 0.4, 1.2))
        c.lineTo(end, to - bow)
        c.quadraticCurveTo((px + end) / 2, to + bow, px, to - bow * between(random, 0.4, 1.2))
        c.closePath()
      }, lerp(0.7, 0.05, top))
    }
    top = next + 0.02 + top * 0.03
  }
  const hut = side(b, 0.42, 0.24)
  const foot = y + u * 0.75
  c.fillStyle = far(0.22)
  stand(c, hut, foot, u / 100, () => {
    box(c, 0, 0, 74, 46)
    c.beginPath()
    c.moveTo(-60, 40)
    c.quadraticCurveTo(-22, 62, 0, 96)
    c.quadraticCurveTo(22, 62, 60, 40)
    c.closePath()
    c.fill()
    c.fillStyle = far(0.22, 0.95)
    box(c, 4, 12, 16, 22)
  })
  palm(b, hut + u * 0.95, foot + 2, u * 2.1, 0.1, 0.22)
  palm(b, hut - u * 0.7, foot + 2, u * 1.6, -0.12, 0.24)
  c.fillStyle = far(0.14)
  figure(c, WALKER, x + u * 1.5, y + u * 1.15, u * 0.62)
  // A hat for the sun and the rain.
  c.beginPath()
  c.moveTo(x + u * 1.5 - u * 0.17, y + u * 0.6)
  c.lineTo(x + u * 1.5, y + u * 0.48)
  c.lineTo(x + u * 1.5 + u * 0.17, y + u * 0.6)
  c.fill()
  const edge = ground(b, 13, h - u * 1.1, 0.2)
  const right = side(b, 0.9, 0.94)
  palm(b, right, edge(right) + u * 0.4, u * 5.8, -0.16)
  palm(b, right + u * 1.1, edge(right) + u * 0.5, u * 4.5, 0.12)
  grass(b, edge, { tall: 0.7, each: 2 })
  ears(b, edge, { tall: 1.15, each: 9 })
}

/** A wide brown river, and forest to the edge of it. */
export const river: Painter = (b) => {
  const { w, h, y, u, x } = b
  ridge(b, { seed: 27, tall: 0.9, air: 0.88, peaks: 3, sharp: 0.2, gap: 0.6 })
  woods(b, { seed: 51, tall: 0.55, air: 0.74, kind: 'round' })
  woods(b, { seed: 57, foot: -0.08, tall: 1, air: 0.55, kind: 'palm', to: x - u * 1.4 })
  woods(b, { seed: 63, foot: -0.12, tall: 1.25, air: 0.48, kind: 'palm', from: x + u * 1.9 })
  canoe(b, x - u * (w > h ? 1.6 : 0.9), y + u * 1.15, u * 2.1, 0.14)
  const edge = ground(b, 45, h - u * 1.25, 0.35, 0, -1)
  const right = side(b, 0.9, 0.95)
  broadleaf(b, right + u * 0.6, edge(right) + u * 0.5, u * 6.2, 0, 0.44)
  palm(b, right - u * 1.5, edge(right) + u * 0.4, u * 4.7, -0.17)
  if (w > h) palm(b, u * 0.7, edge(0) + u * 0.4, u * 3.9, 0.15)
  grass(b, edge, { tall: 1, each: 2.1 })
}

/** A big city from across its river. */
export const city: Painter = (b) => {
  const { c, w, y, u, x } = b
  const dip = (t: number) => 0.55 + 0.45 * Math.min(1, Math.abs(t - x / w) * 4)
  towers(b, { from: -u, to: w + u, y, tall: u * 2.5, air: 0.82, lamps: 0.18, shape: dip })
  towers(b, { from: -u, to: w + u, y, tall: u * 2.9, air: 0.6, lamps: 0.34, shape: (t) => dip(t) * (0.6 + 0.4 * Math.sin(t * 17 + 1)) })
  towers(b, { from: -u, to: w + u, y: y + 1, tall: u * 2.1, air: 0.34, lamps: 0.5, shape: (t) => dip(t) * (0.45 + 0.55 * Math.abs(Math.sin(t * 9 + 2))) })
  c.fillStyle = far(0.3)
  c.fillRect(0, y - u * 0.06, w, u * 0.12)
  embankment(b)
}

/** A walk along the water, with lamps, a bench and somebody who has stopped to look. */
export function embankment(b: Board, people = true) {
  const { c, w, h, u, x } = b
  const top = h - u * 1.15
  c.fillStyle = far(0)
  c.fillRect(0, top, w, h - top)
  c.strokeStyle = far(0)
  c.lineCap = 'butt'
  line(c, u * 0.05, [0, top - u * 0.55], [w, top - u * 0.55])
  line(c, u * 0.025, [0, top - u * 0.28], [w, top - u * 0.28])
  for (let px = u * 0.2; px < w; px += u * 0.62) line(c, u * 0.04, [px, top], [px, top - u * 0.6])
  for (let px = x - u * 7.4; px < w; px += u * 4.6) {
    line(c, u * 0.05, [px, top], [px, top - u * 1.9])
    c.fillStyle = far(0, 1)
    c.beginPath()
    c.arc(px, top - u * 2, u * 0.1, 0, TURN)
    c.fill()
    c.fillStyle = far(0)
    c.fillRect(px - u * 0.09, top - u * 2.13, u * 0.18, u * 0.04)
  }
  if (!people) return
  figure(c, WALKER, x + u * 1.5, top + 1, u * 0.95)
  figure(c, WALKER, x + u * 1.95, top + 1, u * 0.88, true)
}

export { box, cut, dome, towers, windows }
