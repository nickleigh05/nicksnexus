import * as THREE from 'three'
import { City } from './city'
import { Cutting } from './cut'
import { picture, pictures } from './pictures'
import { route } from './route'
import { bankai, bankaiStorm, day, dayStorm, shared, skyMaterial } from './shaders'
import { DRY, SWORD, frameOf, places } from './stops'
import { FOV, H, U, W, calm, distance, resize, type Pose, type Stop } from './view'
import { Sword, Weather } from './weather'

/** scroll distance between two buildings, in screens */
const LEAP = 0.85
/** how long the view holds on a building, in screens; the opening tips forward right away */
const HOLD = 0.6
/** seconds on the page before it starts to rain, and until it is pouring */
const RAIN = [40, 70]

const root = document.documentElement
const canvas = document.querySelector<HTMLCanvasElement>('#world')!
const sections = [...document.querySelectorAll<HTMLElement>('.stop')]
const bar = [...document.querySelectorAll<HTMLElement>('[data-for]')]
const reach = document.querySelector<HTMLButtonElement>('[data-sword]')!
const awake = document.querySelector<HTMLButtonElement>('[data-black-sword]')!
const toggles = [...document.querySelectorAll<HTMLButtonElement>('[data-bankai]'), awake]
const { clamp, lerp, smoothstep, smootherstep } = THREE.MathUtils

function windowsOf(id: string) {
  const p = picture(id)
  const map = new THREE.CanvasTexture(p.el)
  map.magFilter = THREE.NearestFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  return {
    map,
    draw(t: number, night: boolean) {
      p.draw(t, night)
      map.needsUpdate = true
    },
  }
}
function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
  root.classList.add('standing')
  const scene = new THREE.Scene()
  const cam = new THREE.PerspectiveCamera(FOV, 1, 0.2, 900)

  const skyMat = skyMaterial()
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat)
  sky.frustumCulled = false
  sky.renderOrder = -1
  scene.add(sky)

  const stops: Stop[] = sections.map((s) => ({
    id: s.id,
    panel: s.firstElementChild as HTMLElement,
    face: places[s.id] ? frameOf(places[s.id]) : new THREE.Matrix4(),
    w: 0,
    h: 0,
    spare: 0,
    open: places[s.id]?.runs === 'open',
    from: 0,
    to: 0,
    lights: pictures[s.id] ? windowsOf(s.id) : undefined,
  }))

  const weather = new Weather(matchMedia('(max-width: 820px)').matches)
  const sword = new Sword()
  const { facing, between, poseAt, locate } = route(stops)
  const city = new City(stops, { facing, poseAt })
  scene.add(city.group, weather.group, sword.group)

  function measure() {
    resize(root.clientWidth, innerHeight)
    renderer.setSize(W, H, false)
    cam.aspect = W / H
    stops.forEach((s, i) => {
      s.w = s.panel.offsetWidth
      s.h = s.panel.offsetHeight
      s.spare = i && !s.open ? Math.max(0, s.h - (H - 168)) : 0
      const hold = i ? HOLD : 0
      const last = i === stops.length - 1
      sections[i].style.height = `${H * (hold + (last ? 1 : LEAP)) + s.spare}px`
    })
    stops.forEach((s, i) => {
      s.from = sections[i].getBoundingClientRect().top + scrollY
      s.to = s.from + (i ? HOLD : 0) * H + s.spare
    })
    city.build()
    stops.forEach((s) => s.lights?.draw(2, root.classList.contains('bankai')))
    at = locate(scrollY).s
    // draw everything once now, so nothing has to be prepared in the middle of a leap
    const all = [city.near, city.far, weather.group, ...weather.group.children, sword.group]
    const shown = all.map((o) => o.visible)
    all.forEach((o) => (o.visible = true))
    renderer.render(scene, cam)
    all.forEach((o, i) => (o.visible = shown[i]))
    wake()
  }

  let at = 0
  let active = -1
  let jumping = false
  document
    .querySelectorAll('a[href^="#"]')
    .forEach((a) => a.addEventListener('click', () => (jumping = true)))
  let flight: { from: Pose; t: number } | null = null
  const now_: Pose = { pos: new THREE.Vector3(), rot: new THREE.Quaternion() }

  // ---- the weather
  /** seconds spent here, how dark it is, how high the water is */
  let stay = 0
  let gloom = 0
  let level = DRY
  let under = false
  /** what the sword has been told: stop the rain, start it, or nothing yet */
  let wish: 'dry' | 'rain' | null = null
  const along = (key: 'sea' | 'storm', none: number) => {
    const i = Math.min(Math.floor(at), stops.length - 1)
    const of = (k: number) => places[stops[Math.min(k, stops.length - 1)].id]?.[key] ?? none
    return lerp(of(i), of(i + 1), at - i)
  }
  function climate(dt: number) {
    stay += dt
    const storm = Math.max(smoothstep(stay, RAIN[0], RAIN[1]), along('storm', 0))
    const want = wish === 'dry' ? storm * 0.12 : wish === 'rain' ? 1 : storm
    const sea = along('sea', DRY)
    const quick = calm.matches || sea < -399 || level < -399
    gloom = calm.matches ? want : lerp(gloom, want, 1 - Math.exp(-1.6 * dt))
    level = quick ? sea : lerp(level, sea, 1 - Math.exp(-6 * dt))
    shared.gloom.value = gloom
    shared.level.value = level
    const lit =
      1 +
      0.12 * Math.sin(shared.time.value * 2.3) +
      (reach.matches(':hover, :focus-visible') ? 0.9 : 0)
    const flare = shared.flare
    flare.value = calm.matches ? 1 : lerp(flare.value, lit, 1 - Math.exp(-1.8 * dt))
    if (under !== cam.position.z < level) root.classList.toggle('under', (under = !under))
    weather.step(cam, dt, calm.matches || wish === 'dry' ? 0 : gloom, under && !calm.matches, H)
    // it changes places while you are looking down at the first building
    const { at: spot, size } = at < 1 ? SWORD.first : SWORD.later
    shared.sword.value.set(...spot)
    sword.group.position.set(...spot)
    sword.group.scale.setScalar(size)
    const leet = stops.findIndex((s) => s.id === 'leetcode')
    sword.group.visible = at < 1 || (at > leet && at < leet + 1.3 && !under)
    if (sword.group.visible) sword.step(cam, H)

    // real buttons follow both swords around the screen, so they can be clicked or tabbed to
    const half = new THREE.Vector3(0, 0, 4 * size)
    const c = sword.group.position
    const free = Math.abs(at - Math.round(at)) > 0.2 || at < 0.3
    follow(reach, c.clone().sub(half), c.clone().add(half), sword.group.visible && free)
    follow(awake, ...city.blackSword, at < 0.3)
  }
  /** lays a button over something in the scene that runs from one point to another */
  function follow(b: HTMLButtonElement, from: THREE.Vector3, to: THREE.Vector3, shown: boolean) {
    const [p, q] = [from, to].map((v) => v.clone().project(cam))
    const px = (v: number) => ((v + 1) / 2) * W
    const py = (v: number) => ((1 - v) / 2) * H
    const [x, y] = [px((p.x + q.x) / 2), py((p.y + q.y) / 2)]
    b.hidden = !(shown && p.z < 1 && q.z < 1 && x > 0 && x < W && y > 0 && y < H)
    if (b.hidden) return
    const tall = Math.abs(py(p.y) - py(q.y))
    b.style.width = `${Math.max(44, tall * 0.4, Math.abs(px(p.x) - px(q.x)))}px`
    b.style.height = `${Math.max(44, tall)}px`
    b.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`
  }
  reach.addEventListener('click', () => {
    wish = gloom > 0.4 && wish !== 'dry' ? 'dry' : 'rain'
    reach.setAttribute(
      'aria-label',
      wish === 'dry' ? 'Touch the sword to start the rain' : 'Touch the sword to stop the rain',
    )
    shared.flare.value = calm.matches ? 1 : 3.4
    wake()
  })

  function place(dt: number) {
    const goal = locate(scrollY)
    let moving = false
    let pose: Pose
    if (calm.matches) {
      at = Math.round(goal.s)
      pose = facing(at, goal.s === at ? goal.pan : 0)
    } else {
      // a jump from the menu flies straight there instead of visiting everything on the way
      const lag = Math.abs(goal.s - at)
      if (!flight && (lag > 4.5 || (jumping && lag > 1.2)))
        flight = { from: { pos: now_.pos.clone(), rot: now_.rot.clone() }, t: 0 }
      jumping = false
      if (flight) {
        flight.t = Math.min(1, flight.t + dt / 1.5)
        at = goal.s
        const to = poseAt(goal.s, goal.pan)
        const k = flight.from.pos.distanceTo(to.pos) * 0.3
        const up = new THREE.Vector3(0, 0, 0.25 * k)
        const back = new THREE.Vector3(0, 0, k).applyQuaternion(to.rot)
        pose = between(flight.from, to, up, back, smootherstep(flight.t, 0, 1))
        if (flight.t === 1) flight = null
        moving = true
      } else {
        // however hard you flick, each building still gets its moment on the way past
        const most = dt * Math.max(2.2, lag * 1.1)
        const next = at + clamp((goal.s - at) * (1 - Math.exp(-7 * dt)), -most, most)
        at = Math.abs(goal.s - next) < 0.0006 ? goal.s : next
        if (at !== goal.s) moving = true
        pose = poseAt(at, goal.pan)
      }
    }
    now_.pos.copy(pose.pos)
    now_.rot.copy(pose.rot)

    // the opening looks out at open sky; the rest of the city arrives while you look down
    city.far.visible = at > 0.5

    // the lens opens up in mid-air
    const off = flight ? Math.sin(flight.t * Math.PI) : Math.sin((at % 1) * Math.PI)
    const fov = FOV + 16 * (calm.matches || at < 1 ? 0 : off * off)
    cam.fov = fov
    cam.updateProjectionMatrix()
    cam.position.copy(pose.pos)
    cam.quaternion.copy(pose.rot)
    cam.updateMatrixWorld()
    skyMat.uniforms.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse)
    skyMat.uniforms.eye.value.copy(cam.position)

    // the text is ordinary HTML, put through the same camera so it stays on its building
    const D = distance(fov)
    const view = new THREE.Matrix4()
      .makeTranslation(0, 0, D)
      .multiply(new THREE.Matrix4().makeScale(U, -U, U))
      .multiply(cam.matrixWorldInverse)
    const px = new THREE.Matrix4().makeScale(1 / U, -1 / U, 1 / U)
    const eye = new THREE.Vector3()
    stops.forEach((s, i) => {
      const d = Math.abs(at - i)
      if (i === 0) {
        s.panel.style.opacity = String(1 - smoothstep(flight ? 1 : d, 0, 0.25))
        s.panel.classList.toggle('here', d < 0.3)
        return
      }
      eye.copy(cam.position).applyMatrix4(s.face.clone().invert())
      // the opening words are on the building from the start, just at your feet
      const seen =
        i === 1 && at < 1 && !flight
          ? 1
          : flight
            ? d < 0.5
              ? smoothstep(flight.t, 0.6, 0.95)
              : 0
            : 1 - smoothstep(d, 0.22, 0.6)
      const show = seen > 0 && eye.z > 0.5
      if (s.open) {
        const o = show ? smoothstep(seen, 0.4, 1) : 0
        s.panel.style.opacity = String(o)
        s.panel.classList.toggle('here', o > 0.5)
        return
      }
      s.panel.style.opacity = show ? String(seen) : '0'
      s.panel.classList.toggle('here', show && d < 0.35)
      if (!show) return
      const m = view.clone().multiply(s.face).multiply(px)
      const e = m.elements
      const square =
        Math.abs(e[0] - 1) + Math.abs(e[5] - 1) + Math.abs(e[8]) + Math.abs(e[9]) + Math.abs(e[1]) <
        0.0005
      s.panel.style.transform = square
        ? `translate(${e[12].toFixed(1)}px,${e[13].toFixed(1)}px)`
        : `perspective(${D}px) matrix3d(${e.map((v) => v.toFixed(6)).join()})`
    })

    const near = Math.round(at)
    if (near !== active) {
      active = near
      const id = stops[near].id
      bar.forEach((b) =>
        b.dataset.for!.split(' ').includes(id)
          ? b.setAttribute('aria-current', 'true')
          : b.removeAttribute('aria-current'),
      )
    }
    return moving
  }

  // Scrolling is never taken over. But if you come to rest in mid-air, drift on to a building.
  let touching = false
  let idle = 0
  let lastY = scrollY
  let heading = 1
  const settle = () => {
    if (calm.matches || touching || cutting.busy) return
    const { s } = locate(scrollY)
    const f = s % 1
    if (!f) return
    const i = Math.floor(s)
    // from the opening, any scroll at all is a yes
    const on = heading > 0 ? f > (i ? 0.18 : 0.02) : f > 0.82
    scrollTo({
      top: on ? stops[i + 1].from + H * 0.12 : stops[i].to - H * 0.12,
      behavior: 'smooth',
    })
  }
  // Checked twice: after a stall this timer is overdue and runs ahead of scrolling that is still
  // waiting in the queue, and that scrolling has to get its chance to cancel it.
  const rest = (ms: number) => {
    clearTimeout(idle)
    idle = window.setTimeout(() => (idle = window.setTimeout(settle, 140)), ms)
  }
  addEventListener(
    'scroll',
    () => {
      if (scrollY !== lastY) heading = scrollY > lastY ? 1 : -1
      lastY = scrollY
      rest(260)
      wake()
    },
    { passive: true },
  )
  // on a slow machine the page can lag behind the wheel, so the wheel counts as scrolling too
  addEventListener(
    'wheel',
    () => {
      rest(400)
    },
    { passive: true },
  )
  addEventListener('touchstart', () => (touching = true), { passive: true })
  addEventListener('touchend', () => {
    touching = false
    rest(260)
  })

  // tabbing to a link takes you to its building
  stops.forEach((s, i) =>
    s.panel.addEventListener('focusin', () => {
      if (Math.round(locate(scrollY).s) !== i) {
        jumping = true
        scrollTo(0, s.from + H * 0.1)
      }
    }),
  )

  // ---- theme
  let night = 0
  let painted = ''
  const tones = Object.keys(day).map((k) => ({
    k,
    of: [day, dayStorm, bankai, bankaiStorm].map((p) => new THREE.Color(p[k])),
    mix: new THREE.Color(),
  }))
  /** the palette for this much night and this much storm */
  const paint = () => {
    const now = `${night.toFixed(3)} ${gloom.toFixed(3)}`
    if (now === painted) return
    painted = now
    for (const { k, of, mix } of tones)
      shared[k].value
        .lerpColors(of[0], of[1], gloom)
        .lerp(mix.lerpColors(of[2], of[3], gloom), night)
  }
  const swap = () => {
    const on = root.classList.toggle('bankai')
    toggles.forEach((b) => b.setAttribute('aria-pressed', String(on)))
    stops.forEach((s) => s.lights?.draw(2, on))
    wake()
  }
  toggles.forEach((b) => b.addEventListener('click', swap))
  // the RGB widget's swatches change its picture right away, even when nothing else is moving
  document.querySelectorAll('[data-light]').forEach((b) =>
    b.addEventListener('click', () => {
      const s = stops.find((s) => s.id === 'rgb-widget')
      s?.lights?.draw(shared.time.value, root.classList.contains('bankai'))
      wake()
    }),
  )
  // or just say it
  let said = ''
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.key.length > 1) return
    said = (said + e.key.toLowerCase()).slice(-6)
    if (said === 'bankai') swap()
  })

  const cutting = new Cutting(scene, cam, stops, () => Math.round(at), wake)

  // ---- drawing
  // Full rate while you move. At rest the clouds and windows are drawn twelve times a second,
  // like the show, or thirty with rain or bubbles; with reduced motion nothing moves.
  let frame = 0
  let timer = 0
  let last = performance.now()
  let beat = 0
  function wake() {
    clearTimeout(timer)
    timer = 0
    if (!frame) frame = requestAnimationFrame(tick)
  }
  function tick(now: number) {
    frame = 0
    const dt = clamp((now - last) / 1000, 0, 0.2)
    last = now
    let busy = place(dt)
    if (!calm.matches) {
      shared.time.value += dt
      if (now - beat > 80) {
        beat = now
        for (const i of [Math.floor(at), Math.ceil(at), Math.ceil(at) + 1])
          stops[i]?.lights?.draw(shared.time.value, root.classList.contains('bankai'))
      }
    }
    const to = root.classList.contains('bankai') ? 1 : 0
    if (night !== to) {
      const step = calm.matches ? 1 : dt / 0.6
      night = clamp(night + clamp(to - night, -step, step), 0, 1)
      busy = true
    }
    climate(dt)
    paint()
    if (cutting.step(dt)) busy = true
    renderer.render(scene, cam)
    if (document.hidden) return
    if (busy || cutting.busy) wake()
    else if (!calm.matches)
      timer = window.setTimeout(
        wake,
        1000 / (under || (gloom > 0.02 && wish !== 'dry') || shared.flare.value > 1.2 ? 30 : 12),
      )
  }
  document.addEventListener('visibilitychange', () => !document.hidden && wake())

  let size = ''
  const resized = () => {
    const next = `${root.clientWidth}x${innerHeight}`
    // phones change height as the address bar hides; rebuilding for that would stutter
    const [w, h] = size.split('x').map(Number)
    if (
      size &&
      w === root.clientWidth &&
      matchMedia('(pointer: coarse)').matches &&
      Math.abs(h - innerHeight) < 140
    )
      return
    if (next === size) return
    size = next
    measure()
  }
  addEventListener('resize', resized)
  resized()
  document.fonts.ready.then(() => {
    measure()
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView()
  })
}

try {
  start()
} catch (err) {
  // no WebGL: the page still reads as a plain document
  console.warn('Scene unavailable:', err)
  root.classList.remove('standing')
  root.classList.add('flat')
}
