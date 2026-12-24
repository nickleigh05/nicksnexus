import * as THREE from 'three'
import { Cut } from './cut'
import { edgeMaterial, impactMaterial, shardMaterial, toonMaterial } from './shaders'
import type { V3 } from './view'

// What earlier fights left behind: blades driven into the towers, broken glass, old slashes.
// Everything is laid out on a face: x and y along the wall, z out of it.

type Weapon = 'cleaver' | 'katana'

const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** A flat plate cut from an outline, with its drawn edges. */
function plate(points: [number, number][], thick: number, tone: number) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false })
  return drawn(g.translate(0, 0, -thick / 2), tone)
}
function drawn(g: THREE.BufferGeometry, tone: number, angle = 30) {
  const m = new THREE.Mesh(g, toonMaterial(tone))
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, angle), edgeMaterial()))
  return m
}
const rod = (r: number, y0: number, y1: number, tone: number, r1 = r) =>
  drawn(new THREE.CylinderGeometry(r1, r, y1 - y0, 8).translate(0, (y0 + y1) / 2, 0), tone, 50)

/** Both stand point down along +y, with the point just below y = 0. */
function forge(kind: Weapon) {
  const g = new THREE.Group()
  if (kind === 'cleaver') {
    g.add(
      plate(
        [
          [-0.75, -1],
          [0.35, -1],
          [0.5, 1.7],
          [0.42, 1.85],
          [0.52, 2],
          [0.56, 3.6],
          [0.44, 3.75],
          [0.55, 3.95],
          [0.5, 5.6],
          [0.2, 6.1],
          [-0.75, 6.1],
        ],
        0.2,
        0,
      ),
      // the ground edge, chipped in two places
      plate(
        [
          [0.35, -1],
          [0.72, -1],
          [0.86, 1.6],
          [0.5, 1.85],
          [0.88, 2.1],
          [0.9, 3.5],
          [0.52, 3.75],
          [0.89, 4],
          [0.8, 5.3],
          [0.5, 5.6],
        ],
        0.09,
        1,
      ),
      plate(
        [
          [-0.85, 6.05],
          [0.3, 6.05],
          [0.18, 6.4],
          [-0.72, 6.4],
        ],
        0.42,
        1,
      ),
    )
    const grip = new THREE.Group()
    grip.add(rod(0.19, 6.4, 8.6, 2))
    for (let i = 0; i < 6; i++) grip.add(rod(0.23, 6.55 + i * 0.36, 6.68 + i * 0.36, 2))
    // loose end of the wrapping
    grip.add(
      plate(
        [
          [0, 8.5],
          [0.5, 8.75],
          [1.2, 8.5],
          [1.9, 8.8],
          [2.5, 8.45],
          [2.45, 8.2],
          [1.85, 8.5],
          [1.2, 8.22],
          [0.5, 8.45],
          [0, 8.25],
        ],
        0.04,
        2,
      ),
    )
    grip.position.x = -0.27
    g.add(grip)
  } else {
    const back: [number, number][] = []
    const mid: [number, number][] = []
    const front: [number, number][] = []
    for (let i = 0; i <= 12; i++) {
      const y = -1 + i * 0.55
      const bow = -0.02 * (y - 2.3) ** 2
      back.push([bow - 0.17, y])
      mid.push([bow + 0.07, y])
      front.push([bow + 0.19, y])
    }
    g.add(plate([...back, ...[...mid].reverse()], 0.12, 0))
    g.add(plate([...mid, ...[...front].reverse()], 0.05, 1))
    const hilt = new THREE.Group()
    hilt.add(
      drawn(new THREE.BoxGeometry(1.05, 0.13, 0.6).translate(0, 5.65, 0), 1),
      rod(0.14, 5.7, 7.7, 0),
      rod(0.17, 7.6, 7.8, 1),
    )
    for (let i = 0; i < 5; i++) hilt.add(rod(0.165, 5.95 + i * 0.34, 6.07 + i * 0.34, 2))
    // a broken length of chain
    for (let i = 0; i < 7; i++) {
      const link = drawn(new THREE.TorusGeometry(0.13, 0.035, 4, 8), 1, 80)
      link.position.set(0.1 + i * 0.2, 7.85 - 0.012 * i * i * 4, 0)
      link.rotation.set(i % 2 ? Math.PI / 2 : 0, 0, 0)
      hilt.add(link)
    }
    hilt.position.x = -0.22
    g.add(hilt)
  }
  return g
}

/** Glass broken outward from one point, some of it still hanging in the air. */
export function impact(x: number, y: number, radius: number, seed: number) {
  const g = new THREE.Group()
  const star = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    impactMaterial(radius, seed),
  )
  star.position.set(x, y, 0.15)
  star.renderOrder = 4
  g.add(star)

  const rnd = random(seed * 977 + 13)
  const pos: number[] = []
  const mid: number[] = []
  const tint: number[] = []
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2
    const r = radius * (0.15 + rnd() * 0.95)
    const c = [x + Math.cos(a) * r, y + Math.sin(a) * r, 0.4 + rnd() * rnd() * radius * 1.3]
    const size = 0.09 + rnd() * rnd() * 0.42
    const turn = new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)
    const t = rnd()
    for (let k = 0; k < 3; k++) {
      const b = (k / 3) * Math.PI * 2 + rnd() * 1.3
      const p = new THREE.Vector3(Math.cos(b), Math.sin(b) * 0.6, 0)
        .multiplyScalar(size)
        .applyEuler(turn)
      pos.push(p.x, p.y, p.z)
      mid.push(c[0], c[1], c[2])
      tint.push(t, k === 0 ? 1 : 0, k === 1 ? 1 : 0)
    }
  }
  const s = new THREE.BufferGeometry()
  s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  s.setAttribute('mid', new THREE.Float32BufferAttribute(mid, 3))
  s.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3))
  const shards = new THREE.Mesh(s, shardMaterial())
  shards.frustumCulled = false
  shards.renderOrder = 4
  g.add(shards)
  return g
}

/** A weapon stuck in the wall. "lean" is the direction the handle points. */
export function embedded(kind: Weapon, x: number, y: number, lean: V3, size: number, seed: number) {
  const g = impact(x, y, (kind === 'cleaver' ? 2.5 : 1.8) * size, seed)
  const w = forge(kind)
  const up = new THREE.Vector3(...lean).normalize()
  // turn the flat of the blade toward whoever is looking at the wall
  const flat = new THREE.Vector3(0, 0, 1).addScaledVector(up, -up.z).normalize()
  w.applyMatrix4(
    new THREE.Matrix4()
      .makeBasis(new THREE.Vector3().crossVectors(up, flat), up, flat)
      .scale(new THREE.Vector3(size, size, size))
      .setPosition(x, y, 0),
  )
  g.add(w)
  return g
}

/** An old slash, bent a little so it reads as a swing. */
export function slash(x0: number, y0: number, x1: number, y1: number, bend = 0.1) {
  const cut = new Cut([x0, y0])
  for (let i = 1; i <= 14; i++) {
    const t = i / 14
    const b = Math.sin(t * Math.PI) * bend
    cut.move([x0 + (x1 - x0) * t - (y1 - y0) * b, y0 + (y1 - y0) * t + (x1 - x0) * b])
  }
  cut.build(true)
  cut.mesh.material.uniforms.age.value = 1
  cut.mesh.renderOrder = 3
  return cut.holder
}
