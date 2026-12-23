import * as THREE from 'three'
import type { AnimContext, Bone, Channel, Leg, ModelInfo } from '@render/models/types'

const DUTY = 0.56

const local = new THREE.Matrix4()
const inverse = new THREE.Matrix4()
const spinQuat = new THREE.Quaternion()
const euler = new THREE.Euler()
const unit = new THREE.Vector3(1, 1, 1)
const scale = new THREE.Vector3()
const shift = new THREE.Vector3()
const hip = new THREE.Vector3()
const knee = new THREE.Vector3()
const foot = new THREE.Vector3()
const target = new THREE.Vector3()
const reach = new THREE.Vector3()
const pole = new THREE.Vector3()
const bent = new THREE.Vector3()
const from = new THREE.Vector3()
const to = new THREE.Vector3()

const signal = (c: Channel, a: AnimContext): number => {
  const speed = c.speed ?? 1
  const phase = c.phase ?? 0
  switch (c.src) {
    case 'idle': return Math.sin(a.time * speed + phase + a.seed)
    case 'walk': return Math.sin(a.stride * speed * Math.PI * 2 + phase) * a.moving
    case 'strike': return a.strike
    case 'work': return (0.5 + 0.5 * Math.sin(a.time * speed + phase + a.seed)) * a.work
    case 'spin': return (a.time + a.seed) * speed * a.power
    case 'roll': return a.stride * speed
    case 'cargo': return 1
  }
}

const place = (out: THREE.Matrix4, pivot: THREE.Vector3, at: THREE.Vector3, q: THREE.Quaternion, s: THREE.Vector3): void => {
  out.compose(at, q, s)
  from.copy(pivot).negate()
  out.multiply(inverse.makeTranslation(from.x, from.y, from.z))
}

export class Rig {
  readonly world: THREE.Matrix4[]
  private readonly legBones = new Set<number>()
  private readonly pivots: THREE.Vector3[]
  private readonly cadence: number

  constructor(readonly info: ModelInfo) {
    this.world = info.bones.map(() => new THREE.Matrix4())
    this.pivots = info.bones.map((b) => new THREE.Vector3(...b.pivot))
    for (const l of info.legs) for (let k = 0; k < 3; k++) this.legBones.add(l.upper + k)
    const longest = Math.max(0.0001, ...info.legs.map((l) => l.stride))
    this.cadence = info.legs.length ? DUTY / longest : 1
  }

  pose(a: AnimContext): readonly THREE.Matrix4[] {
    const cycle: AnimContext = { ...a, stride: a.stride * this.cadence }
    this.info.bones.forEach((bone, i) => {
      if (!this.legBones.has(i)) this.poseBone(bone, i, bone.channels.some((c) => c.src === 'roll') ? a : cycle)
    })
    for (const leg of this.info.legs) this.poseLeg(leg, cycle)
    this.info.bones.forEach((bone, i) => {
      if (!this.legBones.has(i) && this.legBones.has(bone.parent)) this.poseBone(bone, i, cycle)
    })
    return this.world
  }

  private poseBone(bone: Bone, i: number, a: AnimContext): void {
    const pivot = this.pivots[i] as THREE.Vector3
    let [rx, ry, rz] = [0, 0, 0]
    let size = 1
    shift.copy(pivot)
    for (const c of bone.channels) {
      const s = signal(c, a)
      if (c.src === 'cargo') size *= Math.max(0.0001, a.cargo)
      if (c.rot) {
        rx += c.rot[0] * s
        ry += c.rot[1] * s
        rz += c.rot[2] * s
      }
      if (c.move) shift.set(shift.x + c.move[0] * s, shift.y + c.move[1] * s, shift.z + c.move[2] * s)
    }
    const out = this.world[i] as THREE.Matrix4
    place(out, pivot, shift, spinQuat.setFromEuler(euler.set(rx, ry, rz, 'YZX')), scale.setScalar(size))
    if (bone.parent >= 0) out.premultiply(this.world[bone.parent] as THREE.Matrix4)
  }

  private poseLeg(leg: Leg, a: AnimContext): void {
    const { upper } = leg
    const parent = (this.info.bones[upper] as Bone).parent
    const parentWorld = parent >= 0 ? (this.world[parent] as THREE.Matrix4) : null
    hip.copy(this.pivots[upper] as THREE.Vector3)
    knee.copy(this.pivots[upper + 1] as THREE.Vector3)
    foot.copy(this.pivots[upper + 2] as THREE.Vector3)
    const phase = (((a.stride + leg.phase) % 1) + 1) % 1
    const planted = phase < DUTY
    const swing = planted ? 0 : (phase - DUTY) / (1 - DUTY)
    const along = planted ? 0.5 - phase / DUTY : -0.5 + swing * swing * (3 - 2 * swing)
    const raise = Math.sin(swing * Math.PI) * leg.lift * a.moving
    target.set(foot.x + along * leg.stride * a.moving, foot.y + raise, foot.z)
    if (a.collapse > 0) target.lerp(shift.set(hip.x + (foot.x - hip.x) * 0.45, hip.y - (hip.y - foot.y) * 0.25, hip.z + (foot.z - hip.z) * 0.6), a.collapse)
    if (parentWorld) target.applyMatrix4(local.copy(parentWorld).invert())
    const upperLength = from.copy(knee).sub(hip).length()
    const lowerLength = from.copy(foot).sub(knee).length()
    reach.copy(target).sub(hip)
    const span = Math.min(Math.max(reach.length(), Math.abs(upperLength - lowerLength) + 0.001), upperLength + lowerLength - 0.0005)
    reach.normalize()
    pole.copy(knee).sub(hip)
    pole.addScaledVector(reach, -pole.dot(reach))
    if (pole.lengthSq() < 1e-8) pole.set(1, 0, 0)
    pole.normalize()
    const near = (upperLength * upperLength - lowerLength * lowerLength + span * span) / (2 * span)
    const out = Math.sqrt(Math.max(0, upperLength * upperLength - near * near))
    bent.copy(hip).addScaledVector(reach, near).addScaledVector(pole, out)
    target.copy(hip).addScaledVector(reach, span)

    const spin = (a0: THREE.Vector3, a1: THREE.Vector3, b0: THREE.Vector3, b1: THREE.Vector3): THREE.Quaternion =>
      spinQuat.setFromUnitVectors(from.copy(a1).sub(a0).normalize(), to.copy(b1).sub(b0).normalize())
    const [w0, w1, w2] = [this.world[upper], this.world[upper + 1], this.world[upper + 2]] as [THREE.Matrix4, THREE.Matrix4, THREE.Matrix4]
    place(w0, hip, hip, spin(hip, knee, hip, bent), unit)
    place(w1, knee, bent, spin(knee, foot, bent, target), unit)
    const pitch = planted ? 0 : -Math.sin(swing * Math.PI) * 0.5 * a.moving
    place(w2, foot, target, spinQuat.setFromEuler(euler.set(0, 0, pitch, 'YZX')), unit)
    if (parentWorld) for (const w of [w0, w1, w2]) w.premultiply(parentWorld)
  }
}
