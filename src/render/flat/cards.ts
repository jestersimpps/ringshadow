import * as THREE from 'three'
import type { Lanterns } from '@render/flat/lanterns'
import type { Atlas } from '@render/flat/atlas'

export interface Card {
  order: number
  x: number
  y: number
  z: number
  spin: number
  left: number
  low: number
  wide: number
  tall: number
  page: number
  u: number
  v: number
  du: number
  dv: number
  tint: readonly [number, number, number]
  flash: number
  glow: number
  fade: number
  additive: number
  tone: number
  lift: number
  highlight?: boolean
  projected?: boolean
  bendX: number
  bendZ: number
  figure: boolean
}

const FLOATS = 26

const VERTEX = /* glsl */ `
attribute vec4 aSeat; attribute vec4 aCard; attribute vec4 aRect; attribute vec4 aTint; attribute vec4 aFx; attribute vec4 aMore; attribute vec2 aBend;
uniform sampler2D uLamps; uniform float uSize;
uniform float uPage; uniform vec3 uRise; uniform vec3 uBack;
varying vec3 vAt; varying vec3 vTint; varying vec4 vFx; varying float vTone;
varying float vFigure; varying vec4 vLight;
void main() {
  vec2 corner = position.xy + 0.5;
  vec2 p = aCard.xy + aCard.zw * corner;
  float c = cos(aSeat.w); float s = sin(aSeat.w);
  p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  if (aMore.w > 0.5) p.y *= uBack.y;
  vAt = vec3((aRect.xy + aRect.zw * vec2(corner.x, 1.0 - corner.y)) / uPage, aTint.w);
  vTint = aTint.rgb; vFx = aFx; vTone = aMore.x;
  vFigure = aMore.z;
  vLight = vec4(0.0);
  if (vFigure > 0.5) {
    vec2 sampleAt = aSeat.xz + vec2(p.x, -p.y * uBack.y);
    vLight = texture2D(uLamps, sampleAt / uSize);
  }
  if (aTint.w < 0.0) vAt.xy = corner - 0.5;
  gl_Position = projectionMatrix * viewMatrix * vec4(aSeat.xyz + vec3(p.x, 0.0, 0.0) + uRise * p.y + vec3(aBend.x, 0.0, aBend.y) * p.y + uBack * aMore.y, 1.0);
}`

const FRAGMENT = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray uColour; uniform sampler2DArray uMarks;
varying vec3 vAt; varying vec3 vTint; varying vec4 vFx; varying float vTone;
varying float vFigure; varying vec4 vLight;
void main() {
  // The fixture is painted into the unit. Add only diffuse light, with
  // zero source alpha so the sprite underneath remains fully visible.
  if (vAt.z < 0.0) {
    float falloff = max(0.0, 1.0 - 4.0 * dot(vAt.xy, vAt.xy));
    gl_FragColor = vec4(vTint * (falloff * falloff * falloff * vFx.z), 0.0);
    return;
  }
  if (vTone < 0.0) {
    float a = texture(uColour, vAt, 2.0).a * vFx.z * 0.86;
    gl_FragColor = vec4(vec3(0.017, 0.025, 0.065) * a, a);
    return;
  }
  vec4 paint = texture(uColour, vAt);
  // Sample just inside the silhouette, in screen pixels at any zoom.
  vec2 dx = dFdx(vAt.xy), dy = dFdy(vAt.xy);
  float alpha = max(paint.a - 0.03, 0.0) * 1.031 * vFx.z;
  if (alpha < 0.01) discard;
  vec2 marks = texture(uMarks, vAt).rg;
  float value = dot(paint.rgb, vec3(0.3, 0.5, 0.2));
  vec3 lit = mix(paint.rgb, vTint * (0.08 + value * 1.25), marks.r) * vTone;
  if (vFigure > 0.5) {
    float rim = max(0.0, paint.a - textureGrad(uColour, vec3(vAt.xy + 0.85 * (dx + dy), vAt.z), dx, dy).a);
    float warm = smoothstep(0.16, 0.76, value);
    vec3 bounce = vLight.r * vec3(1.,.51,.10) + vLight.g * vec3(.02,.78,1.) + vLight.b * vec3(.95,.12,.58);
    lit += min(bounce, vec3(1.1)) * (.072 + .25 * lit) * min(vTone, 1.0);
    lit *= mix(vec3(0.73, 0.82, 1.02), vec3(1.18, 1.01, 0.85), warm);
    lit += vec3(0.35, 0.54, 0.78) * rim * vTone * 0.55;
    if (vFigure > 1.5) {
      float edge = min(textureGrad(uColour, vec3(vAt.xy - dx - dy, vAt.z), dx, dy).a,
                       textureGrad(uColour, vec3(vAt.xy + dx - dy, vAt.z), dx, dy).a);
      lit += mix(vec3(1.0), vTint, 0.6) * max(rim, paint.a - edge) * 0.78;
    }
  }
  lit += paint.rgb * marks.g * vFx.y * 1.35;
  lit += (paint.rgb * 0.9 + 0.10) * vFx.x;
  gl_FragColor = vec4(lit * alpha, alpha * (1.0 - vFx.w));
}`

export class CardBatch {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>
  count = 0
  private readonly rows: Float32Array
  private readonly keys: Float32Array
  private readonly order: Uint32Array
  private readonly buffer: THREE.InstancedInterleavedBuffer

  constructor(atlas: Atlas, pitch: number, readonly lamps: Lanterns, private readonly capacity = 6000) {
    this.rows = new Float32Array(capacity * FLOATS)
    this.keys = new Float32Array(capacity)
    this.order = new Uint32Array(capacity)
    this.buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(capacity * FLOATS), FLOATS, 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer
    const plane = new THREE.PlaneGeometry(1, 1)
    const g = new THREE.InstancedBufferGeometry()
    g.index = plane.index
    g.setAttribute('position', plane.getAttribute('position'))
    ;['aSeat', 'aCard', 'aRect', 'aTint', 'aFx', 'aMore'].forEach((name, i) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4)))
    g.setAttribute('aBend', new THREE.InterleavedBufferAttribute(this.buffer, 2, 24))
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uLamps: { value: lamps.texture }, uSize: { value: lamps.size },
        uColour: { value: atlas.colour }, uMarks: { value: atlas.marks }, uPage: { value: atlas.pageSize },
        uRise: { value: new THREE.Vector3(0, Math.cos(pitch), -Math.sin(pitch)) }, uBack: { value: new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)) },
      },
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 2
  }

  begin(): void {
    this.count = 0
  }

  add(c: Card): void {
    if (this.count >= this.capacity) return
    const { rows } = this
    const i = this.count++
    let at = i * FLOATS
    this.keys[i] = c.order
    rows[at++] = c.x
    rows[at++] = c.y
    rows[at++] = c.z
    rows[at++] = c.spin
    rows[at++] = c.left
    rows[at++] = c.low
    rows[at++] = c.wide
    rows[at++] = c.tall
    rows[at++] = c.u
    rows[at++] = c.v
    rows[at++] = c.du
    rows[at++] = c.dv
    rows[at++] = c.tint[0]
    rows[at++] = c.tint[1]
    rows[at++] = c.tint[2]
    rows[at++] = c.page
    rows[at++] = c.flash
    rows[at++] = c.glow
    rows[at++] = c.fade
    rows[at++] = c.additive
    rows[at++] = c.tone
    rows[at++] = c.lift
    rows[at++] = c.figure ? (c.highlight ? 2 : 1) : 0
    rows[at++] = c.projected ? 1 : 0
    rows[at++] = c.bendX
    rows[at] = c.bendZ
  }

  end(): void {
    const { keys, rows, count } = this
    const order = this.order.subarray(0, count)
    for (let i = 0; i < count; i++) order[i] = i
    order.sort((a, b) => (keys[a] as number) - (keys[b] as number))
    const out = this.buffer.array as Float32Array
    for (let i = 0; i < count; i++) {
      const from = (order[i] as number) * FLOATS
      // Avoid creating a temporary typed-array view for every sorted sprite.
      const to = i * FLOATS
      for (let k = 0; k < FLOATS; k++) out[to + k] = rows[from + k]
    }
    this.buffer.clearUpdateRanges()
    this.buffer.addUpdateRange(0, count * FLOATS)
    this.buffer.needsUpdate = true
    this.mesh.geometry.instanceCount = count
    this.mesh.visible = count > 0
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
