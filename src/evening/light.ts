import { clamp, lerp } from '../kit/maths.ts'

/** The colours of an evening, by how high the sun is. */

type Rgb = [number, number, number]

export interface Light {
  /** The sky at five heights, from the horizon up. */
  sky: Rgb[]
  /** Around the sun, and the sun itself. */
  glow: Rgb
  disc: Rgb
  /** Clouds where the light reaches them and where it doesn't. */
  lit: Rgb
  shade: Rgb
  /** The nearest land. */
  near: Rgb
  /** 0 by day, 1 at night. */
  dark: number
  stars: number
}

const read = (hex: string): Rgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255) as Rgb

/** Sun's height in degrees, then the sky from the horizon up, glow, disc, cloud in light, cloud in shade, land. */
const steps = (
  [
    [9, '#ffe6b0 #f0dcb4 #b9ccca #7fa9c2 #4a7ea8', '#fff0c4 #fffef4 #fff4e0 #a9b6c6 #34373b'],
    [4.5, '#ffd382 #f8c987 #ccb9a6 #8299b0 #42699a', '#ffd98c #fffce8 #ffe2b2 #9890a4 #2b2932'],
    [1.2, '#ffb350 #f7995a #c98688 #7c779b #3a558a', '#ffb552 #fff0b0 #ffb878 #7f6484 #201c2b'],
    [-0.9, '#ff9d42 #f0774e #b46a83 #655f92 #304a80', '#ff8c3c #ffd873 #ff9560 #67507a #191624'],
    [-3.5, '#fb8640 #d85c50 #8c4f7c #46467f #22366a', '#ee6636 #ffb45a #e2665c #433a68 #121020'],
    [-6.5, '#de6f46 #994a5e #523f70 #293060 #15234c', '#9c4436 #000000 #8a4660 #27284f #0c0b1a'],
    [-10, '#8a5058 #4a3a60 #262d58 #162148 #0d1738', '#3c2028 #000000 #342c52 #151a3b #080916'],
    [-15, '#283152 #1a254a #111b3c #0b132e #070c20', '#0a0c18 #000000 #131a37 #0a0f27 #05060d'],
  ] as const
).map(([height, sky, rest]) => {
  const [glow, disc, lit, shade, near] = rest.split(' ').map(read)
  return { height, sky: sky.split(' ').map(read), glow, disc, lit, shade, near }
})

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]

/**
 * `mood` is a small colour of its own for each evening: how rose or how gold it is, from -1 to 1.
 * Dust in dry air turns an evening gold, and damp air turns it rose.
 */
export function lightAt(height: number, mood: number): Light {
  let i = 1
  while (i < steps.length - 1 && steps[i].height > height) i++
  const [high, low] = [steps[i - 1], steps[i]]
  const t = clamp((high.height - height) / (high.height - low.height))
  const tint = ([r, g, b]: Rgb, by = 1): Rgb => [clamp(r * (1 + 0.02 * Math.abs(mood) * by)), clamp(g * (1 + mood * 0.055 * by)), clamp(b * (1 - mood * 0.11 * by))]
  return {
    sky: high.sky.map((from, k) => tint(mix(from, low.sky[k], t), k < 3 ? 1.4 : 0.5)),
    glow: tint(mix(high.glow, low.glow, t), 0.6),
    disc: mix(high.disc, low.disc, t),
    lit: tint(mix(high.lit, low.lit, t), 1.5),
    shade: mix(high.shade, low.shade, t),
    near: mix(high.near, low.near, t),
    dark: clamp((0.6 - height) / 7.5),
    stars: clamp((-5 - height) / 6),
  }
}
