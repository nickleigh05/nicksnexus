import * as THREE from 'three'
import { H, W, calm, type Stop } from './view'
import { cutMaterial } from './shaders'

type P = [number, number]

/** A tapered strip along a path on the wall. */
function strip(pts: P[], width: (t: number) => number, pos: number[], st: number[]) {
  const n = pts.length
  const at = (i: number, side: number): P => {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(n - 1, i + 1)]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const w = width(i / (n - 1)) * side
    return [pts[i][0] - ((b[1] - a[1]) / l) * w, pts[i][1] + ((b[0] - a[0]) / l) * w]
  }
  for (let i = 0; i < n - 1; i++) {
    const quad: [number, number][] = [
      [i, 1],
      [i, -1],
      [i + 1, 1],
      [i + 1, 1],
      [i, -1],
      [i + 1, -1],
    ]
    for (const [k, s] of quad) {
      pos.push(...at(k, s), 0)
      st.push(k / (n - 1), s)
    }
  }
}

/** One sword stroke across the glass, with cracks running off it. */
export class Cut {
  mesh = new THREE.Mesh(new THREE.BufferGeometry(), cutMaterial())
  /** sits on the face that was cut */
  holder = new THREE.Group()
  length = 0
  private raw: P[] = []

  constructor(start: P) {
    this.raw.push(start)
    this.mesh.position.z = 0.16
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 5
    this.holder.add(this.mesh)
  }

  move(p: P) {
    const q = this.raw[this.raw.length - 1]
    const d = Math.hypot(p[0] - q[0], p[1] - q[1])
    if (d < 0.12) return
    this.length += d
    this.raw.push(p)
    this.build(false)
  }

  private path(): P[] {
    const c = new THREE.CatmullRomCurve3(
      this.raw.map(([x, y]) => new THREE.Vector3(x, y, 0)),
      false,
      'centripetal',
    )
    return c.getSpacedPoints(Math.min(120, 12 + this.raw.length * 3)).map((v) => [v.x, v.y])
  }

  build(cracks: boolean) {
    if (this.raw.length < 2) return
    const pts = this.path()
    const pos: number[] = []
    const st: number[] = []
    const w = Math.min(0.2, 0.05 + this.length * 0.022)
    strip(pts, (t) => w * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.98 + 0.01)), 0.7), pos, st)
    if (cracks) {
      const count = Math.min(16, 4 + Math.round(this.length * 1.4))
      for (let i = 0; i < count; i++) {
        const k = 2 + Math.floor(((i + Math.random()) / count) * (pts.length - 4))
        const [x, y] = pts[k]
        const along = Math.atan2(pts[k + 1][1] - y, pts[k + 1][0] - x)
        let a = along + (i % 2 ? 1 : -1) * (0.5 + Math.random() * 0.8)
        const branch: P[] = [[x, y]]
        const steps = 3 + Math.floor(Math.random() * 3)
        for (let s = 0; s < steps; s++) {
          const l = 0.12 + Math.random() * 0.34
          const last = branch[branch.length - 1]
          branch.push([last[0] + Math.cos(a) * l, last[1] + Math.sin(a) * l])
          a += (Math.random() - 0.5) * 1.3
        }
        strip(branch, (t) => 0.022 * (1 - t) + 0.003, pos, st)
      }
    }
    this.mesh.geometry.dispose()
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('st', new THREE.Float32BufferAttribute(st, 2))
    this.mesh.geometry = g
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.holder.removeFromParent()
  }
}

const mend = document.querySelector<HTMLButtonElement>('[data-mend]')!
/** a drag that starts on any of these is not a cut */
const words = 'a, button, p, h1, h2, dl, ul, nav, input, label, output, pre, figure'

/** Drag across bare glass to cut the building you are standing at. */
export class Cutting {
  private cuts: Cut[] = []
  private current: Cut | null = null
  private down: { e: PointerEvent; stop: number } | null = null
  private ray = new THREE.Raycaster()
  private plane = new THREE.Plane()
  private hit = new THREE.Vector3()

  constructor(
    private scene: THREE.Scene,
    private cam: THREE.Camera,
    private stops: Stop[],
    here: () => number,
    private wake: () => void,
  ) {
    addEventListener('pointerdown', (e) => {
      if (e.button || (e.target as Element).closest?.(words) || stops[here()].open) return
      this.down = { e, stop: here() }
    })
    // stops a drag that starts on bare glass from selecting text along the way
    addEventListener('mousedown', (e) => {
      if (this.down && e.target instanceof Element && !e.target.closest(words)) e.preventDefault()
    })
    addEventListener('pointermove', (e) => this.move(e))
    addEventListener('pointerup', () => this.finish())
    addEventListener('pointercancel', () => this.finish())
    mend.addEventListener('click', () => {
      this.cuts.splice(0).forEach((c) => c.dispose())
      mend.hidden = true
      wake()
    })
  }

  /** true while a cut is being drawn */
  get busy() {
    return !!this.current
  }

  /** lets finished cuts fall open; true while any still are */
  step(dt: number) {
    let moving = false
    for (const c of this.cuts) {
      const { age } = c.mesh.material.uniforms
      if (age.value >= 1) continue
      age.value = calm.matches ? 1 : Math.min(1, age.value + dt * 1.3)
      moving = true
    }
    return moving
  }

  /** where the pointer is on a building's wall */
  private point(e: PointerEvent, stop: number): [number, number] | null {
    const f = this.stops[stop].face
    const { ray, plane, hit, cam } = this
    plane.setFromNormalAndCoplanarPoint(
      new THREE.Vector3(0, 0, 1).transformDirection(f),
      new THREE.Vector3().setFromMatrixPosition(f),
    )
    ray.setFromCamera(new THREE.Vector2((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2), cam)
    if (!ray.ray.intersectPlane(plane, hit) || hit.distanceTo(cam.position) > 45) return null
    hit.applyMatrix4(f.clone().invert())
    return [hit.x, hit.y]
  }

  private move(e: PointerEvent) {
    const { down } = this
    if (!down || e.pointerId !== down.e.pointerId) return
    const p = this.point(e, down.stop)
    if (!p) return
    if (!this.current) {
      if (Math.hypot(e.clientX - down.e.clientX, e.clientY - down.e.clientY) < 8) return
      this.current = new Cut(this.point(down.e, down.stop) ?? p)
      this.current.holder.applyMatrix4(this.stops[down.stop].face)
      this.scene.add(this.current.holder)
    }
    this.current.move(p)
    this.wake()
  }

  private finish() {
    this.down = null
    const c = this.current
    if (!c) return
    this.current = null
    if (c.length < 0.3) return c.dispose()
    c.build(true)
    this.cuts.push(c)
    if (this.cuts.length > 40) this.cuts.shift()!.dispose()
    mend.hidden = false
    this.wake()
  }
}
