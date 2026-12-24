import * as THREE from 'three'
import type { V3 } from './view'

export interface Place {
  /** middle of the face you read, or the thing you look at */
  at: V3
  /** which way that face looks */
  out: V3
  /** which way is up once you land there */
  up: V3
  /**
   * How the tower runs behind the face: along it sideways, along it upright, or straight back.
   * An "open" place has no sign on it; you look at the thing itself.
   */
  runs: 'across' | 'upright' | 'back' | 'underfoot' | 'open'
  /** how high the water has risen by the time you get here */
  sea?: number
  /** how bad the weather is at least, 0 to 1 */
  storm?: number
}

/** Every tower stands on this floor, y = FLOOR. You start near the roofs and work your way down. */
export const FLOOR = 479
/** before the flood */
export const DRY = -5000
/** the GitHub tower: one floor a week, seven windows a floor */
export const WEEK = 1.3
export const DAY = 1.5

/** The sword hangs in the sky: over the horizon when you arrive, then over the flood. */
export const SWORD = {
  first: { at: [0, 200, 29] as V3, size: 4.4 },
  later: { at: [-40, 392, 71] as V3, size: 4.2 },
}

// Towers lie along y with their roofs toward you and their feet on the city floor, so in the
// x, z plane this is a street plan: no two footprints may overlap, and the camera keeps to the
// streets. +z is overhead when you start.
export const places: Record<string, Place> = {
  // written on the building under your feet
  intro: { at: [0, -0.6, 0], out: [0, 0, 1], up: [0, 1, 0], runs: 'underfoot' },
  'cloud-collar': { at: [-17, 34, 10], out: [1, 0, 0], up: [0, 0, 1], runs: 'across' },
  'syntax-search': { at: [18, 62, 15], out: [-1, 0, 0], up: [0, 0, 1], runs: 'across' },
  'mma-machine': { at: [0, 100, 38], out: [0, 0, -1], up: [0, -1, 0], runs: 'upright' },
  'rgb-widget': { at: [6, 150, 16], out: [0, -1, 0], up: [0, 0, 1], runs: 'back' },
  'zen-browser': { at: [-46, 176, 10], out: [0, 0, 1], up: [0, 1, 0], runs: 'upright' },
  nnfs: {
    at: [-66, 212, 26],
    out: [1, 0, 0],
    up: [0, 1, 0],
    runs: 'upright',
    sea: -400,
    storm: 0.3,
  },
  leetcode: {
    at: [-14, 246, 30],
    out: [-1, 0, 0],
    up: [0, 0, 1],
    runs: 'across',
    sea: 19,
    storm: 0.7,
  },
  nicksnexus: {
    at: [-40, 300, 40],
    out: [0, -1, 0],
    up: [0, 0, 1],
    runs: 'back',
    sea: 32,
    storm: 0.9,
  },
  skills: {
    at: [-64, 326, 84],
    out: [0, 0, -1],
    up: [0, -1, 0],
    runs: 'upright',
    sea: 54,
    storm: 0.9,
  },
  // under the surface from here on
  'off-the-clock': {
    at: [-88, 372, 44],
    out: [-1, 0, 0],
    up: [0, 0, 1],
    runs: 'across',
    sea: 60,
    storm: 0.5,
  },
  github: {
    at: [-95, 444.5, -62],
    out: [0, 0, 1],
    up: [1, 0, 0],
    runs: 'open',
    sea: 64,
    storm: 0.5,
  },
  contact: {
    at: [-70, 466, -34],
    out: [0, -1, 0],
    up: [0, 0, 1],
    runs: 'back',
    sea: 64,
    storm: 0.5,
  },
}

/** Turns a place into a matrix whose x and y lie on the face and whose z points out of it. */
export function frameOf(p: Place) {
  const out = new THREE.Vector3(...p.out)
  const up = new THREE.Vector3(...p.up)
  const right = new THREE.Vector3().crossVectors(up, out)
  return new THREE.Matrix4().makeBasis(right, up, out).setPosition(...p.at)
}
