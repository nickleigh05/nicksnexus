import * as THREE from 'three'
import { blackSword, damage } from './damage'
import { WEEKS, gridOf } from './pictures'
import type { Route } from './route'
import {
  frameMaterial,
  glassMaterial,
  haloMaterial,
  pictureMaterial,
  towerMaterial,
} from './shaders'
import { DAY, FLOOR, SWORD, WEEK, places } from './stops'
import { H, U, W, type Stop, type V3 } from './view'

const { clamp } = THREE.MathUtils
const cube = new THREE.BoxGeometry()
const pane = new THREE.PlaneGeometry()
const mats = {
  frame: frameMaterial(),
  glass: glassMaterial(false),
  panel: glassMaterial(true),
  tower: towerMaterial(),
}

/** Every building, laid out around the camera's route so that nothing is ever in the way. */
export class City {
  group = new THREE.Group()
  near = new THREE.Group()
  /** the part of the city that would crowd the sky in the opening view */
  far = new THREE.Group()
  /** the black sword by the entrance, from the glass to the end of the handle */
  readonly blackSword = [new THREE.Vector3(), new THREE.Vector3()] as const

  constructor(
    private stops: Stop[],
    private route: Pick<Route, 'facing' | 'poseAt'>,
  ) {
    this.group.add(this.near, this.far)
  }

  private groupOf(s: Stop) {
    return this.stops.indexOf(s) < 4 ? this.near : this.far
  }

  private clear() {
    for (const group of [this.near, this.far]) {
      group.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose()
        else if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
          o.material.dispose()
          o.geometry.dispose()
        }
      })
      group.clear()
    }
  }

  /** Everything is sized to the window, so this runs again whenever that changes. */
  build() {
    const { stops } = this
    const { facing, poseAt } = this.route
    this.clear()
    const newLists = () => ({
      frame: [] as THREE.Matrix4[],
      glass: [] as THREE.Matrix4[],
      panel: [] as THREE.Matrix4[],
      tower: [] as THREE.Matrix4[],
    })
    const near = newLists()
    const distant = newLists()
    let lists = near
    const solids: THREE.Box3[] = []

    type Box = [x: number, y: number, z: number, w: number, h: number, d: number]
    const put = (list: THREE.Matrix4[], face: THREE.Matrix4, [x, y, z, w, h, d]: Box) => {
      const m = new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z).premultiply(face)
      list.push(m)
      return m
    }
    const solid = (face: THREE.Matrix4, b: Box) => {
      const m = put(lists.tower, face, b)
      solids.push(
        new THREE.Box3(
          new THREE.Vector3(-0.5, -0.5, -0.5),
          new THREE.Vector3(0.5, 0.5, 0.5),
        ).applyMatrix4(m),
      )
    }

    const bay = clamp(W / 6 / U, 1.7, 3)
    const pier = 0.32
    const slab = 0.18
    /** a rectangle of ordinary windows */
    const windows = (face: THREE.Matrix4, x0: number, x1: number, y0: number, y1: number) => {
      if (x1 - x0 < 0.3 || y1 - y0 < 0.3) return
      const nx = Math.max(1, Math.round((x1 - x0) / bay))
      const ny = Math.max(1, Math.round((y1 - y0) / (bay * 0.62)))
      const cw = (x1 - x0) / nx
      const ch = (y1 - y0) / ny
      for (let i = 0; i <= nx; i++)
        put(lists.frame, face, [x0 + i * cw, (y0 + y1) / 2, -0.06, pier, y1 - y0, 0.36])
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i < nx; i++)
          put(lists.frame, face, [x0 + (i + 0.5) * cw, y0 + j * ch, -0.1, cw - pier, slab, 0.2])
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++)
          put(lists.glass, face, [
            x0 + (i + 0.5) * cw,
            y0 + (j + 0.5) * ch,
            -0.15,
            cw - pier,
            ch - slab,
            1,
          ])
    }

    // the camera keeps to the streets; everything below checks that it leaves them clear
    const path: THREE.Vector3[] = []
    const sight: THREE.Vector3[] = []
    for (let s = 0; s <= stops.length - 1; s += 0.04) path.push(poseAt(s).pos)
    stops.forEach((s, i) => {
      const a = new THREE.Vector3().setFromMatrixPosition(s.face)
      path.push(a)
      if (!s.open) {
        // nothing may stand between you and the sign, or right beside it
        if (!i) return
        const eye = facing(i).pos
        const hx = Math.min(s.w / U / 2 + 1.5, W / U / 2)
        const hy = Math.min(s.h / U / 2 + 1, 4.5)
        for (const x of [-1, -0.5, 0, 0.5, 1])
          for (const y of [-1, 0, 1])
            for (let k = 0.08; k < 0.96; k += 0.09)
              sight.push(new THREE.Vector3(x * hx, y * hy, 0).applyMatrix4(s.face).lerp(eye, k))
        return
      }
      // keep the whole view open, not just the middle of it
      const eye = facing(i).pos
      const half = s.id === 'github' ? (WEEKS * WEEK) / 2 : 4
      for (const y of [-half, -half / 2, 0, half / 2, half])
        for (let k = 0.15; k < 1; k += 0.14)
          path.push(eye.clone().lerp(new THREE.Vector3(a.x, a.y + y, a.z), k))
    })
    // the sword stays in view on the way from leetcode to nicksnexus
    const leet = stops.findIndex((s) => s.id === 'leetcode')
    for (const f of [0.45, 0.6, 0.75, 0.9])
      for (let k = 0.1; k <= 1; k += 0.06)
        for (const drop of [-16, 0, 12])
          sight.push(
            new THREE.Vector3(...SWORD.later.at)
              .add(new THREE.Vector3(0, 0, drop))
              .lerp(poseAt(leet + f).pos, 1 - k),
          )
    const box = new THREE.Box3()
    const blocks = (b: THREE.Box3, gap: number) => {
      box.copy(b).expandByScalar(gap)
      if (path.some((p) => box.containsPoint(p))) return true
      box.copy(b).expandByScalar(1.2)
      return sight.some((p) => box.containsPoint(p))
    }
    const world = new THREE.Matrix4()
    /** a block that runs from its roof all the way to the city floor */
    const tower = (x0: number, x1: number, z0: number, z1: number, roof: number, end = FLOOR) => {
      const b: Box = [(x0 + x1) / 2, (roof + end) / 2, (z0 + z1) / 2, x1 - x0, end - roof, z1 - z0]
      if (end - roof > 1) solid(world, b)
    }
    const boxOf = (x0: number, x1: number, z0: number, z1: number, y0: number, y1 = FLOOR) =>
      new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1))

    // the building you start on steps out as it goes down, as they all do
    const ground = new THREE.Matrix4()
    const gw = Math.max(9, W / 2 / U + 2 * bay)
    solid(ground, [0, 14, -8.4, gw * 2 + 0.3, 76.2, 16])
    solid(ground, [gw * 0.3, 55, -7, gw, 6, 9])
    solid(ground, [-gw * 0.45, 60, -5, 0.3, 16, 0.3])
    tower(-gw - 1.2, gw + 1.2, -20, -0.8, 52)
    tower(-gw - 7, -gw - 0.4, -17, -4, 18)
    tower(gw + 0.4, gw + 9, -19, -6, 34)

    stops.forEach((s, index) => {
      const place = places[s.id]
      if (!place || s.open) return
      lists = index < 4 ? near : distant
      const w = s.w / U
      const h = s.h / U
      // leave sky around the building, so it reads as one and not as more wall
      const under = place.runs === 'underfoot'
      const across = place.runs === 'across'
      const back = place.runs === 'back'
      const LONG = 46
      const e = s.face.elements
      // which way along the face leads down to the city floor
      const d = Math.sign(across ? e[1] : e[5]) || 1
      const fw = under
        ? gw * 2
        : across
          ? LONG
          : Math.max(w + 0.5, Math.min(w + 2 * bay, (W / U) * 0.93))
      const fh = place.runs === 'upright' ? LONG : h + clamp((H / U - h) * 0.55, 0.5, 2.4)
      // the roof stops just short of the edge of the screen, so there is sky beside the sign
      const cx = across ? d * (fw / 2 - w / 2 - Math.min(1.4, (W / U - w) * 0.32)) : 0
      const cy =
        place.runs === 'upright' ? d * (fh / 2 - h / 2 - clamp((H / U - h) * 0.3, 0.4, 1.4)) : 0
      const l = cx - fw / 2
      const r = cx + fw / 2
      const b = under ? -24 - place.at[1] : cy - fh / 2
      const t = under ? 52 - place.at[1] : cy + fh / 2
      windows(s.face, l, -w / 2, -h / 2, h / 2)
      windows(s.face, w / 2, r, -h / 2, h / 2)
      windows(s.face, l, r, h / 2, t)
      windows(s.face, l, r, b, -h / 2)
      if (!under) {
        const deep = back ? Math.min(LONG, FLOOR - place.at[1]) : 11
        solid(s.face, [cx, cy, -0.36 - deep / 2, fw + 0.34, fh + 0.2, deep])
        // where the detailed part ends, a broader block carries on down to the floor
        const m = new THREE.Box3(
          new THREE.Vector3(l, b, back ? 0 : -11),
          new THREE.Vector3(r, t, -0.36),
        ).applyMatrix4(s.face)
        const roof = back ? place.at[1] : m.min.y
        tower(
          m.min.x - 1.1,
          m.max.x + 1.1,
          m.min.z - 1.1,
          m.max.z + 1.1,
          roof + (back ? deep : LONG),
        )
        // and its neighbours share a wall with it
        const [ox, oz] = [-e[8], -e[10]]
        const wings = back
          ? [
              [m.min.x - 7, m.min.x - 0.3, m.min.z - 2, m.max.z - 2, roof + 7],
              [m.max.x + 0.3, m.max.x + 9, m.min.z - 5, m.max.z - 1, roof + 15],
            ]
          : ox
            ? [
                [
                  ox > 0 ? m.max.x : m.min.x - 9,
                  ox > 0 ? m.max.x + 9 : m.min.x,
                  m.min.z - 4,
                  m.max.z + 1.6,
                  roof + 6,
                ],
                [m.min.x + 2, m.max.x - 1, m.min.z - 8, m.min.z - 0.2, roof + 20],
              ]
            : [
                [
                  m.min.x - 4,
                  m.max.x + 1.5,
                  oz > 0 ? m.max.z : m.min.z - 9,
                  oz > 0 ? m.max.z + 9 : m.min.z,
                  roof + 6,
                ],
                [m.max.x + 0.2, m.max.x + 8, m.min.z + 2, m.max.z - 1, roof + 20],
              ]
        for (const [x0, x1, z0, z1, y] of wings)
          if (y < FLOOR - 4 && !blocks(boxOf(x0, x1, z0, z1, y), 2.5)) tower(x0, x1, z0, z1, y)
      }
      // rooftop plant and a mast
      if (across) {
        solid(s.face, [l + (d < 0 ? fw + 1.1 : -1.1), -fh * 0.12, -5, 2.2, fh * 0.55, 6])
        solid(s.face, [l + (d < 0 ? fw + 5 : -5), fh * 0.22, -4, 10, 0.16, 0.16])
      } else if (back) {
        solid(s.face, [fw * 0.32, fh / 2 + 0.7, -5, fw * 0.24, 1.4, 5])
        solid(s.face, [-fw * 0.3, fh / 2 + 2.4, -4, 0.14, 4.8, 0.14])
      }

      // frame, then the text pane, then the lit picture beside it
      for (const e of [-1, 1]) {
        put(lists.frame, s.face, [(e * w) / 2, 0, -0.04, pier, h, 0.4])
        put(lists.frame, s.face, [0, (e * h) / 2, -0.04, w + pier, pier * 0.8, 0.4])
      }
      put(lists.panel, s.face, [0, 0, 0, w, h, 1])
      const el = s.panel.querySelector<HTMLElement>('.screen')
      if (el && s.lights) {
        const sw = el.offsetWidth / U
        const sh = el.offsetHeight / U
        const x = el.offsetLeft / U - w / 2 + sw / 2
        const y = h / 2 - el.offsetTop / U - sh / 2
        this.light(s, s.face, [x, y, 0.02], sw, sh, 1.6)
      }
    })

    damage(stops, (s) => this.groupOf(s))
    const { at, lean } = blackSword()
    const [glass, handle] = this.blackSword
    glass.set(...at, 0).applyMatrix4(stops[1].face)
    handle
      .set(...lean)
      .setLength(7.6)
      .add(new THREE.Vector3(...at, 0))
      .applyMatrix4(stops[1].face)

    // the GitHub tower: no sign, the windows themselves are the contribution graph
    const hub = stops.find((s) => s.id === 'github')
    if (hub?.lights) {
      lists = distant
      const [x, , z] = places.github.at
      const long = WEEKS * WEEK
      const wide = 7 * DAY
      tower(x - wide / 2 - 0.5, x + wide / 2 + 0.5, z - 13, z - 0.3, FLOOR - long - 0.5)
      tower(x - 2.4, x + 1.4, z - 9, z - 4, FLOOR - long - 3.4, FLOOR - long)
      tower(x + 3, x + 3.2, z - 6, z - 5.8, FLOOR - long - 11, FLOOR - long)
      // the newest week is the top floor
      const face = new THREE.Matrix4()
        .makeBasis(
          new THREE.Vector3(0, -1, 0),
          new THREE.Vector3(1, 0, 0),
          new THREE.Vector3(0, 0, 1),
        )
        .setPosition(x, FLOOR - long / 2, z)
      this.light(hub, face, [0, 0, 0], long, wide, 7)
      for (let i = 0; i <= WEEKS; i++)
        put(lists.frame, face, [i * WEEK - long / 2, 0, 0.1, 0.2, wide + 0.9, 0.4])
      for (let j = 0; j <= 7; j++)
        put(lists.frame, face, [0, j * DAY - wide / 2, 0.02, long, 0.26, 0.4])
    }

    // the rest of the city, at every height, all of it standing on the same floor
    let seed = 41
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const route = Math.floor((stops.length - 1) / 0.04)
    const standAt = (x: number, z: number, w: number, d: number, roof: number, gap: number) => {
      const b = boxOf(x - w / 2, x + w / 2, z - d / 2, z + d / 2, roof)
      if (solids.some((o) => o.intersectsBox(b)) || blocks(b, gap)) return false
      // leave the sky open over the first view
      lists = z + d / 2 > -14 && Math.abs(x) < 75 ? distant : near
      tower(b.min.x, b.max.x, b.min.z, b.max.z, roof)
      return true
    }
    for (let i = 0, made = 0; i < 1500 && made < 48; i++) {
      const home = path[Math.floor(rnd() * route)]
      const a = rnd() * Math.PI * 2
      const spread = 24 + rnd() * 84
      const x = home.x + Math.cos(a) * spread
      const z = home.z + Math.sin(a) * spread * 0.85
      const w = 9 + rnd() * 12
      const deep = 9 + rnd() * 12
      const roof = home.y - 20 + rnd() * 70
      if (roof > FLOOR - 30 || !standAt(x, z, w, deep, roof, 14)) continue
      made++
      // most of them have a lower block built against one side
      const lower = roof + 8 + rnd() * 26
      const side = rnd() < 0.5 ? -1 : 1
      if (rnd() < 0.75 && lower < FLOOR - 20) {
        const w2 = 6 + rnd() * 7
        standAt(x + side * (w / 2 + w2 / 2 + 0.05), z - deep * 0.12, w2, deep * 0.7, lower, 12)
      }
    }

    // walkways across the streets
    const tall = solids.filter((b) => b.max.y > FLOOR - 1 && b.max.x - b.min.x > 5)
    let walks = 0
    for (let i = 0; i < tall.length; i++)
      for (let j = i + 1; j < tall.length && walks < 46; j++) {
        const [a, b] = [tall[i], tall[j]]
        for (const [u, v] of [
          ['x', 'z'],
          ['z', 'x'],
        ] as const) {
          const u0 = Math.min(a.max[u], b.max[u])
          const u1 = Math.max(a.min[u], b.min[u])
          const v0 = Math.max(a.min[v], b.min[v])
          const v1 = Math.min(a.max[v], b.max[v])
          if (u1 - u0 < 3 || u1 - u0 > 26 || v1 - v0 < 3) continue
          const y = Math.max(a.min.y, b.min.y) + 7 + rnd() * 34
          if (y > FLOOR - 12) continue
          const mid = (v0 + v1) / 2
          const bridge = new THREE.Box3()
          bridge.min[u] = u0
          bridge.max[u] = u1
          bridge.min[v] = mid - 1.1
          bridge.max[v] = mid + 1.1
          bridge.min.y = y
          bridge.max.y = y + 2.6
          if (
            blocks(bridge, 7) ||
            solids.some((o) => o !== a && o !== b && o.intersectsBox(bridge))
          )
            continue
          lists = bridge.max.z > -14 && Math.abs(bridge.min.x) < 75 ? distant : near
          const c = bridge.getCenter(new THREE.Vector3())
          const n = bridge.getSize(new THREE.Vector3())
          put(lists.tower, world, [c.x, c.y, c.z, n.x, n.y, n.z])
          walks++
        }
      }

    // the city floor, with low blocks along its streets
    lists = distant
    put(lists.frame, world, [-60, FLOOR + 1, -10, 460, 2, 460])
    for (let i = 0; i < 260; i++) {
      const x = -210 + rnd() * 240
      const z = -140 + rnd() * 190
      standAt(x, z, 5 + rnd() * 9, 5 + rnd() * 9, FLOOR - 2 - rnd() * rnd() * 24, 5)
    }

    for (const [group, set] of [
      [this.near, near],
      [this.far, distant],
    ] as const)
      for (const [k, list] of Object.entries(set)) {
        const flat = k === 'glass' || k === 'panel'
        const mesh = new THREE.InstancedMesh(
          flat ? pane : cube,
          mats[k as keyof typeof mats],
          list.length,
        )
        list.forEach((m, i) => mesh.setMatrixAt(i, m))
        mesh.frustumCulled = false
        group.add(mesh)
      }
  }

  /** lit windows on a face, and the glow around them */
  private light(s: Stop, face: THREE.Matrix4, at: V3, w: number, h: number, pad: number) {
    const map = s.lights!.map
    const [nx, ny] = gridOf(s.id)
    const g = new THREE.Group()
    g.applyMatrix4(face)
    const lit = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pictureMaterial(map, nx, ny))
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(w + pad * 2, h + pad * 2),
      haloMaterial(map, w, h, pad),
    )
    lit.position.set(...at)
    halo.position.set(at[0], at[1], at[2] + 0.35)
    halo.renderOrder = 1
    g.add(lit, halo)
    this.groupOf(s).add(g)
  }
}
