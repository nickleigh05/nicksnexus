import * as THREE from 'three'
import { embedded, impact, slash } from './scars'
import { places } from './stops'
import { H, U, W, type Stop, type V3 } from './view'

/** the sword by the entrance that wakes up when you touch it */
export const blackSword = (): { at: [number, number]; lean: V3 } => ({
  at: W < H ? [-2.9, 13] : [-8.6, 9.5],
  // on a phone it stands straighter, so the handle stays on screen
  lean: W < H ? [-0.06, 0.1, 0.9] : [-0.42, 0.1, 0.9],
})

/** Whatever happened here before you arrived: blades left in the walls, broken glass, long cuts. */
export function damage(stops: Stop[], groupOf: (s: Stop) => THREE.Group) {
  const hurt = (id: string, ...marks: THREE.Object3D[]) => {
    const s = stops.find((s) => s.id === id)
    if (!s) return
    const g = new THREE.Group()
    g.applyMatrix4(s.face)
    g.add(...marks)
    groupOf(s).add(g)
  }
  /** a point on a stop's wall, measured from the edge of its sign toward the city floor */
  const beyond = (id: string, along: number, aside: number): [number, number] => {
    const s = stops.find((s) => s.id === id)!
    const e = s.face.elements
    return places[id].runs === 'across'
      ? [Math.sign(e[1]) * (s.w / U / 2 + along), aside]
      : [aside, Math.sign(e[5]) * (s.h / U / 2 + along)]
  }
  const scar = (id: string, a: [number, number], b: [number, number], bend?: number) =>
    slash(...beyond(id, ...a), ...beyond(id, ...b), bend)
  const iw = stops[1].w / U / 2
  const ih = stops[1].h / U / 2
  const narrow = W < H
  const black = blackSword()
  hurt(
    'intro',
    embedded('cleaver', narrow ? 3 : 8.4, narrow ? 17 : 13.5, [0.34, 0.12, 0.93], 1.05, 3),
    embedded('katana', ...black.at, black.lean, 0.95, 8),
    impact(-iw - 0.7, -ih - 1.5, 1.35, 21),
    impact(narrow ? 1.5 : 4.5, 24, 2.6, 34),
    impact(-4, 34, 3, 35),
    slash(iw * 0.3, -ih - 1.9, iw + 2.2, -ih - 0.55, 0.05),
    slash(-11, 14, -3.5, 19, 0.12),
    slash(-2, 27, 9, 21.5, -0.08),
    slash(2, 40, 11, 33, 0.1),
  )
  hurt(
    'cloud-collar',
    embedded('katana', ...beyond('cloud-collar', 4.4, 0.6), [0.62, 0.2, 0.75], 0.9, 5),
    impact(...beyond('cloud-collar', 13, -0.8), 2.4, 6),
    scar('cloud-collar', [8, 2.8], [18, -2.4]),
    scar('cloud-collar', [20, -2.6], [27, 2.6], -0.1),
  )
  hurt(
    'syntax-search',
    impact(...beyond('syntax-search', 5, -0.6), 2.3, 11),
    scar('syntax-search', [2, 2.6], [11, -2.2], 0.08),
    embedded('cleaver', ...beyond('syntax-search', 17, 0), [-0.5, 0.5, 0.7], 0.85, 12),
  )
  hurt(
    'mma-machine',
    embedded('cleaver', ...beyond('mma-machine', 4.6, -2.6), [-0.35, -0.6, 0.7], 0.9, 15),
    scar('mma-machine', [1, 1.5], [8, 5.6], 0.1),
    impact(...beyond('mma-machine', 12, 2.6), 2.4, 16),
  )
  hurt(
    'zen-browser',
    embedded('katana', ...beyond('zen-browser', 4, 3.6), [0.5, 0.5, 0.7], 0.95, 18),
    scar('zen-browser', [1.4, -5.8], [6.4, 1], -0.08),
    impact(...beyond('zen-browser', 11, -2.6), 2.6, 19),
  )
  hurt(
    'nnfs',
    impact(...beyond('nnfs', 3, -3.4), 2, 23),
    scar('nnfs', [1.2, 5.6], [8, -1], 0.1),
    embedded('cleaver', ...beyond('nnfs', 13, 2), [0.4, 0.5, 0.75], 0.9, 24),
  )
  hurt(
    'leetcode',
    embedded('cleaver', ...beyond('leetcode', 6, 0.4), [-0.6, 0.35, 0.7], 0.85, 27),
    scar('leetcode', [11, 2.6], [21, -2.4], 0.08),
  )
  hurt(
    'skills',
    embedded('katana', ...beyond('skills', 4.2, -3.6), [-0.5, -0.45, 0.72], 0.95, 29),
    scar('skills', [1.2, 0.4], [6.5, 6], 0.1),
    impact(...beyond('skills', 12, 2.4), 2.6, 30),
  )
  hurt(
    'off-the-clock',
    embedded('cleaver', ...beyond('off-the-clock', 6.5, 0.2), [-0.62, 0.3, 0.7], 0.85, 31),
    impact(...beyond('off-the-clock', 16, -0.6), 2.4, 32),
  )
}
