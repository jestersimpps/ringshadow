import * as THREE from 'three'
import { art } from '@render/art'
import { patchMaterial } from '@render/environment'
import { modelFor, type Model, type ModelId } from '@render/models/library'
import { Rig } from '@render/models/rig'
import type { AnimContext } from '@render/models/types'

export interface Placement {
  x: number
  y: number
  z: number
  facing: number
  tilt: number
  scale: number
  team: THREE.Color
  flash: number
  rise: number
  cloak: number
  dim: number
}

const SKIN_HEAD = /* glsl */ `
attribute vec4 aBone;
uniform highp sampler2D uBones;
mat4 boneAt(float b) {
  int x = int(b + 0.5) * 3;
  vec4 r0 = texelFetch(uBones, ivec2(x, gl_InstanceID), 0);
  vec4 r1 = texelFetch(uBones, ivec2(x + 1, gl_InstanceID), 0);
  vec4 r2 = texelFetch(uBones, ivec2(x + 2, gl_InstanceID), 0);
  return transpose(mat4(r0, r1, r2, vec4(0.0, 0.0, 0.0, 1.0)));
}
mat4 skinAt() {
  float w = aBone.z / 255.0;
  return w > 0.004 ? boneAt(aBone.x) * (1.0 - w) + boneAt(aBone.y) * w : boneAt(aBone.x);
}
`

const SURFACE_HEAD = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray uMaterials;
varying vec4 vTint; varying vec4 vMask; varying vec3 vTeam; varying vec4 vFx;
varying vec3 vBindPos; varying vec3 vBindNormal; varying mat3 vRot;
const float TILE[12] = float[12](0.62, 0.8, 1.5, 0.7, 0.8, 0.9, 1.7, 1.0, 1.0, 0.55, 0.42, 1.0);
const float RELIEF[12] = float[12](0.9, 0.9, 0.7, 0.75, 0.8, 0.6, 1.0, 0.9, 0.7, 1.1, 0.9, 0.0);
const float ROUGH[12] = float[12](0.5, 0.42, 0.95, 0.26, 0.5, 0.55, 0.3, 0.92, 0.9, 0.9, 0.55, 0.32);
const float DETAIL[12] = float[12](0.75, 0.9, 0.7, 0.55, 0.8, 0.55, 0.8, 0.85, 0.8, 0.95, 0.9, 0.0);
float grain(vec3 p) { return fract(sin(dot(floor(p * 14.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
`

const COLOR_BODY = /* glsl */ `
  float edgeHeight = vEnvPos.y - vFx.y + grain(vEnvPos) * 0.22;
  if (edgeHeight > 0.0) discard;
  if (vFx.z > 0.01 && grain(vEnvPos + floor(uTime * 6.0) * 0.13) < vFx.z * 0.62) discard;
  int layer = int(vMask.z + 0.5);
  vec3 bindNormal = normalize(vBindNormal);
  vec3 blend = pow(abs(bindNormal), vec3(5.0));
  blend /= blend.x + blend.y + blend.z;
  vec3 q = vBindPos * TILE[layer];
  vec3 sideX = texture(uMaterials, vec3(q.z, -q.y, float(layer))).rgb;
  vec3 sideY = texture(uMaterials, vec3(q.z, -q.x, float(layer))).rgb;
  vec3 sideZ = texture(uMaterials, vec3(q.x, -q.y, float(layer))).rgb;
  float detail = sideX.b * blend.x + sideY.b * blend.y + sideZ.b * blend.z;
  sideX = sideX * 2.0 - 1.0; sideY = sideY * 2.0 - 1.0; sideZ = sideZ * 2.0 - 1.0;
  vec3 relief = vec3(0.0, -sideX.y, sideX.x) * blend.x + vec3(-sideY.y, 0.0, sideY.x) * blend.y + vec3(sideZ.x, -sideZ.y, 0.0) * blend.z;
  float team = vMask.x / 255.0;
  float glow = vMask.y / 255.0 * 4.0;
  float metal = vMask.w / 255.0;
  vec3 tint = pow(vTint.rgb, vec3(2.2));
  float value = max(tint.r, max(tint.g, tint.b));
  vec3 base = mix(tint, vTeam * (0.35 + value * 0.85), team);
  float ao = vTint.a;
  diffuseColor.rgb = base * mix(1.0, detail * 1.75 + 0.12, DETAIL[layer]) * mix(0.3, 1.0, ao);
`

const GLOW_BODY = /* glsl */ `
  vec3 viewDir = normalize(vViewPosition);
  float facing = clamp(dot(normal, viewDir), 0.0, 1.0);
  float rim = pow(1.0 - facing, 3.0) * ao;
  if (layer == 3) {
    vec3 oil = 0.5 + 0.5 * cos(6.2831 * (facing * 1.1 + detail * 0.25 + vec3(0.02, 0.36, 0.62)));
    outgoingLight += oil * vec3(0.7, 1.0, 1.1) * (0.018 + rim * 0.3) * (1.0 - team) * ao;
  }
  envGlow += base * glow * vFx.w;
  envGlow += mix(vec3(0.55, 0.68, 1.0), vTeam, 0.35) * rim * 0.3;
  envGlow += vec3(1.0, 0.72, 0.4) * smoothstep(-0.32, 0.0, edgeHeight) * step(vFx.y, 90.0) * 0.8;
  envGlow += vec3(1.0, 0.62, 0.34) * vFx.x * (0.05 + rim * 0.9);
  envGlow += vec3(0.35, 1.0, 0.85) * vFx.z * (0.1 + rim * 1.6);
`

type BoneUniform = { value: THREE.DataTexture }

const surfaceMaterial = (bones: BoneUniform): THREE.MeshStandardMaterial => {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 })
  patchMaterial(material, 'model', {
    fogged: true,
    vertexHead: `${SKIN_HEAD}
      attribute vec4 aColor; attribute vec4 aMask; attribute vec3 iTeam; attribute vec4 iFx;
      varying vec4 vTint; varying vec4 vMask; varying vec3 vTeam; varying vec4 vFx;
      varying vec3 vBindPos; varying vec3 vBindNormal; varying mat3 vRot;`,
    vertexNormal: 'mat4 skin = skinAt(); vBindNormal = objectNormal; objectNormal = mat3(skin) * objectNormal; vRot = mat3(viewMatrix) * mat3(skin);',
    vertexBody: 'vBindPos = position; transformed = (skin * vec4(position, 1.0)).xyz; vTint = aColor; vMask = aMask; vTeam = iTeam; vFx = iFx;',
    fragmentHead: SURFACE_HEAD,
    colorBody: COLOR_BODY,
    normalBody: 'normal = normalize(normal + vRot * relief * RELIEF[layer]);',
    surfaceBody: 'roughnessFactor = clamp(ROUGH[layer] + (0.5 - detail) * 0.35, 0.12, 1.0); metalnessFactor = metal;',
    glow: GLOW_BODY,
    uniforms: { uBones: bones, uMaterials: art.materials },
  })
  return material
}

const shadowMaterial = (bones: BoneUniform): THREE.MeshDepthMaterial => {
  const material = new THREE.MeshDepthMaterial()
  patchMaterial(material, 'model-depth', {
    fogged: false,
    vertexHead: SKIN_HEAD,
    vertexBody: 'transformed = (skinAt() * vec4(position, 1.0)).xyz;',
    uniforms: { uBones: bones },
  })
  return material
}

const root = new THREE.Matrix4()
const bone = new THREE.Matrix4()
const quat = new THREE.Quaternion()
const euler = new THREE.Euler(0, 0, 0, 'YXZ')
const position = new THREE.Vector3()
const scaling = new THREE.Vector3()

const boneTexture = (bones: number, capacity: number): THREE.DataTexture => {
  const t = new THREE.DataTexture(new Float32Array(bones * 3 * capacity * 4), bones * 3, capacity, THREE.RGBAFormat, THREE.FloatType)
  t.needsUpdate = true
  return t
}

class ModelBatch {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.MeshStandardMaterial>
  private readonly rig: Rig
  private readonly bones: BoneUniform
  private capacity = 16
  private count = 0
  private team = this.attribute(3)
  private fx = this.attribute(4)

  constructor(private readonly model: Model) {
    this.rig = new Rig(model.info)
    this.bones = { value: boneTexture(model.info.bones.length, this.capacity) }
    this.mesh = new THREE.Mesh(this.instanced(), surfaceMaterial(this.bones))
    this.mesh.customDepthMaterial = shadowMaterial(this.bones)
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
  }

  reset(): void {
    this.count = 0
  }

  add(p: Placement, c: AnimContext): void {
    if (this.count >= this.capacity) this.grow()
    const i = this.count++
    root.compose(position.set(p.x, p.y, p.z), quat.setFromEuler(euler.set(0, -p.facing, p.tilt)), scaling.setScalar(p.scale))
    const data = this.bones.value.image.data as unknown as Float32Array
    const row = i * this.model.info.bones.length * 12
    this.rig.pose(c).forEach((m, k) => {
      const e = bone.multiplyMatrices(root, m).elements
      const at = row + k * 12
      for (let r = 0; r < 3; r++) for (let col = 0; col < 4; col++) data[at + r * 4 + col] = e[col * 4 + r] as number
    })
    this.team.setXYZ(i, p.team.r * p.dim, p.team.g * p.dim, p.team.b * p.dim)
    this.fx.setXYZW(i, p.flash, p.rise, p.cloak, c.power)
  }

  flush(): void {
    this.mesh.visible = this.count > 0
    this.mesh.geometry.instanceCount = this.count
    if (!this.count) return
    this.bones.value.needsUpdate = true
    this.team.needsUpdate = true
    this.fx.needsUpdate = true
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.mesh.customDepthMaterial?.dispose()
    this.bones.value.dispose()
  }

  private attribute(size: number): THREE.InstancedBufferAttribute {
    return new THREE.InstancedBufferAttribute(new Float32Array(this.capacity * size), size).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute
  }

  private instanced(): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry()
    g.index = this.model.geometry.index
    for (const [name, a] of Object.entries(this.model.geometry.attributes)) g.setAttribute(name, a)
    g.setAttribute('iTeam', this.team)
    g.setAttribute('iFx', this.fx)
    return g
  }

  private grow(): void {
    const [team, fx, bones] = [this.team, this.fx, this.bones.value]
    this.capacity *= 2
    this.team = this.attribute(3)
    this.fx = this.attribute(4)
    this.team.array.set(team.array)
    this.fx.array.set(fx.array)
    const larger = boneTexture(this.model.info.bones.length, this.capacity)
    ;(larger.image.data as unknown as Float32Array).set(bones.image.data as unknown as Float32Array)
    this.bones.value = larger
    bones.dispose()
    this.mesh.geometry.dispose()
    this.mesh.geometry = this.instanced()
  }
}

export class BatchSet {
  readonly group = new THREE.Group()
  private readonly batches = new Map<string, ModelBatch>()

  begin(): void {
    for (const b of this.batches.values()) b.reset()
  }

  add(id: ModelId, p: Placement, c: AnimContext): void {
    let batch = this.batches.get(id)
    if (!batch) {
      batch = new ModelBatch(modelFor(id))
      this.batches.set(id, batch)
      this.group.add(batch.mesh)
    }
    batch.add(p, c)
  }

  end(): void {
    for (const b of this.batches.values()) b.flush()
  }

  dispose(): void {
    for (const b of this.batches.values()) b.dispose()
  }
}

export const restContext = (seed = 0): AnimContext => ({ time: 0, stride: 0, moving: 0, strike: 0, work: 0, cargo: 0, seed, power: 1, collapse: 0 })

export const plainPlacement = (team: THREE.Color): Placement => ({
  x: 0, y: 0, z: 0, facing: 0, tilt: 0, scale: 1, team, flash: 0, rise: 99, cloak: 0, dim: 1,
})
