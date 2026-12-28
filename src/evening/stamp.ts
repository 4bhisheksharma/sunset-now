import { clamp } from '../kit/maths.ts'
import type { City } from '../places.ts'
import { lightAt } from './light.ts'
import { paintLand, SIZE } from './stage.ts'

/** A small picture of a famous evening: in its own colours once it has been watched, by night until then. */
export function drawStamp(canvas: HTMLCanvasElement, place: City, lit: boolean) {
  const [w, h] = [canvas.clientWidth, canvas.clientHeight]
  if (!w || !h) return
  const ratio = Math.min(2, devicePixelRatio || 1)
  const framing = { degree: w / 16.5, horizon: h * 0.68, across: w * 0.56 }
  const land = paintLand(place, w, h, ratio, framing)
  const { width, height } = land
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')!
  const light = lightAt(lit ? 0.35 : -11, 0)
  const colour = (rgb: readonly number[]) => `rgb(${rgb.map((v) => Math.round(v * 255)).join(' ')})`
  const [horizon, degree, across] = [framing.horizon * ratio, framing.degree * ratio, framing.across * ratio]
  const fade = c.createLinearGradient(0, horizon, 0, horizon - 14 * degree)
  ;[0, 0.12, 0.36, 0.68, 1].forEach((at, i) => fade.addColorStop(at, colour(light.sky[i])))
  c.fillStyle = fade
  c.fillRect(0, 0, width, horizon)
  if (lit) {
    const y = horizon - 0.75 * degree
    const glow = c.createRadialGradient(across, y, 0, across, y, degree * 5)
    glow.addColorStop(0, 'rgb(255 214 130 / 0.75)')
    glow.addColorStop(1, 'rgb(255 170 90 / 0)')
    c.fillStyle = glow
    c.fillRect(0, 0, width, horizon)
    c.fillStyle = colour(light.disc)
    c.beginPath()
    c.arc(across, y, SIZE * 1.5 * degree, 0, Math.PI * 2)
    c.fill()
  }
  // Water: the sky the other way up.
  c.save()
  c.beginPath()
  c.rect(0, horizon, width, height - horizon)
  c.clip()
  c.translate(0, horizon * 2)
  c.scale(1, -1)
  c.globalAlpha = 0.88
  c.drawImage(canvas, 0, 0)
  c.restore()

  // Then the land, from facts to colours.
  const picture = land.getContext('2d')!.getImageData(0, 0, width, height)
  const { data } = picture
  const sky = c.getImageData(2, 0, 1, Math.max(1, Math.floor(horizon))).data
  const [r, g, b] = light.near.map((v) => v * 255)
  const airAt = (y: number) => clamp(Math.min(y, horizon - degree * 0.4), 0, horizon - 1) | 0
  for (let y = 0; y < height; y++) {
    const at = airAt(y) * 4
    for (let i = y * width * 4, end = i + width * 4; i < end; i += 4) {
      if (!data[i + 3]) continue
      const lamp = data[i + 1] / 255
      const far = (data[i] / 255) ** 0.85 * 0.9
      const wet = data[i + 2] > 170
      const on = lamp > (lit ? 0.96 : 0.12)
      data[i] = on ? 255 : wet ? sky[at] : r + (sky[at] - r) * far
      data[i + 1] = on ? 200 : wet ? sky[at + 1] : g + (sky[at + 1] - g) * far
      data[i + 2] = on ? 112 : wet ? sky[at + 2] : b + (sky[at + 2] - b) * far
    }
  }
  land.getContext('2d')!.putImageData(picture, 0, 0)
  c.drawImage(land, 0, 0)
}
