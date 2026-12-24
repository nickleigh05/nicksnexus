import * as THREE from 'three'
import { bubbleMaterial, rainMaterial, sparkMaterial, swordMaterial } from './shaders'

const seeds = (n: number, size: number) => {
  let s = 77
  const a = new Float32Array(n * size)
  for (let i = 0; i < a.length; i++) a[i] = (s = (s * 16807) % 2147483647) / 2147483647
  return new THREE.InstancedBufferAttribute(a, size)
}
const points = (n: number, mat: THREE.Material) => {
  const g = new THREE.BufferGeometry()
  const a = seeds(n, 3).array as Float32Array
  g.setAttribute('position', new THREE.BufferAttribute(a, 3))
  const p = new THREE.Points(g, mat)
  p.frustumCulled = false
  return p
}

/** Rain above the water and bubbles below it. Both fill a box that follows the camera. */
export class Weather {
  group = new THREE.Group()
  private rainMat = rainMaterial()
  private bubbleMat = bubbleMaterial()
  private rain: THREE.Mesh
  private bubbles: THREE.Points
  private fall = new THREE.Vector3(0, 0, -1)

  constructor(small: boolean) {
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3),
    )
    g.setIndex([0, 1, 2, 2, 1, 3])
    g.setAttribute('seed', seeds(small ? 1200 : 2800, 3))
    g.instanceCount = small ? 1200 : 2800
    this.rain = new THREE.Mesh(g, this.rainMat)
    this.rain.frustumCulled = false
    this.rain.renderOrder = 2
    this.bubbles = points(small ? 90 : 170, this.bubbleMat)
    this.bubbles.renderOrder = 2
    this.group.add(this.rain, this.bubbles)
  }

  /** Rain falls toward the bottom of the view: every building has its own down. */
  step(cam: THREE.Camera, dt: number, amount: number, under: boolean, height: number) {
    this.rain.visible = amount > 0.02 && !under
    this.bubbles.visible = under
    const down = new THREE.Vector3(0.07, -1, 0).applyQuaternion(cam.quaternion).normalize()
    this.fall.lerp(down, 1 - Math.exp(-4 * dt)).normalize()
    const r = this.rainMat.uniforms
    r.amount.value = amount
    r.fall.value.copy(this.fall)
    r.drift.value.addScaledVector(this.fall, dt * 34)
    const b = this.bubbleMat.uniforms
    b.drift.value.z += dt * 2.4
    b.height.value = height
    for (const u of [r, b])
      u.drift.value.set(
        u.drift.value.x % u.box.value.x,
        u.drift.value.y % u.box.value.y,
        u.drift.value.z % u.box.value.z,
      )
  }
}

/** A sword of blue light hanging in the air. */
export class Sword {
  group = new THREE.Group()
  private mat = swordMaterial()
  private sparkMat = sparkMaterial()
  private blade = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), this.mat)

  constructor() {
    const sparks = points(90, this.sparkMat)
    this.blade.renderOrder = 3
    sparks.renderOrder = 3
    this.group.add(this.blade, sparks)
  }

  step(cam: THREE.Camera, height: number) {
    const d = cam.position.clone().sub(this.group.position)
    this.blade.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(
        new THREE.Vector3(-d.y, d.x, 0).normalize(),
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(d.x, d.y, 0).normalize(),
      ),
    )
    this.sparkMat.uniforms.height.value = height * this.group.scale.x
  }
}
