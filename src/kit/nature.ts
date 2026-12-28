import { between } from './maths.ts'
import { loopNoise, place, type Desk } from './sound.ts'

/** The world outside, worked out in the browser: a brook, wind, waves, crickets and birds. */

interface Bed {
  gain?: number
  pan?: number
  room?: number
  out?: AudioNode
}

const loops = new Map<string, AudioBuffer>()

/** A stereo loop, drawn once and kept. */
function drawn(ctx: BaseAudioContext, name: string, seconds: number, draw: (data: Float32Array, rate: number, side: number) => void) {
  let buffer = loops.get(name)
  if (!buffer) {
    buffer = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate)
    for (const side of [0, 1]) draw(buffer.getChannelData(side), ctx.sampleRate, side)
    loops.set(name, buffer)
  }
  return buffer
}

/** Adds one ringing bubble. It wraps round the end of the loop, so there is no seam. */
function bubble(data: Float32Array, rate: number, start: number, freq: number, fade: number, loud: number) {
  const keep = Math.exp(-1 / (fade * rate))
  const turn = 2 * keep * Math.cos((2 * Math.PI * freq) / rate)
  const open = rate * 0.004
  const length = Math.floor(fade * rate * 5)
  let last = 0
  let now = Math.sin((2 * Math.PI * freq) / rate) * loud
  for (let i = 0; i < length; i++) {
    data[(start + i) % data.length] += now * Math.min(1, i / open)
    const next = turn * now - keep * keep * last
    last = now
    now = next
  }
}

function playLoop(desk: Desk, buffer: AudioBuffer, { gain = 0.1, ...rest }: Bed, dark: number) {
  const { ctx } = desk
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  const soft = ctx.createBiquadFilter()
  soft.type = 'lowpass'
  soft.frequency.value = dark
  const level = ctx.createGain()
  level.gain.setValueAtTime(0, ctx.currentTime)
  level.gain.linearRampToValueAtTime(gain, ctx.currentTime + 3)
  source.connect(soft).connect(level)
  place(desk, level, { out: desk.bed, ...rest })
  source.start(0, Math.random() * buffer.duration)
  return {
    gain: level.gain,
    stop() {
      source.stop()
      level.disconnect()
    },
  }
}

/** A brook is thousands of small bubbles: the smaller the bubble, the higher and shorter its note. */
export const brook = (desk: Desk, bed: Bed = {}) =>
  playLoop(
    desk,
    drawn(desk.ctx, 'brook', 7, (data, rate) => {
      for (let i = 0; i < 620; i++) {
        const freq = 300 * 2 ** (Math.random() ** 1.5 * 2.7)
        bubble(data, rate, Math.floor(Math.random() * data.length), freq, 0.012 + 16 / freq, (0.03 + 0.2 * Math.random() ** 4) * (420 / freq) ** 0.4)
      }
      let low = 0
      let slow = 0
      for (let i = 0; i < data.length; i++) {
        low += (Math.random() * 2 - 1 - low) * 0.09
        slow += (low - slow) * 0.02
        data[i] += (low - slow) * 0.16
      }
    }),
    bed,
    2600,
  )

/** Crickets, near and far, each keeping its own time. */
export const crickets = (desk: Desk, bed: Bed = {}) =>
  playLoop(
    desk,
    drawn(desk.ctx, 'crickets', 6, (data, rate, side) => {
      const singers = [
        { freq: 4150, chirps: 9, pulses: 3, loud: 1, side: 0.2 },
        { freq: 4420, chirps: 7, pulses: 4, loud: 0.7, side: 0.85 },
        { freq: 3880, chirps: 11, pulses: 3, loud: 0.45, side: 0.6 },
        { freq: 4680, chirps: 8, pulses: 3, loud: 0.35, side: 0.35 },
      ]
      singers.forEach(({ freq, chirps, pulses, loud, side: at }, who) => {
        const share = loud * (side ? at : 1 - at)
        for (let chirp = 0; chirp < chirps; chirp++) {
          for (let pulse = 0; pulse < pulses; pulse++) {
            const start = Math.floor(((chirp + who * 0.23) / chirps) * data.length + pulse * 0.034 * rate)
            const length = Math.floor(0.028 * rate)
            for (let i = 0; i < length; i++) data[(start + i) % data.length] += share * (0.6 + pulse * 0.2) * Math.sin((Math.PI * i) / length) ** 2 * Math.sin((2 * Math.PI * freq * i) / rate)
          }
        }
      })
    }),
    bed,
    5200,
  )

/** Wind in the grass: it never holds still, and never arrives suddenly. */
export function breeze(desk: Desk, { gain = 0.06, out = desk.bed, ...rest }: Bed = {}, freq = 420) {
  const { ctx } = desk
  const source = loopNoise(desk, 'pink')
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 0.6
  band.frequency.value = freq
  const gust = ctx.createGain()
  gust.gain.value = 0.6
  const level = ctx.createGain()
  level.gain.setValueAtTime(0, ctx.currentTime)
  level.gain.linearRampToValueAtTime(gain, ctx.currentTime + 3)
  const slow = [0.047, 0.081, 0.13].map((speed, i) => {
    const osc = ctx.createOscillator()
    osc.frequency.value = speed
    const loud = ctx.createGain()
    loud.gain.value = [0.2, 0.13, 0.07][i]
    const pitch = ctx.createGain()
    pitch.gain.value = freq * [0.2, 0.12, 0.05][i]
    osc.connect(loud).connect(gust.gain)
    osc.connect(pitch).connect(band.frequency)
    osc.start()
    return osc
  })
  source.connect(band).connect(gust).connect(level)
  place(desk, level, { ...rest, out })
  return {
    gain: level.gain,
    freq: band.frequency,
    stop() {
      source.stop()
      for (const osc of slow) osc.stop()
      level.disconnect()
    },
  }
}

/** Waves on a beach. Each one swells, breaks, and draws back over the sand. */
export function sea(desk: Desk, { gain = 0.2, out = desk.bed, ...rest }: Bed = {}) {
  const { ctx } = desk
  const level = ctx.createGain()
  level.gain.setValueAtTime(0, ctx.currentTime)
  level.gain.linearRampToValueAtTime(gain, ctx.currentTime + 4)
  place(desk, level, { ...rest, out })
  const shores = [-0.45, 0.45].map((pan) => {
    const source = loopNoise(desk, 'pink')
    const soft = ctx.createBiquadFilter()
    soft.type = 'lowpass'
    soft.Q.value = 0.2
    soft.frequency.value = 340
    const much = ctx.createGain()
    much.gain.value = 0.16
    const side = ctx.createStereoPanner()
    side.pan.value = pan
    source.connect(soft).connect(much).connect(side).connect(level)
    return { source, soft, much }
  })
  let timer = 0
  let which = 0
  const wave = () => {
    const { soft, much } = shores[which++ % 2]
    const now = ctx.currentTime
    const size = between(Math.random, 0.6, 1)
    const rise = between(Math.random, 2.2, 3.4)
    for (const [param, low, high] of [[much.gain, 0.16, 0.8 * size], [soft.frequency, 340, 1250 * size + 200]] as const) {
      param.cancelScheduledValues(now)
      param.setTargetAtTime(high, now, rise / 2.4)
      param.setTargetAtTime(low, now + rise, 2.3)
    }
    timer = window.setTimeout(wave, between(Math.random, 4200, 6400))
  }
  wave()
  return {
    gain: level.gain,
    stop() {
      clearTimeout(timer)
      for (const { source } of shores) source.stop()
      level.disconnect()
    },
  }
}

/** One whistled note. `bend` lists its pitches in hertz, evenly spread over its length. */
function whistle(desk: Desk, bend: readonly number[], when: number, length: number, gain: number, rest: Bed) {
  const { ctx } = desk
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(bend[0], when)
  bend.slice(1).forEach((freq, i) => osc.frequency.linearRampToValueAtTime(freq, when + (length * (i + 1)) / (bend.length - 1)))
  const env = ctx.createGain()
  env.gain.value = 0
  env.gain.setValueCurveAtTime(
    Float32Array.from({ length: 33 }, (_, i) => gain * Math.sin((Math.PI * i) / 32) ** 1.4),
    when,
    length,
  )
  osc.connect(env)
  place(desk, env, { out: desk.bed, ...rest })
  osc.start(when)
  osc.stop(when + length + 0.02)
}

export type Bird = 'cuckoo' | 'dove' | 'thrush' | 'warbler'

/** A bird some way off, so most of what you hear is the valley answering. */
export function bird(desk: Desk, kind: Bird, { when = desk.ctx.currentTime + 0.05, gain = 0.02, pan = between(Math.random, -0.8, 0.8), room = 1.4, out = desk.bed }: Bed & { when?: number } = {}) {
  const rest = { pan, room, out }
  let at = when
  if (kind === 'cuckoo') {
    // The Indian cuckoo. In Nepal its four notes are heard as "kafal pakyo": the berries are ripe.
    const pitch = between(Math.random, 0.96, 1.04)
    for (const [freq, length] of [[905, 0.24], [805, 0.24], [835, 0.24], [640, 0.38]]) {
      whistle(desk, [freq * pitch * 0.97, freq * pitch, freq * pitch * 0.95], at, length, gain, rest)
      at += length + 0.09
    }
  } else if (kind === 'dove') {
    for (const [freq, length, gap] of [[436, 0.28, 0.1], [470, 0.52, 0.16], [448, 0.62, 0]]) {
      whistle(desk, [freq * 0.94, freq, freq * 0.93], at, length, gain * 1.3, rest)
      at += length + gap
    }
  } else if (kind === 'thrush') {
    const base = between(Math.random, 1500, 1900)
    const notes = 3 + Math.floor(Math.random() * 4)
    for (let i = 0; i < notes; i++) {
      const freq = base * [1, 1.125, 1.25, 1.5, 1.667][Math.floor(Math.random() * 5)]
      const length = between(Math.random, 0.12, 0.34)
      whistle(desk, [freq * between(Math.random, 0.9, 1), freq, freq * between(Math.random, 0.86, 1.1)], at, length, gain * 0.7, rest)
      at += length + between(Math.random, 0.03, 0.16)
    }
  } else {
    const freq = between(Math.random, 2700, 3400)
    const notes = 6 + Math.floor(Math.random() * 6)
    for (let i = 0; i < notes; i++) {
      whistle(desk, [freq * 1.16, freq, freq * 0.93], at, 0.085, gain * 0.42 * Math.sin((Math.PI * (i + 0.7)) / (notes + 0.4)), rest)
      at += 0.108
    }
  }
}
