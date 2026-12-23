import * as THREE from 'three'
import { LEVEL } from '@render/environment'
import { BLEED, BORDER, COS, extent, FIELD_EDGE, HEIGHT_RANGE, SIN, LANDMARKS, type FieldArt } from '@render/flat/field'
import { FogOfWar } from '@render/fog'
import { heightAt, type GameMap } from '@sim/map'
import type { Player } from '@sim/types'

export class Ground {
  constructor(readonly map: GameMap) {}

  heightAt(x: number, z: number): number {
    return heightAt(this.map, x, z) * LEVEL
  }
}

// The four preprojected sprites carry height in alpha. Recover the map
// coordinate for fog. Sort the other sprites by their feet so cliffs never slice them.
const vertexShader = /* glsl */ `
uniform vec4 rect;
uniform float gutter;
varying vec2 sampleAt;
varying vec2 field;
void main() {
  vec2 corner = vec2(uv.x, 1.0 - uv.y);
  sampleAt = mix(vec2(gutter), vec2(1.0 - gutter), corner);
  field = rect.xy + corner * rect.zw;
  gl_Position = projectionMatrix * viewMatrix * vec4(field.x, 0.0, -field.y / ${SIN}, 1.0);
}`

const fragmentShader = /* glsl */ `
uniform sampler2D tile;
uniform sampler2D lamps;
uniform sampler2D sight;
uniform sampler2D landmark;
uniform vec4 bounds;
uniform float time;
uniform float size;
varying vec2 sampleAt;
varying vec2 field;
void main() {
  vec4 ground = texture2D(tile, sampleAt);
  float h = ground.a * ${HEIGHT_RANGE.toFixed(1)};
  vec2 point = vec2(field.x, (h * ${COS} - field.y) / ${SIN});
  vec2 fog = texture2D(sight, point / size).rg;
  vec2 p = (field - bounds.xy) / bounds.zw + .5;
  vec2 edge = min(p, 1.0-p);
  if(min(edge.x,edge.y)>0.0){
    vec3 surface = texture2D(landmark,p).rgb;
    float seam = min(edge.x,edge.y) + 0.008*sin(field.x*2.7+field.y) * cos(field.y*3.2);
    float mask = smoothstep(0.01,0.105,seam);
    // Glints on water, flicker from the braziers and furnace vents.
    float blue = smoothstep(.16,.52,surface.b-surface.r);
    float fire = smoothstep(.28,.65,surface.r-surface.b);
    float shimmer = sin(63.0*p.y + 8.0*time + 2.0*sin(p.x*45.0));
    float flicker = sin(time*13.0)+.55*sin(time*31.0);
    surface *= .93 + .14*blue*shimmer + .08*fire*flicker;
    ground.rgb = mix(ground.rgb, surface, mask*.98);
  }
  vec4 light = texture2D(lamps, point / size);
  // Cool skylight remains in the shade. Local spill keeps the albedo of
  // metalwork, rock and leaf litter visible even in a dense formation.
  vec3 bounce = light.r * vec3(1., .48, .075) + light.g * vec3(.02,.70,1.) + light.b * vec3(.94,.095,.58);
  float sky = .5 + .5 * sin(point.x * .21 + point.y * .33 + time * .065 + sin(point.y * .61 - time * .04));
  ground.rgb *= mix(vec3(.82,.87,.97), vec3(1.03,1.04,1.07), sky);
  ground.rgb += min(bounce, vec3(1.1)) * fog.r * (.135 + 1.1 * ground.rgb);
  ground.rgb *= 1.0 - light.a * vec3(.66,.62,.54);
  vec3 dim = ground.rgb * vec3(0.35, 0.40, 0.48);
  gl_FragColor = vec4(mix(vec3(0.012,0.016,0.031), mix(dim, ground.rgb, fog.r), fog.g), 1.0);
}`

export class GroundTiles {
  readonly group = new THREE.Group()
  readonly bytes: number
  private readonly time = { value: 0 }
  private readonly plane = new THREE.PlaneGeometry()
  private readonly materials: THREE.ShaderMaterial[] = []
  private readonly fog: FogOfWar

  constructor(
    map: GameMap,
    private readonly art: FieldArt,
    lamps: THREE.DataTexture,
  ) {
    const { tiles, landmark } = art
    const site = LANDMARKS[map.id]
    const image = landmark.image as { height: number; width: number }
    this.bytes = (4 * FIELD_EDGE * FIELD_EDGE + image.width * image.height) * 4
    const bounds = new THREE.Vector4(site.x, site.elevation * COS - site.z * SIN, site.width, (-site.width * image.height) / image.width)
    if (tiles.length !== 4) throw new Error('Incomplete field sprites for ' + map.id)
    this.fog = new FogOfWar(map.size)
    this.fog.revealAll()
    const { width, height } = extent(map)
    const w = width / 2,
      h = height / 2
    for (const [i, tile] of tiles.entries()) {
      const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        depthWrite: false,
        uniforms: {
          tile: { value: tile },
          lamps: { value: lamps },
          landmark: { value: landmark },
          bounds: { value: bounds },
          time: this.time,
          sight: { value: this.fog.texture },
          size: { value: map.size },
          rect: { value: new THREE.Vector4((i % 2) * w - BORDER, BORDER - (i >> 1) * h, w, -h) },
          gutter: { value: BLEED / FIELD_EDGE },
        },
      })
      const sprite = new THREE.Mesh(this.plane, material)
      sprite.frustumCulled = false
      this.materials.push(material)
      this.group.add(sprite)
    }
  }

  update(player: Player | null, dt: number): void {
    this.time.value += dt
    if (player) this.fog.update([player], dt)
  }

  dispose(): void {
    this.fog.texture.dispose()
    this.plane.dispose()
    for (const m of this.materials) m.dispose()
    for (const t of this.art.tiles) t.dispose()
    this.art.landmark.dispose()
  }
}
