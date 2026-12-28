import type { Light } from './light.ts'

/** Draws an evening: a soft sky first, then the land, the water and the sun, lit by that sky. */

export interface Shot {
  light: Light
  /** The middle of the sun from the point where it sets, in degrees across and up. */
  sun: readonly [number, number]
  /** How much of the sky is cloud, from 0 to 1. */
  cloud: number
  /** Something different for each evening. */
  seed: number
  /** Seconds, for whatever drifts and ripples. */
  time: number
}

export interface Framing {
  /** Pixels in a degree, before the screen's own scale. */
  degree: number
  /** The horizon, from the top, and where the sun goes down, from the left. */
  horizon: number
  across: number
}

const vertex = `
attribute vec2 spot;
varying vec2 uv;
void main() { uv = spot * 0.5 + 0.5; gl_Position = vec4(spot, 0.0, 1.0); }`

const shared = `
precision highp float;
varying vec2 uv;
uniform float time, seed;
uniform vec3 s0, s1, s2, s3, s4, glow;
/** The sky without clouds, some degrees up and some degrees to the side of the sun. */
vec3 bare(float up, float aside) {
  vec3 c = mix(s0, s1, smoothstep(0.0, 1.9, up));
  c = mix(c, s2, smoothstep(1.2, 5.6, up));
  c = mix(c, s3, smoothstep(4.0, 11.0, up));
  c = mix(c, s4, smoothstep(9.0, 21.0, up));
  return mix(c, c * vec3(0.84, 0.90, 1.05), smoothstep(3.0, 20.0, aside) * 0.8);
}
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}`

/** The sky by itself, drawn small: nothing in it has an edge. Alpha holds the clouds, so the sun can go behind them. */
const skyFragment = `${shared}
uniform vec2 span, base, sun;
uniform vec3 lit, shade, disc;
uniform float cloud, size;
float cloudy(vec2 p) {
  float sum = 0.0, part = 0.52;
  for (int i = 0; i < 5; i++) { sum += noise(p) * part; p = p * 2.03 + vec2(17.3, 9.1); part *= 0.5; }
  return sum;
}
void main() {
  // Degrees across from the sunset, and up from the horizon.
  vec2 at = (uv - base) * span;
  float up = max(at.y, 0.0);
  vec3 c = bare(up, abs(at.x - sun.x));
  vec2 off = (at - sun) * vec2(1.0, 1.15);
  float d = length(off);
  c += glow * (0.24 * exp(-d * 0.24) + 0.34 * exp(-d * 1.05)) * (1.0 - 0.45 * c);

  // Clouds lie on a flat ceiling, so they close up into streaks towards the horizon.
  float away = 1.0 / (up * 0.052 + 0.085);
  vec2 q = vec2(at.x * 0.043 * away, away * 1.35) + seed * vec2(13.7, 5.3) + time * vec2(0.012, 0.004);
  q += 0.35 * vec2(noise(q * 0.7 + 4.0), noise(q * 0.7 + 9.0));
  float thick = cloudy(q);
  float under = cloudy(q + vec2(-0.05 * clamp((at.x - sun.x) * 0.22, -1.0, 1.0), 0.2));
  float edge = 0.72 - cloud * 0.46;
  float cover = smoothstep(edge, edge + 0.26, thick) * smoothstep(0.35, 2.2, up);
  float bright = clamp((thick - under) * 3.4 + 0.42, 0.0, 1.0) * (0.55 + 0.45 * exp(-d * 0.11));
  vec3 body = mix(shade, lit, bright);
  body += glow * 0.42 * exp(-d * 0.5) * (1.0 - cover * 0.55);
  // High, thin streaks that catch the last light.
  float wisps = smoothstep(0.44, 0.95, cloudy(vec2(at.x * 0.11 + at.y * 0.05, at.y * 0.62) + seed * 3.1 + time * 0.006)) * smoothstep(3.0, 9.0, up) * (0.25 + cloud * 0.5);
  c = mix(c, mix(shade, lit, 0.86), wisps * 0.75);
  c = mix(c, body, cover * 0.9);
  // Kept here only so that water has something to mirror.
  c = mix(c, disc, smoothstep(size * 1.15, size * 0.85, d) * step(0.0, at.y) * (1.0 - cover));
  c += (hash(gl_FragCoord.xy + time) - 0.5) / 255.0;
  gl_FragColor = vec4(c, max(cover, wisps * 0.5));
}`

const viewFragment = `${shared}
uniform sampler2D sky, land;
uniform vec2 pixels, middle;
uniform vec3 near, disc;
uniform float horizon, dark, stars, size, unit;
/** The air in front of far land: the sky behind it, a little darker, and warmer towards the sun. */
vec3 air(vec2 p) {
  float aside = abs(p.x * pixels.x - middle.x) / unit;
  vec3 c = bare(max(0.35, (p.y - horizon) * pixels.y / unit), aside);
  c += glow * 0.2 * exp(-aside * 0.3) * (1.0 - 0.4 * c);
  return c * (0.94 - 0.16 * dark);
}

/** The land at a point: its colour in this light. Alpha is where there is any. */
vec4 ground(vec2 p, float level) {
  vec4 t = texture2D(land, p);
  if (t.a < 0.004) return vec4(0.0);
  vec3 facts = t.rgb / t.a;
  vec3 c = mix(near, air(p), pow(facts.r, 0.85) * (0.96 - 0.2 * dark));
  // Edges turned towards the sun catch it.
  vec2 to = normalize(middle - p * pixels + 0.001) * unit * 0.022;
  float bare = clamp(t.a - texture2D(land, p + to / pixels).a, 0.0, 1.0);
  float close = exp(-length((p * pixels - middle) / unit) * 0.3);
  c += glow * bare * close * (1.0 - facts.r) * 0.6 * (1.0 - dark * 0.8);
  // Lamps come on one after another. The greener the paint, the sooner.
  float on = smoothstep(0.0, 0.08, dark - (1.0 - facts.g) * 0.9) * step(0.06, facts.g);
  c = mix(c, vec3(1.0, 0.78, 0.43) * (0.86 + 0.14 * sin(time * 2.3 + p.x * 900.0)), on * level);
  return vec4(c, t.a);
}

void main() {
  vec2 p = uv;
  vec4 t = texture2D(land, p);
  float wet = t.a > 0.004 ? smoothstep(0.55, 0.95, t.b / t.a) * t.a : 0.0;
  vec3 c;
  float below = horizon - p.y;
  bool sea = below > 0.0;
  if (sea || wet > 0.01) {
    // Water: the sky the other way up, broken by ripples that grow towards the viewer.
    float depth = max(below, 0.0) / horizon;
    vec2 w = vec2((p.x * pixels.x / unit - middle.x / unit) / (depth * 1.6 + 0.05), 2.2 / (depth + 0.05));
    float calm = mix(1.0, 0.35, wet);
    float ripple = noise(w * vec2(0.9, 2.6) + vec2(time * 0.10, time * 0.85)) - 0.5 + 0.5 * (noise(w * vec2(2.2, 6.1) - vec2(time * 0.21, -time * 1.4)) - 0.5);
    float swing = ripple * calm;
    vec2 q = vec2(p.x + swing * (0.004 + depth * 0.02), horizon + 0.004 + below * mix(0.82, 0.55, wet) + abs(swing) * (0.012 + depth * 0.22));
    vec3 mirrored = texture2D(sky, vec2(q.x, min(q.y, 0.995))).rgb;
    c = mirrored * mix(vec3(0.80, 0.82, 0.88), vec3(0.92), wet);
    // Only what stands beyond the water is seen in it, not what's on this side.
    vec2 r = vec2(q.x, horizon + below * 0.96 + swing * 0.012);
    vec4 stand = ground(r, 0.55), told = texture2D(land, r);
    if (wet < 0.5) c = mix(c, stand.rgb * 0.92, stand.a * 0.9 * (1.0 - smoothstep(0.02, 0.2, told.b / max(told.a, 0.01))));
    // The path of light: every wave that happens to face the right way is a small sun.
    float path = exp(-pow((p.x * pixels.x - middle.x) / (unit * (0.32 + depth * 1.5)), 2.0));
    float spark = smoothstep(0.62, 0.95, noise(w * vec2(1.5, 5.2) + vec2(time * 0.5, time * 1.9)));
    c += glow * path * (0.16 + spark * 0.85) * (1.0 - dark * 0.55) * (1.0 - wet * 0.6) * smoothstep(0.0, 0.03, depth + wet);
    c = mix(air(p), c, smoothstep(0.0, 0.05, depth + wet));
  } else {
    vec4 s = texture2D(sky, p);
    c = s.rgb;
    float clear = 1.0 - s.a;
    if (stars > 0.0) {
      vec2 g = p * pixels / (unit * 0.42), cell = floor(g), in_ = fract(g) - 0.5;
      float h = hash(cell + 3.0);
      vec2 where = (vec2(hash(cell + 11.0), hash(cell + 23.0)) - 0.5) * 0.8;
      float small = smoothstep(0.045 + 0.05 * h * h, 0.0, length(in_ - where));
      float shown = step(0.52, h) * small * (0.35 + 0.65 * h) * (0.75 + 0.25 * sin(time * (1.0 + h * 3.0) + h * 40.0));
      c += vec3(0.86, 0.91, 1.0) * shown * stars * clear * smoothstep(0.02, 0.2, p.y - horizon);
    }
    // The sun, a little flattened by the air when it's low.
    vec2 from = p * pixels - middle;
    from.y *= 1.0 + 0.12 * exp(-max(middle.y - horizon * pixels.y, 0.0) / (unit * 0.9));
    float round = length(from);
    float face = smoothstep(size + 0.9, size - 0.9, round);
    vec3 fire = mix(disc, disc * vec3(1.0, 0.9, 0.72), smoothstep(0.5, 1.0, round / size) * 0.6);
    c = mix(c, fire, face * (0.1 + 0.9 * clear * clear));
  }
  vec4 g = ground(p, 1.0);
  c = mix(c, g.rgb, g.a * (1.0 - wet));
  // A little grain, so the slow changes of colour never show as steps.
  c += (hash(gl_FragCoord.xy + fract(time) * 61.0) - 0.5) / 160.0;
  gl_FragColor = vec4(c, 1.0);
}`

const skyNames = ['time', 'seed', 's0', 's1', 's2', 's3', 's4', 'glow', 'span', 'base', 'sun', 'lit', 'shade', 'disc', 'cloud', 'size'] as const
const viewNames = ['time', 'seed', 's0', 's1', 's2', 's3', 's4', 'glow', 'sky', 'land', 'pixels', 'middle', 'near', 'disc', 'horizon', 'dark', 'stars', 'size', 'unit'] as const

export function createSky(canvas: HTMLCanvasElement) {
  let gl: WebGLRenderingContext | null = null
  let ready: ReturnType<typeof setUp> = null
  let painted: HTMLCanvasElement | null = null
  let ratio = 1
  let framing: Framing = { degree: 50, horizon: 100, across: 100 }

  function setUp() {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false })
    if (!gl) return null
    const g = gl
    const program = <Name extends string>(fragment: string, names: readonly Name[]) => {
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
      g.bindAttribLocation(made, 0, 'spot')
      g.linkProgram(made)
      return { made, at: Object.fromEntries(names.map((name) => [name, g.getUniformLocation(made, name)])) as Record<Name, WebGLUniformLocation | null> }
    }
    const texture = () => {
      const made = g.createTexture()
      g.bindTexture(g.TEXTURE_2D, made)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR)
      return made
    }
    const square = g.createBuffer()
    g.bindBuffer(g.ARRAY_BUFFER, square)
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW)
    g.enableVertexAttribArray(0)
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
    const small = texture()
    const frame = g.createFramebuffer()
    g.bindFramebuffer(g.FRAMEBUFFER, frame)
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, small, 0)
    const land = texture()
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4))
    return { sky: program(skyFragment, skyNames), view: program(viewFragment, viewNames), small, frame, land, wide: 0, high: 0 }
  }

  function upload() {
    if (!gl || !ready || !painted) return
    gl.bindTexture(gl.TEXTURE_2D, ready.land)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, painted)
  }

  const lost = (event: Event) => {
    event.preventDefault()
    ready = null
  }
  const back = () => {
    ready = setUp()
    upload()
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', back)
  ready = setUp()

  return {
    works: () => ready !== null,
    /** Puts a painted piece of land in front of the sky. */
    show(land: HTMLCanvasElement, next: Framing, scale: number) {
      painted = land
      framing = next
      ratio = scale
      upload()
    },
    draw({ light, sun, cloud, seed, time }: Shot) {
      if (!gl || !ready) return
      const { width, height } = canvas
      const { degree, horizon, across } = framing
      const unit = degree * ratio
      // Bigger than life, as it looks through a long lens.
      const size = 0.44
      const wide = Math.max(2, Math.round(width / ratio / 2.4))
      const high = Math.max(2, Math.round(height / ratio / 2.4))
      gl.activeTexture(gl.TEXTURE0)
      if (ready.wide !== wide || ready.high !== high) {
        gl.bindTexture(gl.TEXTURE_2D, ready.small)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
        ready.wide = wide
        ready.high = high
      }
      const base = 1 - (horizon * ratio) / height
      const start = (across * ratio) / width

      gl.bindFramebuffer(gl.FRAMEBUFFER, ready.frame)
      gl.viewport(0, 0, wide, high)
      const sky = ready.sky.at
      gl.useProgram(ready.sky.made)
      gl.uniform1f(sky.time, time)
      gl.uniform1f(sky.seed, seed)
      gl.uniform2f(sky.span, width / unit, height / unit)
      gl.uniform2f(sky.base, start, base)
      gl.uniform2f(sky.sun, sun[0], sun[1])
      light.sky.forEach((colour, i) => gl!.uniform3fv(sky[`s${i}` as 's0'], colour))
      gl.uniform3fv(sky.glow, light.glow)
      gl.uniform3fv(sky.lit, light.lit)
      gl.uniform3fv(sky.shade, light.shade)
      gl.uniform3fv(sky.disc, light.disc)
      gl.uniform1f(sky.cloud, cloud)
      gl.uniform1f(sky.size, size)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, width, height)
      const view = ready.view.at
      gl.useProgram(ready.view.made)
      gl.bindTexture(gl.TEXTURE_2D, ready.small)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, ready.land)
      gl.uniform1i(view.sky, 0)
      gl.uniform1i(view.land, 1)
      gl.uniform1f(view.time, time)
      gl.uniform2f(view.pixels, width, height)
      gl.uniform2f(view.middle, start * width + sun[0] * unit, base * height + sun[1] * unit)
      gl.uniform3fv(view.near, light.near)
      gl.uniform3fv(view.glow, light.glow)
      gl.uniform3fv(view.disc, light.disc)
      light.sky.forEach((colour, i) => gl!.uniform3fv(view[`s${i}` as 's0'], colour))
      gl.uniform1f(view.horizon, base)
      gl.uniform1f(view.dark, light.dark)
      gl.uniform1f(view.stars, light.stars)
      gl.uniform1f(view.size, size * unit)
      gl.uniform1f(view.unit, unit)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      gl.activeTexture(gl.TEXTURE0)
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', back)
    },
  }
}

export type Sky = ReturnType<typeof createSky>
