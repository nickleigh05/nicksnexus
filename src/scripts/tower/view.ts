import * as THREE from 'three'

// What the camera, the city and the page all have to agree on.

export const FOV = 50

/** size of the window, in CSS px */
export let W = 0
export let H = 0
/**
 * CSS pixels in one world unit when you stand square to a building, so text laid out by the browser
 * and windows built here match. It follows the height of the window: the screen is always nine
 * units tall, and the city is framed the same way on every one.
 */
export let U = 100

export function resize(w: number, h: number) {
  W = w
  H = h
  U = h / 9
}

/** how far back, in px, the camera stands for the window to be life size */
export const distance = (fov: number) => H / 2 / Math.tan((fov / 2) * (Math.PI / 180))

export const calm = matchMedia('(prefers-reduced-motion: reduce)')

export type V3 = [number, number, number]

export interface Pose {
  pos: THREE.Vector3
  rot: THREE.Quaternion
}

export interface Stop {
  id: string
  panel: HTMLElement
  face: THREE.Matrix4
  /** size of the text block, in px */
  w: number
  h: number
  /** px of text that does not fit on screen, panned past while the view holds */
  spare: number
  /** nothing to read on a wall here: the view is the whole thing, and the text lies over it */
  open: boolean
  /** scroll positions between which the view holds still */
  from: number
  to: number
  lights?: { map: THREE.Texture; draw: (t: number, night: boolean) => void }
}
