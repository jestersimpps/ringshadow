import * as THREE from 'three'
import { BatchSet, plainPlacement, restContext } from '@render/batches'
import { env } from '@render/environment'
import { neutralTexture } from '@render/headless'
import { modelFor, type ModelId } from '@render/models/library'
import type { AnimContext } from '@render/models/types'
import { PLAYER_COLORS } from '@render/palette'
import { createSkyLight } from '@render/sky'
import { useDiskArt } from './art'
import { createHeadless } from './headless'

const args = new Map(process.argv.slice(2).map((a) => a.split('=') as [string, string]))
const out = args.get('out') ?? 'sheet.png'
const ids = (args.get('ids') ?? '').split(',') as ModelId[]
const W = Number(args.get('w') ?? 1500)
const H = Number(args.get('h') ?? 800)
const facing = Number(args.get('facing') ?? 0.7)
const pitch = Number(args.get('pitch') ?? 0.45)
const poses = (args.get('poses') ?? 'rest').split(',')

const POSES: Record<string, Partial<AnimContext>> = {
  rest: { time: 1.1 },
  walk: { time: 1.1, moving: 1, stride: 0.21 },
  stride: { time: 1.4, moving: 1, stride: 0.58 },
  strike: { time: 1.1, strike: 1 },
  work: { time: 1.3, work: 1, cargo: 1 },
  dead: { time: 1.1, collapse: 1 },
}

await useDiskArt(args.get('art'))
const { renderer, save } = createHeadless(W, H)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
renderer.toneMapping = THREE.ACESFilmicToneMapping
env.uFog.value = neutralTexture(255, 255, 0)
env.uMapSize.value = 400
env.uTime.value = 1.1

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x4b4640)
scene.environment = createSkyLight(renderer, 0xc9a27a)
scene.environmentIntensity = 0.75
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x9a7b5c, roughness: 1 }))
floor.rotation.x = -Math.PI / 2
floor.receiveShadow = true
scene.add(floor)

const batches = new BatchSet()
scene.add(batches.group)
batches.begin()
let x = 0
let tallest = 0
const team = new THREE.Color(PLAYER_COLORS[Number(args.get('team') ?? 0)])
for (const id of ids) {
  const { info } = modelFor(id)
  for (const pose of poses) {
    x += info.reach
    batches.add(id, { ...plainPlacement(team), x, facing }, { ...restContext(1), ...POSES[pose] })
    x += info.reach + 0.15
  }
  tallest = Math.max(tallest, info.top)
}
batches.end()

const sun = new THREE.DirectionalLight(0xffe2b8, 3.2)
sun.position.set(x / 2 - 34, 48, 22)
sun.target.position.set(x / 2, 0, 0)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.normalBias = 0.02
sun.shadow.bias = -0.0006
Object.assign(sun.shadow.camera, { left: -x / 2 - 2, right: x / 2 + 2, top: 8, bottom: -8, far: 130 })
scene.add(sun, sun.target)

const camera = new THREE.PerspectiveCamera(20, W / H, 0.1, 400)
const zoom = Number(args.get('zoom') ?? 0)
const fit = Math.max((x * 0.52) / (W / H), tallest * 0.72) / Math.tan((10 * Math.PI) / 180)
const distance = zoom || fit
camera.position.set(x / 2, tallest * 0.45 + Math.sin(pitch) * distance, Math.cos(pitch) * distance)
camera.lookAt(x / 2, tallest * 0.45, 0)
renderer.render(scene, camera)
save(out)
