import { land, POINTS } from './land.ts'
import type { City } from './places.ts'
import { DUSK, type Vector } from './sun.ts'

/** Everything needed to draw one frame. East, north and toward the viewer are directions in the Earth's own space. */
export interface View {
  east: Vector
  north: Vector
  front: Vector
  sun: Vector
  /** Centre and radius in canvas pixels. */
  x: number
  y: number
  radius: number
}

/** The colours light turns on its way from noon to midnight. `h` is the sine of the sun's height. */
const ramps = `
vec3 stop(vec3 low, vec3 high, float a, float b, float h) { return mix(low, high, smoothstep(a, b, h)); }
vec3 sea(float h) {
  vec3 c = vec3(0.075, 0.095, 0.235);
  c = stop(c, vec3(0.165, 0.150, 0.345), -0.34, -0.17, h);
  c = stop(c, vec3(0.560, 0.200, 0.330), -0.19, -0.075, h);
  c = stop(c, vec3(0.930, 0.390, 0.260), -0.085, -0.016, h);
  c = stop(c, vec3(1.000, 0.690, 0.360), -0.012, 0.055, h);
  c = stop(c, vec3(0.960, 0.840, 0.600), 0.04, 0.17, h);
  c = stop(c, vec3(0.520, 0.790, 0.780), 0.12, 0.42, h);
  return stop(c, vec3(0.400, 0.725, 0.760), 0.4, 0.95, h);
}
vec3 soil(float h) {
  vec3 c = vec3(0.215, 0.260, 0.500);
  c = stop(c, vec3(0.430, 0.320, 0.560), -0.32, -0.14, h);
  c = stop(c, vec3(0.930, 0.540, 0.500), -0.16, -0.05, h);
  c = stop(c, vec3(1.000, 0.860, 0.610), -0.05, 0.02, h);
  return stop(c, vec3(1.000, 0.985, 0.930), 0.02, 0.25, h);
}`

const ballVertex = `
attribute vec2 spot;
void main() { gl_Position = vec4(spot, 0.0, 1.0); }`

const ballFragment = `
precision highp float;
uniform vec2 middle;
uniform float radius;
uniform vec3 sun;
${ramps}
void main() {
  vec2 at = (gl_FragCoord.xy - middle) / radius;
  float away = length(at);
  float edge = 1.0 / radius;
  if (away > 1.35) discard;
  // The air around the edge, lit only where the sun still reaches.
  float side = dot(at / max(away, 0.001), sun.xy);
  float air = exp(-(away - 1.0) * 16.0) * smoothstep(-0.42, 0.35, side) * 0.62;
  vec3 glow = mix(vec3(1.0, 0.62, 0.38), vec3(1.0, 0.95, 0.80), smoothstep(-0.1, 0.6, side));
  vec4 outside = vec4(glow * air, air);
  float z = sqrt(max(0.0, 1.0 - away * away));
  float h = dot(vec3(at, z), sun);
  vec3 c = sea(h);
  // The line itself.
  c = mix(c, vec3(1.0, 0.95, 0.78), 0.9 * (1.0 - smoothstep(0.0, 0.0085, abs(h - ${Math.sin(DUSK).toFixed(5)}))));
  float rim = pow(1.0 - z, 3.0);
  c += rim * 0.3 * smoothstep(-0.25, 0.3, h) * vec3(1.0, 0.85, 0.65);
  c *= 1.0 - 0.18 * rim;
  gl_FragColor = mix(vec4(c, 1.0), outside, smoothstep(1.0 - edge, 1.0 + edge, away));
}`

const dotVertex = `
attribute vec3 place;
attribute float weight;
uniform vec3 east, north, front, sun;
uniform vec2 middle, size;
uniform float radius, dotSize;
uniform mediump float lights;
varying vec4 tint;
${ramps}
void main() {
  vec3 seen = vec3(dot(place, east), dot(place, north), dot(place, front));
  float h = dot(place, sun);
  vec2 at = (middle + seen.xy * radius) / size * 2.0 - 1.0;
  gl_Position = vec4(at, 0.0, 1.0);
  float facing = smoothstep(0.02, 0.22, seen.z);
  if (lights > 0.5) {
    float dark = 1.0 - smoothstep(-0.16, -0.02, h);
    gl_PointSize = dotSize * weight * (0.5 + 0.5 * seen.z);
    tint = vec4(1.0, 0.80, 0.46, 1.0) * dark * facing;
  } else {
    gl_PointSize = dotSize * (0.45 + 0.55 * seen.z);
    tint = vec4(soil(h), 1.0) * facing;
  }
  if (seen.z < 0.02) gl_Position = vec4(9.0, 9.0, 0.0, 1.0);
}`

const dotFragment = `
precision mediump float;
uniform mediump float lights;
varying vec4 tint;
void main() {
  float away = length(gl_PointCoord - 0.5) * 2.0;
  float shape = lights > 0.5 ? pow(max(0.0, 1.0 - away), 2.2) + 0.9 * (1.0 - smoothstep(0.12, 0.3, away)) : 1.0 - smoothstep(0.75, 1.0, away);
  gl_FragColor = tint * shape;
}`

function landPoints() {
  const bits = atob(land)
  const golden = Math.PI * (3 - Math.sqrt(5))
  const places: number[] = []
  for (let i = 0; i < POINTS; i++) {
    if (!(bits.charCodeAt(i >> 3) & (1 << (i & 7)))) continue
    const z = 1 - (2 * (i + 0.5)) / POINTS
    const r = Math.sqrt(1 - z * z)
    places.push(r * Math.cos(i * golden), r * Math.sin(i * golden), z)
  }
  return new Float32Array(places)
}

export function createGlobe(canvas: HTMLCanvasElement, cities: City[]) {
  const soil = landPoints()
  const towns = new Float32Array(cities.flatMap((city) => city.at))
  const weights = Float32Array.from(cities, (city) => 1.1 + 1.7 * Math.exp(-city.rank / 60))
  let gl: WebGLRenderingContext | null = null
  let ready: ReturnType<typeof setUp> = null

  function setUp() {
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
    if (!gl) return null
    const g = gl
    const program = (vertex: string, fragment: string) => {
      const made = g.createProgram()!
      for (const [type, source] of [
        [g.VERTEX_SHADER, vertex],
        [g.FRAGMENT_SHADER, fragment],
      ] as const) {
        const shader = g.createShader(type)!
        g.shaderSource(shader, source)
        g.compileShader(shader)
        g.attachShader(made, shader)
      }
      g.linkProgram(made)
      return made
    }
    const buffer = (data: Float32Array<ArrayBuffer>) => {
      const made = g.createBuffer()
      g.bindBuffer(g.ARRAY_BUFFER, made)
      g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW)
      return made
    }
    const ball = program(ballVertex, ballFragment)
    const dots = program(dotVertex, dotFragment)
    const find = (from: WebGLProgram, names: string[]) => Object.fromEntries(names.map((name) => [name, g.getUniformLocation(from, name)]))
    g.enable(g.BLEND)
    return {
      ball,
      dots,
      square: buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])),
      soil: buffer(soil),
      towns: buffer(towns),
      weights: buffer(weights),
      spot: g.getAttribLocation(ball, 'spot'),
      place: g.getAttribLocation(dots, 'place'),
      weight: g.getAttribLocation(dots, 'weight'),
      ballAt: find(ball, ['middle', 'radius', 'sun']),
      dotsAt: find(dots, ['east', 'north', 'front', 'sun', 'middle', 'size', 'radius', 'dotSize', 'lights']),
    }
  }

  const lost = (event: Event) => {
    event.preventDefault()
    ready = null
  }
  const back = () => {
    ready = setUp()
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', back)
  ready = setUp()

  const dotted = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

  return {
    draw({ east, north, front, sun, x, y, radius }: View) {
      if (!gl || !ready) return
      const { width, height } = canvas
      gl.viewport(0, 0, width, height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

      gl.useProgram(ready.ball)
      gl.bindBuffer(gl.ARRAY_BUFFER, ready.square)
      gl.enableVertexAttribArray(ready.spot)
      gl.vertexAttribPointer(ready.spot, 2, gl.FLOAT, false, 0, 0)
      gl.uniform2f(ready.ballAt.middle, x, height - y)
      gl.uniform1f(ready.ballAt.radius, radius)
      gl.uniform3f(ready.ballAt.sun, dotted(sun, east), dotted(sun, north), dotted(sun, front))
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

      gl.useProgram(ready.dots)
      gl.uniform3fv(ready.dotsAt.east, east)
      gl.uniform3fv(ready.dotsAt.north, north)
      gl.uniform3fv(ready.dotsAt.front, front)
      gl.uniform3fv(ready.dotsAt.sun, sun)
      gl.uniform2f(ready.dotsAt.middle, x, height - y)
      gl.uniform2f(ready.dotsAt.size, width, height)
      gl.uniform1f(ready.dotsAt.radius, radius)
      // The points of the spiral sit about this far apart, so the dots always leave the same gap.
      gl.uniform1f(ready.dotsAt.dotSize, radius * Math.sqrt((4 * Math.PI) / POINTS) * 0.8)
      gl.uniform1f(ready.dotsAt.lights, 0)
      gl.enableVertexAttribArray(ready.place)
      gl.bindBuffer(gl.ARRAY_BUFFER, ready.soil)
      gl.vertexAttribPointer(ready.place, 3, gl.FLOAT, false, 0, 0)
      if (ready.weight >= 0) {
        gl.disableVertexAttribArray(ready.weight)
        gl.vertexAttrib1f(ready.weight, 1)
      }
      gl.drawArrays(gl.POINTS, 0, soil.length / 3)

      gl.blendFunc(gl.ONE, gl.ONE)
      gl.uniform1f(ready.dotsAt.lights, 1)
      gl.uniform1f(ready.dotsAt.dotSize, Math.max(5, radius * 0.026))
      gl.bindBuffer(gl.ARRAY_BUFFER, ready.towns)
      gl.vertexAttribPointer(ready.place, 3, gl.FLOAT, false, 0, 0)
      if (ready.weight >= 0) {
        gl.enableVertexAttribArray(ready.weight)
        gl.bindBuffer(gl.ARRAY_BUFFER, ready.weights)
        gl.vertexAttribPointer(ready.weight, 1, gl.FLOAT, false, 0, 0)
      }
      gl.drawArrays(gl.POINTS, 0, towns.length / 3)
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', back)
    },
  }
}
