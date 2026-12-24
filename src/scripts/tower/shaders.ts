import * as THREE from 'three'
import { DRY, SWORD } from './stops'

// Colors are written and output as plain sRGB; the look is flat cel paint, not lit surfaces.
THREE.ColorManagement.enabled = false

const palette = (c: Record<string, number>) => c
/** the inner world on a clear day */
export const day = palette({
  high: 0x1f68c6,
  low: 0x86c6f2,
  cloud: 0xffffff,
  cloudShade: 0xb4c6de,
  frame: 0x47549f,
  frameSide: 0x23285c,
  line: 0xc3d0ff,
  glass: 0x171c50,
  ink: 0x0e1030,
  shallow: 0x2fa596,
  deep: 0x0a3550,
})
/** the same city when it rains */
export const dayStorm: typeof day = {
  ...day,
  high: 0x2a3547,
  low: 0x77879a,
  cloud: 0xa3aebb,
  cloudShade: 0x5b6879,
  frame: 0x3b456d,
  frameSide: 0x191d36,
  line: 0x9fadcb,
  glass: 0x0f1430,
}
/** the same place, much later */
export const bankai = palette({
  high: 0xf5156c,
  low: 0xff4f92,
  cloud: 0xffffff,
  cloudShade: 0xffc2d8,
  frame: 0x55555b,
  frameSide: 0x111114,
  line: 0xf2f2f2,
  glass: 0x0c0a0d,
  ink: 0x0a0a0c,
  shallow: 0xb81955,
  deep: 0x2b0616,
})
export const bankaiStorm: typeof day = {
  ...bankai,
  high: 0x6e0a34,
  low: 0xb02660,
  cloud: 0xd8c3cb,
  cloudShade: 0x8a3a5a,
  frame: 0x3f3f45,
  frameSide: 0x0c0c0e,
  line: 0xbdbdbd,
}

export const shared: Record<string, THREE.IUniform> = {
  time: { value: 0 },
  gloom: { value: 0 },
  /** height of the water */
  level: { value: DRY },
  /** where the sword hangs, and how bright it is */
  sword: { value: new THREE.Vector3(...SWORD.first.at) },
  flare: { value: 0 },
  ...Object.fromEntries(Object.entries(day).map(([k, v]) => [k, { value: new THREE.Color(v) }])),
}

const uniforms = `
uniform float time, gloom, level, flare;
uniform vec3 high, low, cloud, cloudShade, frame, frameSide, line, glass, ink, shallow, deep, sword;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash3(vec3 p) { p = fract(p * .1031 + .11); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  vec2 e = vec2(0, 1);
  return mix(
    mix(mix(hash3(i), hash3(i + e.yxx), f.x), mix(hash3(i + e.xyx), hash3(i + e.yyx), f.x), f.y),
    mix(mix(hash3(i + e.xxy), hash3(i + e.yxy), f.x), mix(hash3(i + e.xyy), hash3(i + e.yyy), f.x), f.y), f.z);
}
// open water: light comes from above in broad moving shafts
vec3 sea(vec3 d) {
  vec3 c = mix(deep, shallow, smoothstep(-.35, .95, d.z));
  float s = noise(vec3(d.xy / (abs(d.z) + .45) * 3.4, time * .12));
  return c + shallow * .2 * smoothstep(.55, .6, s) * smoothstep(-.15, .5, d.z);
}
// Everything solid goes through here last. It works out how much of the line of sight is under
// water, so one rule covers looking down into the sea, up out of it, and both at once.
// "keep" is for things that shine by themselves.
vec3 soak(vec3 col, vec3 p, float keep) {
  vec3 ray = p - cameraPosition;
  float len = length(ray), a = cameraPosition.z - level, b = p.z - level;
  vec3 d = ray / len;
  float cross_ = a * b < 0. ? a / (a - b) : 1.;
  if (b < 0.) {
    float web = abs(noise(vec3(p.xy * vec2(1.1, .8) + p.z * .7, time * .4)) - .5);
    col += shallow * .3 * (1. - keep) * smoothstep(.03, .012, web) * smoothstep(60., 10., len);
  } else if (b < .35 && len < 200.) {
    col = mix(col, cloud, step(b, .12 + .2 * noise(vec3(p.xy * 1.3, time * .8))));
  }
  float wet = a < 0. ? len * cross_ : b < 0. ? len * (1. - cross_) : 0.;
  if (wet > 0.) col = mix(col, sea(d), (1. - exp(-wet * (a < 0. ? .0125 : .07))) * (1. - .55 * keep * step(a, 0.)));
  if (a * b < 0.) {
    float dist = len * cross_;
    vec2 s = cameraPosition.xy + d.xy * dist;
    float n = noise(vec3(s * vec2(.5, .22), time * .5)) * .7 + noise(vec3(s * vec2(1.3, .7) + 4., time * .9)) * .3;
    float far_ = smoothstep(130., 25., dist);
    if (a > 0.) {
      col = mix(col, mix(low, high, .7 + .25 * (step(.5, n) * 2. - 1.) * far_), .25 + .6 * pow(1. - abs(d.z), 3.));
      col = mix(col, cloud, smoothstep(.03, .02, abs(n - .62)) * .55 * far_);
      float near_ = length(s - sword.xy);
      col += vec3(.1, .55, 1.) * flare * (exp(-near_ * .11) * .5 + exp(-near_ * .05) * step(.56, n) * .6 * far_);
      col = mix(col, low, smoothstep(40., 420., dist));
    } else {
      col = mix(col, mix(shallow, vec3(1.), .35 + .35 * step(.55, n)), .75 * exp(-dist * .0125));
    }
  }
  return col;
}
`

const sky = `
// long thin wisps: "l" runs along the cloud and "a" across it
float wisps(vec2 a, float l) {
  a += (noise(vec3(a * .9, l * .5)) - .5) * .4;
  float s = .54 * noise(vec3(a * 3.6, l * .2)) + .26 * noise(vec3(a * 7.5, l * .75) + 5.1);
  return s + .13 * noise(vec3(a * 15., l * 3.) + 9.7) + .07 * noise(vec3(a * 30., l * 8.) + 3.3);
}
// Buildings lie along y. Look level and the clouds stand on end; look straight up or down and
// they run sideways. Either way they cross the buildings.
float cloudBody(vec3 p) {
  float k = smoothstep(.66, .8, abs(p.z) / length(p));
  float n = k < 1. ? wisps(p.xy, p.z) : 0.;
  return k > 0. ? mix(n, wisps(p.yz, p.x), k) : n;
}
// z is "up" while you stand on the first building, and clouds are painted on end along it,
// with a hard edge and one shadow tone
vec3 skyColor(vec3 d) {
  vec3 base = mix(low, high, smoothstep(0., .6, abs(d.z + .03)));
  vec3 p = d * 6.2 + vec3(time * .013, 0., time * .02);
  float n = cloudBody(p);
  float w = max(fwidth(n), .004);
  float lip = .565 - .05 * gloom;
  float a = smoothstep(lip - w, lip + w, n);
  float shade = smoothstep(-.012 - w, -.012 + w, n - cloudBody(p + vec3(.05, .035, .04)));
  return mix(base, mix(cloudShade, cloud, shade), a);
}
`

export const skyMaterial = () =>
  new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      ...shared,
      inv: { value: new THREE.Matrix4() },
      eye: { value: new THREE.Vector3() },
    },
    vertexShader: `varying vec2 v; void main() { v = position.xy; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: `${uniforms}${sky}
      uniform mat4 inv; uniform vec3 eye; varying vec2 v;
      void main() { vec4 w = inv * vec4(v, 1., 1.); vec3 d = normalize(w.xyz / w.w - eye);
        // deep down there is no sky to paint
        vec3 col = eye.z < level && d.z < .02 ? deep : skyColor(d);
        gl_FragColor = vec4(soak(col, eye + d * 800., 0.), 1.); }`,
  })

/** Concrete: flat tones by face, with a drawn line along every edge. */
export const frameMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `varying vec3 q, size, n, wp; varying float far;
      void main() {
        size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        q = (position + .5) * size; n = normal; wp = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;
        vec4 e = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        far = -e.z; gl_Position = projectionMatrix * e;
      }`,
    fragmentShader: `${uniforms}
      varying vec3 q, size, n, wp; varying float far;
      void main() {
        vec3 a = abs(n);
        vec3 col = a.z > .5 ? frame : a.x > .5 ? frameSide : mix(frameSide, frame, .35);
        vec3 e3 = min(q, size - q) + a * 1e3;
        vec3 px = fwidth(q) + 1e-5;
        vec3 l = 1. - smoothstep(vec3(.7), vec3(1.7), e3 / px);
        float ln = max(l.x, max(l.y, l.z)) * .85 * smoothstep(75., 12., far);
        col = mix(col, line, ln);
        gl_FragColor = vec4(soak(mix(col, low, smoothstep(50., 170., far) * .45), wp, 0.), 1.);
      }`,
  })

/** Windows: each pane sits a hair off true, so it catches a different piece of sky. */
export const glassMaterial = (panel: boolean) =>
  new THREE.ShaderMaterial({
    uniforms: { ...shared, calm: { value: panel ? 1 : 0 } },
    vertexShader: `varying vec3 w, nx, ny, nz; varying vec2 u, size, id; varying float far;
      void main() {
        vec4 p = instanceMatrix * vec4(position, 1.);
        size = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        nx = normalize(instanceMatrix[0].xyz); ny = normalize(instanceMatrix[1].xyz); nz = normalize(instanceMatrix[2].xyz);
        id = instanceMatrix[3].xy + instanceMatrix[3].z * 1.7; u = (position.xy + .5) * size; w = p.xyz;
        vec4 e = modelViewMatrix * p; far = -e.z; gl_Position = projectionMatrix * e;
      }`,
    fragmentShader: `${uniforms}${sky}
      uniform float calm;
      varying vec3 w, nx, ny, nz; varying vec2 u, size, id; varying float far;
      float rule(float d, float f) { return 1. - smoothstep(.6, 1.6, abs(d) / f); }
      void main() {
        float half_ = calm > .5 ? 0. : step(size.x * .5, u.x);
        vec2 t = vec2(hash(floor(id * 7.) + half_), hash(floor(id * 7.) + half_ + 9.)) - .5;
        if (calm > .5) t *= 0.;
        vec3 n = normalize(nz + (nx * t.x + ny * t.y) * .09);
        vec3 r = reflect(normalize(w - cameraPosition), n);
        vec3 tint = mix(high / max(high.r, max(high.g, high.b)), vec3(1.), .55);
        vec3 s = w.z < level ? sea(r) : tint * skyColor(normalize(r + (nx * dot(w, nx) + ny * dot(w, ny)) * .02));
        float f = mix(.62, .95, pow(1. - clamp(dot(r, nz), 0., 1.), 2.)) * mix(1., .13, calm);
        vec3 col = mix(glass, s, f);
        // hard diagonal glare, the anime shorthand for glass
        float g = fract((u.x + u.y * .55) / (size.x * 1.35) + t.x);
        col += (1. - calm) * .07 * step(.62, g) * step(g, .8);
        vec2 px = fwidth(u) + 1e-5;
        float in_ = calm > .5 ? .1 : .12;
        vec2 e = min(u, size - u);
        float box = max(rule(e.x - in_, px.x) * step(in_ - px.y, e.y), rule(e.y - in_, px.y) * step(in_ - px.x, e.x));
        if (calm < .5) box = max(box, max(rule(u.x - size.x * .5 - .035, px.x), rule(u.x - size.x * .5 + .035, px.x)) * step(in_, e.y));
        col = mix(col, line, box * .7 * smoothstep(70., 12., far));
        gl_FragColor = vec4(soak(mix(col, low, smoothstep(50., 170., far) * .45), w, calm), 1.);
      }`,
  })

/** A wall of small windows with someone working the lights. */
export const pictureMaterial = (map: THREE.Texture, w: number, h: number) =>
  new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      map: { value: map },
      cells: { value: new THREE.Vector2(w, h) },
      power: { value: 1 },
    },
    vertexShader: `varying vec2 v; varying vec3 wp; varying float far;
      void main() { v = uv; wp = (modelMatrix * vec4(position, 1.)).xyz; vec4 e = modelViewMatrix * vec4(position, 1.); far = -e.z; gl_Position = projectionMatrix * e; }`,
    fragmentShader: `${uniforms}
      uniform sampler2D map; uniform vec2 cells; uniform float power; varying vec2 v; varying vec3 wp; varying float far;
      void main() {
        vec2 g = v * cells, f = fract(g), px = fwidth(g) + 1e-5;
        vec4 lit = texture2D(map, (floor(g) + .5) / cells);
        lit.a *= power;
        vec2 e = min(f, 1. - f);
        vec2 m = smoothstep(vec2(.09) - px * .7, vec2(.09) + px * .7, e);
        float open_ = mix(m.x * m.y, .72, smoothstep(.25, .8, max(px.x, px.y)));
        vec3 dark = mix(glass, high, .1 + .1 * step(.5, fract(f.x * .5 + f.y * .5 + .2)));
        vec3 pane = mix(dark, lit.rgb / max(lit.a, .001) * step(.01, lit.a), clamp(lit.a, 0., 1.));
        vec3 col = mix(mix(frameSide, lit.rgb, lit.a * .35), pane, open_);
        gl_FragColor = vec4(soak(mix(col, low, smoothstep(60., 220., far) * .35), wp, mix(.75, 1., lit.a)), 1.);
      }`,
  })

/** Light spilling off lit windows: the same picture, blurred, laid over the wall around it. */
export const haloMaterial = (map: THREE.Texture, w: number, h: number, pad: number) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      ...shared,
      map: { value: map },
      size: { value: new THREE.Vector2(w, h) },
      pad: { value: pad },
    },
    vertexShader: `varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `${uniforms}
      uniform sampler2D map; uniform vec2 size; uniform float pad; varying vec2 v;
      void main() {
        vec2 out_ = max(abs(v) - size * .5, 0.) / pad;
        vec2 q = v / size + .5;
        vec4 c = textureLod(map, q, 2.) * .5 + textureLod(map, q, 3.) * .5;
        float fall = pow(max(0., 1. - length(out_)), 2.) * mix(.4, 1., step(.001, length(out_)));
        gl_FragColor = vec4(c.rgb * c.a * fall * (.16 + .5 * max(gloom, step(cameraPosition.z, level))), 1.);
      }`,
  })

/** Neighbouring towers: a box with its windows drawn on. */
export const towerMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `varying vec3 q, size, n, wp; varying float far;
      void main() {
        size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        q = (position + .5) * size; n = normal; wp = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;
        vec4 e = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        far = -e.z; gl_Position = projectionMatrix * e;
      }`,
    fragmentShader: `${uniforms}
      varying vec3 q, size, n, wp; varying float far;
      void main() {
        vec3 a = abs(n);
        vec2 p = a.x > .5 ? q.zy : a.y > .5 ? q.xz : q.xy;
        vec2 s = a.x > .5 ? size.zy : a.y > .5 ? size.xz : size.xy;
        vec3 wall = a.z > .5 ? frame : a.x > .5 ? mix(frameSide, frame, .4) : frameSide;
        vec2 cell = vec2(s.x / floor(s.x / 1.5), 1.1);
        vec2 f = fract(p / cell) * cell;
        vec2 px = fwidth(p) + 1e-5;
        vec2 m = smoothstep(vec2(.22) - px, vec2(.22) + px, f) * smoothstep(vec2(.22) - px, vec2(.22) + px, cell - f);
        float open_ = m.x * m.y * step(a.y, .5) * smoothstep(1.2, .3, max(px.x, px.y));
        float glow = fract(sin(dot(floor(p / cell), vec2(12.9, 78.2))) * 4375.5);
        vec3 col = mix(wall, mix(glass, high, .3 + .45 * glow), open_);
        vec2 e = min(p, s - p) / px;
        float ln = 1. - smoothstep(.8, 1.9, min(e.x, e.y));
        col = mix(col, line, ln * .8 * smoothstep(170., 40., far));
        gl_FragColor = vec4(soak(mix(col, low, smoothstep(35., 190., far) * .82), wp, 0.), 1.);
      }`,
  })

/** A cut: bright while it is fresh, then an open gash with a white lip. */
export const cutMaterial = () =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    depthWrite: false,
    transparent: true,
    uniforms: { ...shared, age: { value: 0 } },
    vertexShader: `attribute vec2 st; varying vec2 v;
      void main() { v = st; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `${uniforms}
      uniform float age; varying vec2 v;
      void main() {
        float a = abs(v.y);
        vec3 fresh = mix(cloud, mix(low, high, .3), smoothstep(.45, 1., a));
        vec3 open_ = mix(ink, cloud, step(.68, a));
        gl_FragColor = vec4(mix(fresh, open_, smoothstep(.25, 1., age)), 1.);
      }`,
  })

// a point in a box that follows the camera, moving by "drift"
const follow = `
uniform vec3 drift, box;
vec3 follow(vec3 seed) { return cameraPosition + mod(seed * box + drift - cameraPosition, box) - box * .5; }
`

export const rainMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      ...shared,
      drift: { value: new THREE.Vector3() },
      box: { value: new THREE.Vector3(34, 34, 34) },
      fall: { value: new THREE.Vector3(0, 0, -1) },
      amount: { value: 0 },
    },
    vertexShader: `attribute vec3 seed; varying float a, z; uniform vec3 fall; uniform float amount;
      ${follow}
      void main() {
        vec3 p = follow(seed);
        float dist = length(p - cameraPosition);
        vec3 side = normalize(cross(fall, p - cameraPosition));
        p += fall * position.y * (.9 + seed.x * 1.3) + side * position.x * max(.014, dist * .0016);
        a = step(fract(seed.x * 7.3 + seed.y), amount) * smoothstep(4., 7., dist) * smoothstep(17., 11., dist);
        z = p.z;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `${uniforms} varying float a, z;
      void main() { if (z < level || a < .01) discard; gl_FragColor = vec4(mix(cloud, vec3(1.), .4), a * .42); }`,
  })

export const bubbleMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...shared,
      drift: { value: new THREE.Vector3() },
      box: { value: new THREE.Vector3(30, 30, 30) },
      height: { value: 900 },
    },
    vertexShader: `varying float a; uniform float height, time, level;
      ${follow}
      void main() {
        vec3 p = follow(position);
        p.x += sin(time * 1.7 + position.y * 40.) * .18;
        vec4 e = viewMatrix * vec4(p, 1.);
        float size = .05 + .16 * pow(position.x, 4.) + .05 * position.z;
        a = smoothstep(1.5, 4., -e.z) * smoothstep(15., 8., -e.z) * step(p.z, level - .2);
        gl_PointSize = size * height / max(.1, -e.z);
        gl_Position = projectionMatrix * e;
      }`,
    fragmentShader: `${uniforms} varying float a;
      void main() {
        vec2 q = gl_PointCoord - .5;
        float r = length(q);
        float ring = smoothstep(.5, .46, r) * smoothstep(.34, .4, r);
        float dot_ = smoothstep(.13, .09, length(q + vec2(.14, .15)));
        gl_FragColor = vec4(mix(shallow, vec3(1.), .7), max(max(ring, dot_), smoothstep(.5, .46, r) * .18) * a * .85);
      }`,
  })

/** White-hot in the middle, cyan flame at the edge, blue light around it. */
export const swordMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // laid over the sky rather than added to it, so it still reads against white cloud
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: shared,
    vertexShader: `varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `${uniforms}
      varying vec2 v;
      float bar(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
      float join(float a, float b) { float h = max(.5 - abs(a - b), 0.) / .5; return min(a, b) - h * h * .125; }
      void main() {
        vec2 p = v - vec2(0., .35 + sin(time * .9) * .16);
        // the flame leans up off the edges
        vec2 f = p + (vec2(noise(vec3(p * 2.2 - vec2(0., time * 2.6), 1.)), noise(vec3(p * 2.2 - vec2(0., time * 2.6), 7.))) - .5) * vec2(.13 + .1 * smoothstep(.2, 1., abs(p.x)), .4);
        float x = abs(f.x);
        float blade = max(x - .3 * smoothstep(-4.4, -3.3, f.y), max(f.y - 1.4, -4.4 - f.y));
        float guard = bar(vec2(x, f.y), vec2(.75, 1.45), vec2(.8, .1 + .24 * smoothstep(.6, 1.5, x)));
        float grip = bar(f, vec2(0., 2.4), vec2(.13, .95));
        float curl = abs(length(f - vec2(sign(f.x) * .95, 1.7)) - .95 - .1 * sin(time * 2.)) + .03;
        curl = max(curl, 2. - f.y);
        float d = join(join(blade, guard), min(grip, curl));
        float core = smoothstep(-.05, -.09, d);
        float edge = smoothstep(.07, .03, d);
        float e = max(d, 0.);
        float pulse = max(0., flare - 1.);
        float halo = exp(-e * 2.4) * .8 + exp(-e * .7) * (.3 + .35 * pulse);
        float a = max(edge, min(1., halo) * .85) * smoothstep(8., 5., length(v));
        vec3 light = mix(vec3(.03, .3, .95), vec3(.1, .62, 1.), exp(-e * 2.2));
        vec3 col = mix(light, vec3(.12, .78, 1.), edge);
        col = mix(col, vec3(1.), core) + vec3(.2, .4, .5) * pulse * .4;
        gl_FragColor = vec4(col * a, a);
      }`,
  })

export const sparkMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...shared, height: { value: 900 } },
    vertexShader: `varying float a; uniform float time, height, flare;
      void main() {
        float t = fract(position.z + time * (.05 + .1 * position.x));
        float ang = position.y * 6.283 + t * 1.5;
        float r = (.5 + 2.6 * position.x) * (.6 + t) * (1. + max(0., flare - 1.) * 1.6);
        vec4 e = modelViewMatrix * vec4(cos(ang) * r, sin(ang) * r, -4.5 + 9. * t, 1.);
        a = smoothstep(0., .15, t) * smoothstep(1., .6, t);
        gl_PointSize = (.05 + .07 * fract(position.x * 9.)) * height / max(.1, -e.z);
        gl_Position = projectionMatrix * e;
      }`,
    fragmentShader: `varying float a;
      void main() { float r = length(gl_PointCoord - .5); gl_FragColor = vec4((vec3(.15, .6, 1.) * smoothstep(.5, .1, r) + smoothstep(.2, .1, r) * .7) * a, 1.); }`,
  })

/** Flat shaded metal and cloth: 0 black steel, 1 bright steel, 2 white wrapping. */
export const toonMaterial = (tone: number) =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...shared, tone: { value: tone } },
    vertexShader: `varying vec3 n, wp;
      void main() { n = mat3(modelMatrix) * normal; wp = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }`,
    fragmentShader: `${uniforms}
      uniform float tone; varying vec3 n, wp;
      void main() {
        vec3 m = normalize(n);
        if (dot(m, cameraPosition - wp) < 0.) m = -m;
        float l = dot(m, normalize(vec3(-.35, -.55, .75)));
        vec3 dark = tone < .5 ? ink : tone < 1.5 ? mix(cloudShade, frame, .45) : cloudShade;
        vec3 lit = tone < .5 ? mix(ink, frameSide, .75) : tone < 1.5 ? mix(cloud, cloudShade, .35) : cloud;
        gl_FragColor = vec4(soak(mix(dark, lit, step(.35, l)), wp, 0.), 1.);
      }`,
  })
export const edgeMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `varying vec3 wp; void main() { wp = (modelMatrix * vec4(position, 1.)).xyz; vec4 e = viewMatrix * vec4(wp, 1.); e.xyz *= .998; gl_Position = projectionMatrix * e; }`,
    fragmentShader: `${uniforms} varying vec3 wp; void main() { gl_FragColor = vec4(soak(line, wp, 0.), 1.); }`,
  })

/** Glass broken outward from a point: rays, straight cracks between them, and missing pieces. */
export const impactMaterial = (radius: number, seed: number) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...shared, radius: { value: radius }, seed: { value: seed } },
    vertexShader: `varying vec2 v; varying vec3 wp; void main() { v = position.xy; wp = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }`,
    fragmentShader: `${uniforms}
      uniform float radius, seed; varying vec2 v; varying vec3 wp;
      const float N = 17.;
      float ray(float j) { return (j + .75 * hash(vec2(mod(j, N), seed))) / N * 6.28318; }
      void main() {
        float r = length(v), px = fwidth(r) + 1e-5;
        float a = atan(v.y, v.x) + 3.14159 + (noise(vec3(v * 1.6, seed)) - .5) * .22;
        a = mod(a, 6.28318);
        float i = floor(a / 6.28318 * N);
        if (a < ray(i)) i -= 1.;
        float a0 = ray(i), a1 = ray(i + 1.);
        float id = mod(i + N, N);
        // straight cracks from ray to ray
        float chord = r * cos(a - (a0 + a1) * .5) / radius;
        float ring = 0., near = 9.;
        for (float k = 1.; k < 7.; k++) {
          float at = k * k * .021 + .05 + .05 * (hash(vec2(id + k * 3.1, seed + 2.)) - .5) * k * .7;
          if (chord > at) ring = k;
          near = min(near, abs(chord - at) * radius);
        }
        float reach = radius * (.5 + .5 * hash(vec2(id, seed + 5.)));
        float side = min(a - a0, a1 - a) * r;
        float w = min(.011 + .022 * (1. - r / radius), r * .045);
        float rays = smoothstep(w + px, w, side) * step(r, radius * (.55 + .45 * hash(vec2(a - a0 < a1 - a ? id : mod(id + 1., N), seed + 8.))));
        float cracks = smoothstep(.012 + px, .012, near) * step(r, reach * .92);
        float h = hash(vec2(id * 1.7 + ring * 5.3, seed));
        float gone = step(h, .85 - ring * .19) * step(r, reach * .8);
        vec4 c = vec4(mix(cloud, low, .4), step(.55, h) * .32 * step(r, reach * .85));
        c = mix(c, vec4(mix(ink, glass, .25), .96), gone);
        c = mix(c, vec4(mix(line, cloud, .6), .95), max(rays, cracks));
        // punched right through in the middle, with a torn edge
        float hole = radius * (.1 + .09 * hash(vec2(id, seed + 3.)));
        c = mix(c, vec4(mix(line, cloud, .6), 1.), smoothstep(hole + .05 + px, hole + .05, r));
        c = mix(c, vec4(ink, 1.), smoothstep(hole + px, hole, r));
        if (c.a < .01) discard;
        gl_FragColor = vec4(soak(c.rgb, wp, 0.), c.a);
      }`,
  })

/** Splinters that never finished falling. */
export const shardMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: shared,
    vertexShader: `attribute vec3 mid, tint; uniform float time; varying vec3 t, wp;
      void main() {
        t = tint;
        float s = time * (.12 + tint.x * .25) + tint.x * 40.;
        vec3 q = position; q.xz = mat2(cos(s), sin(s), -sin(s), cos(s)) * q.xz;
        wp = (modelMatrix * vec4(mid + q + vec3(0., 0., sin(s * 1.3) * .08), 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
      }`,
    fragmentShader: `${uniforms} varying vec3 t, wp;
      void main() {
        vec3 b = vec3(t.yz, 1. - t.y - t.z), px = fwidth(b) + 1e-5;
        vec3 l = smoothstep(px * 1.6, px * .7, b);
        float e = max(l.x, max(l.y, l.z));
        gl_FragColor = vec4(soak(mix(mix(low, high, t.x * .8), cloud, max(e, step(.72, t.x) * .8)), wp, .4), mix(.62, 1., e));
      }`,
  })
