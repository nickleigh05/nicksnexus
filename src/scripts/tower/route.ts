import * as THREE from 'three'
import { WEEKS } from './pictures'
import { WEEK, places } from './stops'
import { FOV, H, U, W, distance, type Pose, type Stop } from './view'

/** how far the first view looks up along the building, in degrees */
const STAND = 83
const { clamp, smootherstep } = THREE.MathUtils

/** Where the camera is for any scroll position. Whole numbers are buildings, the rest is air. */
export function route(stops: Stop[]) {
  const standing = (tilt: number): Pose => {
    const p = (tilt * Math.PI) / 180
    const D = distance(FOV) / U
    const lift = 0.17 * D * Math.pow(tilt / STAND, 3)
    return {
      pos: new THREE.Vector3(0, -D * Math.sin(p), D * Math.cos(p) + lift),
      rot: new THREE.Quaternion().setFromEuler(new THREE.Euler(p, 0, 0)),
    }
  }
  /** square to a building, close enough to read it */
  const facing = (i: number, pan = 0): Pose => {
    if (i === 0) return standing(STAND)
    if (stops[i].open) return looking(i)
    const f = stops[i].face
    return {
      pos: new THREE.Vector3(0, pan / U, distance(FOV) / U).applyMatrix4(f),
      rot: new THREE.Quaternion().setFromRotationMatrix(f),
    }
  }
  /** far enough back to see a whole thing at once */
  const looking = (i: number): Pose => {
    const place = places[stops[i].id]
    const target = new THREE.Vector3(...place.at)
    const out = new THREE.Vector3(...place.out)
    const up = new THREE.Vector3(...place.up)
    const pos = target.clone()
    const tan = Math.tan((FOV / 2) * (Math.PI / 180))
    if (stops[i].id === 'github') {
      const long = WEEKS * WEEK + 12
      const tallScreen = W < H
      // the tower lies along the longer side of the screen
      if (tallScreen) up.set(0, -1, 0)
      const d = tallScreen
        ? (long * 1.06) / 2 / tan
        : Math.max(34, (long * 1.02) / 2 / tan / (W / H))
      pos.addScaledVector(out, d)
      if (tallScreen) pos.x -= d * 0.16
      else pos.add(new THREE.Vector3(d * 0.3, -d * 0.24, 0))
      target.addScaledVector(up, tallScreen ? -7 : -d * 0.05)
    } else pos.addScaledVector(out, 6.4 / tan)
    return {
      pos,
      rot: new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().lookAt(pos, target, up),
      ),
    }
  }
  const away = (i: number, k: number) => {
    const n = new THREE.Vector3(0, 0, 1)
    if (i === 0) n.set(0, 0.55, 0.6)
    else n.transformDirection(stops[i].face)
    return n.multiplyScalar(k)
  }
  /** pull off one building, swing through open air, settle onto the next */
  const between = (
    a: Pose,
    b: Pose,
    outA: THREE.Vector3,
    outB: THREE.Vector3,
    t: number,
    aim?: THREE.Vector3,
  ): Pose => {
    const pos = new THREE.CubicBezierCurve3(
      a.pos,
      a.pos.clone().add(outA),
      b.pos.clone().add(outB),
      b.pos,
    ).getPoint(t)
    const rot = a.rot.clone().slerp(b.rot, smootherstep(t, 0.04, 0.9))
    if (aim) {
      // keep the building you are heading for in view, whichever way you are turning
      const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(rot)
      const turn = new THREE.Quaternion().setFromUnitVectors(
        ahead,
        aim.clone().sub(pos).normalize(),
      )
      rot.premultiply(new THREE.Quaternion().slerp(turn, smootherstep(t, 0.12, 0.5)))
    }
    return { pos, rot }
  }
  const poseAt = (s: number, pan = 0): Pose => {
    const i = Math.min(Math.floor(s), stops.length - 1)
    const f = s - i
    const edge = (k: number, dir: 1 | -1) => (stops[k]?.spare ? (dir * stops[k].spare) / 2 : 0)
    if (f < 1e-4) return facing(i, pan)
    if (i === 0) {
      // the opening: tip forward off the horizon until the words underfoot are square to you
      const t = smootherstep(f, 0, 1)
      const p = standing(STAND * (1 - t))
      p.pos.y += t * (places.intro.at[1] + edge(1, 1) / U)
      return p
    }
    const a = facing(i, edge(i, -1))
    const b = facing(i + 1, edge(i + 1, 1))
    const k = a.pos.distanceTo(b.pos) * 0.42
    // aim at the point the camera will end up facing, so the last of the turn is seamless
    const aim = new THREE.Vector3(0, 0, -distance(FOV) / U).applyQuaternion(b.rot).add(b.pos)
    return between(a, b, away(i, k), away(i + 1, k), f, aim)
  }

  /** scroll position to place in the city: whole numbers are buildings */
  const locate = (y: number) => {
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i]
      if (y <= s.to || i === stops.length - 1) {
        const k = s.to > s.from ? clamp((y - s.from) / (s.to - s.from), 0, 1) : 0
        return { s: i, pan: (0.5 - k) * s.spare }
      }
      if (y < stops[i + 1].from) return { s: i + (y - s.to) / (stops[i + 1].from - s.to), pan: 0 }
    }
    return { s: 0, pan: 0 }
  }

  return { facing, between, poseAt, locate }
}
export type Route = ReturnType<typeof route>
