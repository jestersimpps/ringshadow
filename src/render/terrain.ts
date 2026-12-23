import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { heightAt, tileIndex, type GameMap } from '@sim/map'
import { Rng, valueNoise } from '@sim/rng'
import { art, type GroundArt } from '@render/art'
import { LEVEL, patchMaterial } from '@render/environment'
import { MAP_THEMES, type MapTheme } from '@render/palette'

const DETAIL = 3
const RIM = 14

const sharpen = (h: number): number => {
  const base = Math.floor(h)
  const f = h - base
  return base + THREE.MathUtils.smoothstep(f, 0.18, 0.82)
}

const TAPS: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0, 4], [0.7, 0, 2], [-0.7, 0, 2], [0, 0.7, 2], [0, -0.7, 2], [0.75, 0.75, 1], [-0.75, 0.75, 1], [0.75, -0.75, 1], [-0.75, -0.75, 1],
]
const TAP_WEIGHT = TAPS.reduce((sum, t) => sum + t[2], 0)

export class Ground {
  private readonly ramps: Float32Array

  constructor(readonly map: GameMap) {
    const { heights } = map
    this.ramps = new Float32Array(heights.length)
    for (let i = 0; i < heights.length; i++) {
      const h = heights[i] as number
      if (Math.abs(h - Math.round(h)) > 0.02 && h < 2.5) this.ramps[i] = 1
    }
  }

  heightAt(x: number, y: number): number {
    return heightAt(this.map, x, y) * LEVEL
  }

  visualHeight(x: number, y: number): number {
    const { map } = this
    const ripple = (valueNoise(x * 0.5, y * 0.5, 9) - 0.5) * 0.14
    const jag = map.built ? 0.12 : 0.9
    const wx = x + (valueNoise(x * 0.45, y * 0.45, 21) - 0.5) * jag
    const wy = y + (valueNoise(x * 0.45, y * 0.45, 22) - 0.5) * jag
    let h = 0
    let ramp = 0
    for (const [ox, oy, weight] of TAPS) {
      h += heightAt(map, wx + ox, wy + oy) * weight
      ramp += (this.ramps[tileIndex(map, x + ox, y + oy)] as number) * weight
    }
    h /= TAP_WEIGHT
    const wall = Math.max(0, h - 2.05) / 1.05
    const crag = map.built ? 0 : wall * (valueNoise(x * 0.34, y * 0.34, 5) * 1.9 + valueNoise(x * 1.1, y * 1.1, 6) * 0.7)
    const cliff = (sharpen(h) + crag) * LEVEL
    return THREE.MathUtils.lerp(cliff, this.heightAt(x, y), THREE.MathUtils.smoothstep(ramp / TAP_WEIGHT, 0.15, 0.7)) + ripple
  }
}

const TERRAIN_HEAD = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray uGround; uniform sampler2DArray uRelief;
varying vec3 vGroundNormal;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return n2(p) * 0.5 + n2(p * 2.1 + 7.0) * 0.28 + n2(p * 4.3 + 3.0) * 0.15 + n2(p * 9.0) * 0.07; }
`

const TERRAIN_COLOR = /* glsl */ `
  vec2 at = vEnvPos.xz;
  vec3 up = normalize(vGroundNormal);
  float level = vEnvPos.y / ${LEVEL.toFixed(2)};
  float broad = fbm(at * 0.07);
  vec2 uvA = at * 0.115;
  vec2 uvB = mat2(0.8, -0.6, 0.6, 0.8) * at * 0.15;
  vec3 sandRelief = texture(uRelief, vec3(uvA, 0.0)).rgb;
  vec3 roughRelief = texture(uRelief, vec3(uvB, 1.0)).rgb;
  float patchy = smoothstep(0.5, 0.68, fbm(at * 0.11 + 9.0) + (roughRelief.b - 0.5) * 0.35 + smoothstep(1.2, 1.9, level) * 0.12);
  vec3 ground = mix(texture(uGround, vec3(uvA, 0.0)).rgb, texture(uGround, vec3(uvB, 1.0)).rgb, patchy);
  vec2 groundTilt = mix(sandRelief.xy * 2.0 - 1.0, mat2(0.8, 0.6, -0.6, 0.8) * (roughRelief.xy * 2.0 - 1.0), patchy);
  vec3 side = pow(abs(up), vec3(4.0));
  side /= side.x + side.y + side.z;
  vec3 q = vEnvPos * 0.17;
  vec3 cliff = texture(uGround, vec3(q.z, -q.y, 2.0)).rgb * side.x + texture(uGround, vec3(q.x, q.z, 2.0)).rgb * side.y + texture(uGround, vec3(q.x, -q.y, 2.0)).rgb * side.z;
  vec3 cliffX = texture(uRelief, vec3(q.z, -q.y, 2.0)).rgb * 2.0 - 1.0;
  vec3 cliffZ = texture(uRelief, vec3(q.x, -q.y, 2.0)).rgb * 2.0 - 1.0;
  float slope = 1.0 - clamp(up.y, 0.0, 1.0);
  float rocky = max(smoothstep(0.13, 0.32, slope + (cliffZ.z * 0.05)), smoothstep(1.98, 2.2, level));
  ground *= 0.72 + broad * 0.5;
  ground *= mix(vec3(0.86, 0.88, 0.95), vec3(1.0), smoothstep(0.1, 0.9, level));
  ground *= mix(vec3(1.0), vec3(1.1, 1.08, 1.04), smoothstep(1.15, 1.95, level));
  cliff *= 0.62 + 0.42 * smoothstep(-0.2, 2.6, level) + broad * 0.18;
  diffuseColor.rgb = mix(ground, cliff, rocky);
  vec3 groundRelief = vec3(groundTilt.x, 0.0, groundTilt.y) * 0.55;
  vec3 cliffRelief = vec3(0.0, -cliffX.y, cliffX.x) * side.x + vec3(cliffZ.x, -cliffZ.y, 0.0) * side.z;
  vec3 terrainRelief = mix(groundRelief, cliffRelief * 1.2, rocky);
`

export const createTerrain = (ground: Ground): THREE.Mesh => {
  const { size, hue } = ground.map
  const span = size + RIM * 2
  const cells = span * DETAIL
  const stride = cells + 1
  const position = new Float32Array(stride * stride * 3)
  for (let j = 0; j < stride; j++) {
    for (let i = 0; i < stride; i++) {
      const x = i / DETAIL - RIM
      const z = j / DETAIL - RIM
      const k = (j * stride + i) * 3
      position[k] = x
      position[k + 1] = ground.visualHeight(x, z)
      position[k + 2] = z
    }
  }
  const index = new Uint32Array(cells * cells * 6)
  let o = 0
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const a = j * stride + i
      const [b, c, d] = [a + 1, a + stride, a + stride + 1]
      const height = (v: number): number => position[v * 3 + 1] as number
      index.set(Math.abs(height(a) - height(d)) < Math.abs(height(b) - height(c)) ? [a, c, d, a, d, b] : [a, c, b, b, c, d], o)
      o += 6
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setIndex(new THREE.BufferAttribute(index, 1))
  geometry.computeVertexNormals()
  const material = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 })
  const painted = art.grounds.get((MAP_THEMES[hue] as MapTheme).ground) as GroundArt
  patchMaterial(material, 'terrain', {
    fogged: true,
    vertexHead: 'varying vec3 vGroundNormal;',
    vertexBody: 'vGroundNormal = normal;',
    fragmentHead: TERRAIN_HEAD,
    colorBody: TERRAIN_COLOR,
    normalBody: 'normal = normalize(normal + (viewMatrix * vec4(terrainRelief, 0.0)).xyz);',
    uniforms: { uGround: { value: painted.colour }, uRelief: { value: painted.relief } },
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.receiveShadow = true
  mesh.castShadow = true
  mesh.frustumCulled = false
  return mesh
}

interface ScatterSpec {
  geometry: THREE.BufferGeometry
  count: number
  scale: [number, number]
  onRock: boolean
  leafy: boolean
  sink: number
  sway: number
}

export const rockGeometry = (seed: number, detail: number): THREE.BufferGeometry => {
  const rng = new Rng(seed * 97 + 5)
  const cuts = Array.from({ length: 13 }, () => ({
    normal: new THREE.Vector3(rng.range(-1, 1), rng.range(-0.5, 1), rng.range(-1, 1)).normalize(),
    depth: rng.range(0.3, 0.46),
  }))
  const raw = new THREE.IcosahedronGeometry(0.5, detail)
  raw.deleteAttribute('uv')
  raw.deleteAttribute('normal')
  const g = mergeVertices(raw)
  const p = g.attributes['position'] as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    for (const { normal, depth } of cuts) {
      const over = v.dot(normal) - depth
      if (over > 0) v.addScaledVector(normal, -over * 0.94)
    }
    v.multiplyScalar(1 + (valueNoise(v.x * 7 + seed, v.y * 7 + v.z * 5, seed) - 0.5) * 0.12)
    p.setXYZ(i, v.x * 1.15, v.y * 0.86, v.z)
  }
  g.computeVertexNormals()
  return g
}

const ROCK_COLOR = /* glsl */ `
  vec3 up = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz);
  vec3 side = pow(abs(up), vec3(4.0));
  side /= side.x + side.y + side.z;
  vec3 q = vEnvPos * 0.42;
  vec3 stone = texture(uGround, vec3(q.z, -q.y, 2.0)).rgb * side.x + texture(uGround, vec3(q.x, q.z, 2.0)).rgb * side.y + texture(uGround, vec3(q.x, -q.y, 2.0)).rgb * side.z;
  vec3 reliefX = texture(uRelief, vec3(q.z, -q.y, 2.0)).rgb * 2.0 - 1.0;
  vec3 reliefY = texture(uRelief, vec3(q.x, q.z, 2.0)).rgb * 2.0 - 1.0;
  vec3 reliefZ = texture(uRelief, vec3(q.x, -q.y, 2.0)).rgb * 2.0 - 1.0;
  vec3 rockRelief = vec3(0.0, -reliefX.y, reliefX.x) * side.x + vec3(reliefY.x, 0.0, reliefY.y) * side.y + vec3(reliefZ.x, -reliefZ.y, 0.0) * side.z;
  vec3 dust = texture(uGround, vec3(vEnvPos.xz * 0.115, 0.0)).rgb;
  stone *= 1.12 * mix(0.42, 1.0, smoothstep(-0.12, 0.22, vTip));
  diffuseColor.rgb = mix(stone, dust, smoothstep(0.72, 0.96, up.y + reliefY.z * 0.12) * 0.7);
`

export const frondGeometry = (): THREE.BufferGeometry => {
  const points: number[] = []
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4
    const reach = 0.16 + (k % 4) * 0.09
    const tall = 0.42 + ((k * 5) % 7) * 0.055
    const c = Math.cos(a)
    const s = Math.sin(a)
    points.push(c * 0.04 - s * 0.05, 0, s * 0.04 + c * 0.05, c * 0.04 + s * 0.05, 0, s * 0.04 - c * 0.05, c * reach, tall, s * reach)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  g.computeVertexNormals()
  return g
}

export const createScatter = (ground: Ground): THREE.Group => {
  const group = new THREE.Group()
  const { map } = ground
  const theme = MAP_THEMES[map.hue] as MapTheme
  const painted = art.grounds.get(theme.ground) as GroundArt
  const rng = new Rng(map.size * 31 + map.hue)
  const area = map.size * map.size
  const specs: ScatterSpec[] = [
    { geometry: rockGeometry(1, 4), count: area * 0.028, scale: [0.6, 1.9], onRock: true, leafy: false, sink: 0.15, sway: 0 },
    { geometry: rockGeometry(4, 2), count: area * 0.022, scale: [0.14, 0.4], onRock: false, leafy: false, sink: 0.05, sway: 0 },
    { geometry: frondGeometry(), count: area * 0.05, scale: [0.5, 1.25], onRock: false, leafy: true, sink: 0, sway: 0.14 },
    { geometry: rockGeometry(9, 4), count: area * 0.004, scale: [0.6, 1.25], onRock: false, leafy: false, sink: 0.12, sway: 0 },
  ]
  const clear = (x: number, y: number): boolean =>
    !map.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 1.4) && !map.vents.some((n) => Math.hypot(n.x - x, n.y - y) < 2.4) && !map.starts.some((n) => Math.hypot(n.x - x, n.y - y) < 4)
  for (const spec of specs) {
    const matrices: THREE.Matrix4[] = []
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    for (let tries = 0; tries < spec.count * 9 && matrices.length < spec.count; tries++) {
      const x = rng.range(1, map.size - 1)
      const y = rng.range(1, map.size - 1)
      const i = Math.floor(y) * map.size + Math.floor(x)
      const rock = map.blocked[i] === 1
      if (rock !== spec.onRock || (!rock && valueNoise(x * 0.11, y * 0.11, 40) < 0.46) || !clear(x, y)) continue
      const s = rng.range(...spec.scale)
      e.set(spec.onRock ? rng.range(-0.4, 0.4) : 0, rng.range(0, 6.28), 0)
      const at = new THREE.Vector3(x, ground.visualHeight(x, y) - spec.sink * s, y)
      matrices.push(new THREE.Matrix4().compose(at, q.setFromEuler(e), new THREE.Vector3(s, s * rng.range(0.75, 1.25), s)))
    }
    const material = new THREE.MeshStandardMaterial({ color: spec.leafy ? theme.frond : 0xffffff, roughness: spec.leafy ? 0.7 : 0.92, side: spec.leafy ? THREE.DoubleSide : THREE.FrontSide })
    patchMaterial(material, `scatter-${spec.leafy}-${spec.sway}`, {
      fogged: true,
      vertexHead: 'uniform float uTime;\nvarying float vTip;',
      vertexBody: `vTip = position.y;
        #ifdef USE_INSTANCING
          transformed.x += sin(uTime * 1.3 + instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2]) * ${spec.sway.toFixed(3)} * position.y;
        #endif`,
      fragmentHead: 'precision highp sampler2DArray;\nuniform sampler2DArray uGround; uniform sampler2DArray uRelief;\nvarying float vTip;',
      colorBody: spec.leafy ? 'diffuseColor.rgb *= mix(0.35, 1.25, smoothstep(0.0, 0.7, vTip));' : ROCK_COLOR,
      normalBody: spec.leafy ? '' : 'normal = normalize(normal + (viewMatrix * vec4(rockRelief, 0.0)).xyz * 0.9);',
      uniforms: { uGround: { value: painted.colour }, uRelief: { value: painted.relief } },
    })
    const mesh = new THREE.InstancedMesh(spec.geometry, material, matrices.length)
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.castShadow = !spec.leafy
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    group.add(mesh)
  }
  return group
}
