import * as THREE from 'three'

export type Rgb = readonly [number, number, number]

interface Particle {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  size: number
  grow: number
  life: number
  span: number
  gravity: number
  drag: number
  color: Rgb
  alpha: number
}

export interface Burst {
  x: number
  y: number
  z: number
  count: number
  speed: number
  lift: number
  size: number
  grow?: number
  span: number
  gravity?: number
  drag?: number
  color: Rgb
  alpha?: number
  spread?: number
}

const POINT_VERTEX = /* glsl */ `
attribute vec4 aTint;
attribute float aSize;
uniform float uScale;
varying vec4 vTint;
void main() {
  vTint = aTint;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uScale / -mv.z, 0.0, 420.0);
  gl_Position = projectionMatrix * mv;
}`

const POINT_FRAGMENT = /* glsl */ `
varying vec4 vTint;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0) discard;
  float a = pow(1.0 - d, 1.6) * vTint.a;
  gl_FragColor = vec4(vTint.rgb, a);
}`

class ParticlePool {
  readonly points: THREE.Points
  private readonly live: Particle[] = []
  private readonly position: THREE.BufferAttribute
  private readonly tint: THREE.BufferAttribute
  private readonly size: THREE.BufferAttribute
  readonly scale = { value: 900 }

  constructor(private readonly max: number, additive: boolean) {
    const g = new THREE.BufferGeometry()
    this.position = new THREE.BufferAttribute(new Float32Array(max * 3), 3)
    this.tint = new THREE.BufferAttribute(new Float32Array(max * 4), 4)
    this.size = new THREE.BufferAttribute(new Float32Array(max), 1)
    g.setAttribute('position', this.position)
    g.setAttribute('aTint', this.tint)
    g.setAttribute('aSize', this.size)
    const material = new THREE.ShaderMaterial({
      vertexShader: POINT_VERTEX, fragmentShader: POINT_FRAGMENT, uniforms: { uScale: this.scale },
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    })
    this.points = new THREE.Points(g, material)
    this.points.frustumCulled = false
    this.points.renderOrder = additive ? 6 : 5
  }

  emit(b: Burst): void {
    for (let i = 0; i < b.count && this.live.length < this.max; i++) {
      const a = Math.random() * Math.PI * 2
      const s = b.speed * (0.35 + Math.random() * 0.85)
      const spread = b.spread ?? 0.1
      this.live.push({
        x: b.x + (Math.random() - 0.5) * spread, y: b.y + (Math.random() - 0.5) * spread, z: b.z + (Math.random() - 0.5) * spread,
        vx: Math.cos(a) * s, vy: b.lift * (0.4 + Math.random() * 0.9), vz: Math.sin(a) * s,
        size: b.size * (0.6 + Math.random() * 0.8), grow: b.grow ?? 0, life: 0, span: b.span * (0.65 + Math.random() * 0.7),
        gravity: b.gravity ?? 0, drag: b.drag ?? 1.5, color: b.color, alpha: b.alpha ?? 1,
      })
    }
  }

  update(dt: number): void {
    let n = 0
    for (const p of this.live) {
      p.life += dt
      if (p.life >= p.span) continue
      const damp = Math.exp(-p.drag * dt)
      p.vx *= damp
      p.vz *= damp
      p.vy = p.vy * damp - p.gravity * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      const k = p.life / p.span
      this.position.setXYZ(n, p.x, p.y, p.z)
      this.tint.setXYZW(n, p.color[0], p.color[1], p.color[2], p.alpha * (1 - k) * Math.min(1, k * 10 + 0.3))
      this.size.setX(n, p.size + p.grow * k)
      this.live[n++] = p
    }
    this.live.length = n
    this.points.geometry.setDrawRange(0, n)
    this.position.needsUpdate = true
    this.tint.needsUpdate = true
    this.size.needsUpdate = true
  }
}

const RING_VERTEX = /* glsl */ `
attribute vec4 iRing;
attribute vec4 iTint;
varying vec2 vP;
varying vec4 vRing;
varying vec4 vTint;
void main() {
  vP = position.xy;
  vRing = iRing;
  vTint = iTint;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`

const RING_FRAGMENT = /* glsl */ `
varying vec2 vP;
varying vec4 vRing;
varying vec4 vTint;
void main() {
  float d = length(vP);
  float w = max(fwidth(d), 0.002);
  float band = smoothstep(vRing.x - w * 1.5, vRing.x + w, d) * (1.0 - smoothstep(1.0 - w * 2.0, 1.0, d));
  float a = atan(vP.y, vP.x);
  float dash = vRing.y > 0.5 ? step(0.32, fract(a / 6.28318 * vRing.y + vRing.z)) : 1.0;
  float fill = (1.0 - smoothstep(0.98, 1.0, d)) * vRing.w;
  gl_FragColor = vec4(vTint.rgb, max(band * dash, fill) * vTint.a);
}`

export class RingBatch {
  readonly mesh: THREE.InstancedMesh
  private readonly ring: THREE.InstancedBufferAttribute
  private readonly tint: THREE.InstancedBufferAttribute
  private count = 0
  private readonly m = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))

  constructor(private readonly max: number) {
    const g = new THREE.PlaneGeometry(2, 2)
    this.ring = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4)
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4)
    g.setAttribute('iRing', this.ring)
    g.setAttribute('iTint', this.tint)
    const material = new THREE.ShaderMaterial({ vertexShader: RING_VERTEX, fragmentShader: RING_FRAGMENT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
    this.mesh = new THREE.InstancedMesh(g, material, max)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4
  }

  begin(): void {
    this.count = 0
  }

  add(x: number, y: number, z: number, radius: number, thickness: number, color: Rgb, alpha: number, dashes = 0, phase = 0, fill = 0): void {
    if (this.count >= this.max) return
    const i = this.count++
    this.m.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(radius, radius, 1))
    this.mesh.setMatrixAt(i, this.m)
    this.ring.setXYZW(i, Math.max(0, 1 - thickness / radius), dashes, phase, fill)
    this.tint.setXYZW(i, color[0], color[1], color[2], alpha)
  }

  end(): void {
    this.mesh.count = this.count
    this.mesh.visible = this.count > 0
    this.mesh.instanceMatrix.needsUpdate = true
    this.ring.needsUpdate = true
    this.tint.needsUpdate = true
  }
}

const UP = new THREE.Vector3(0, 1, 0)

export class StreakBatch {
  readonly mesh: THREE.InstancedMesh
  private count = 0
  private readonly from = new THREE.Vector3()
  private readonly to = new THREE.Vector3()
  private readonly q = new THREE.Quaternion()
  private readonly m = new THREE.Matrix4()
  private readonly c = new THREE.Color()

  constructor(private readonly max: number) {
    const g = new THREE.OctahedronGeometry(1, 0)
    const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    this.mesh = new THREE.InstancedMesh(g, material, max)
    this.mesh.setColorAt(0, this.c)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 7
  }

  begin(): void {
    this.count = 0
  }

  add(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, width: number, color: Rgb, power: number): void {
    if (this.count >= this.max) return
    this.from.set(x0, y0, z0)
    this.to.set(x1, y1, z1)
    const dir = this.to.clone().sub(this.from)
    const length = dir.length()
    if (length < 0.001) return
    const i = this.count++
    this.q.setFromUnitVectors(UP, dir.divideScalar(length))
    this.m.compose(this.from.add(this.to).multiplyScalar(0.5), this.q, new THREE.Vector3(width, length / 2, width))
    this.mesh.setMatrixAt(i, this.m)
    this.mesh.setColorAt(i, this.c.setRGB(color[0] * power, color[1] * power, color[2] * power))
  }

  end(): void {
    this.mesh.count = this.count
    this.mesh.visible = this.count > 0
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
}

interface Shock {
  x: number
  y: number
  z: number
  from: number
  to: number
  t: number
  span: number
  color: Rgb
  thickness: number
}

interface Beam {
  points: readonly [number, number, number, number, number, number]
  t: number
  span: number
  width: number
  color: Rgb
}

export class Effects {
  readonly group = new THREE.Group()
  readonly glow = new ParticlePool(3600, true)
  readonly smoke = new ParticlePool(1400, false)
  readonly rings = new RingBatch(700)
  readonly streaks = new StreakBatch(900)
  private shocks: Shock[] = []
  private beams: Beam[] = []

  constructor() {
    this.group.add(this.smoke.points, this.glow.points, this.rings.mesh, this.streaks.mesh)
  }

  setScale(pixelHeight: number, fov: number): void {
    const scale = pixelHeight / (2 * Math.tan((fov * Math.PI) / 360))
    this.glow.scale.value = scale
    this.smoke.scale.value = scale
  }

  shock(x: number, y: number, z: number, from: number, to: number, span: number, color: Rgb, thickness = 0.12): void {
    this.shocks.push({ x, y, z, from, to, t: 0, span, color, thickness })
  }

  beam(points: Beam['points'], span: number, width: number, color: Rgb): void {
    this.beams.push({ points, t: 0, span, width, color })
  }

  begin(): void {
    this.rings.begin()
    this.streaks.begin()
  }

  end(dt: number): void {
    for (const s of this.shocks) {
      s.t += dt
      const k = Math.min(1, s.t / s.span)
      const ease = 1 - (1 - k) * (1 - k)
      this.rings.add(s.x, s.y, s.z, s.from + (s.to - s.from) * ease, s.thickness * (1 + k), s.color, (1 - k) * 0.9)
    }
    this.shocks = this.shocks.filter((s) => s.t < s.span)
    for (const b of this.beams) {
      b.t += dt
      const k = Math.max(0, 1 - b.t / b.span)
      this.streaks.add(...b.points, b.width * (0.4 + k * 0.6), b.color, 2.4 * k)
    }
    this.beams = this.beams.filter((b) => b.t < b.span)
    this.rings.end()
    this.streaks.end()
    this.glow.update(dt)
    this.smoke.update(dt)
  }
}
