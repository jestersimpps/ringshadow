// Run with node --import tsx scripts/bench-combat.ts. Measure event consumption,
// animation, culling and instance packing. GPU submission and simulation are excluded.
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { CENTRE, DRILLS, drillWorld, grantUpgrades, sheetsFor, tendPowers } from '@app/proving/drills'
import type { Sheet } from '@render/flat/atlas'
import { FlatStage } from '@render/flat/stage'
import type { BookInfo, SheetInfo } from '@render/flat/types'
import { DT } from '@sim/world'
import { Rng } from '@sim/rng'

const cases = DRILLS.filter((d) => ['siege', 'breach', 'flood'].includes(d.id))
const sheets = new Map<string, Sheet>()
for (const name of new Set(cases.flatMap((d) => [...sheetsFor(d)]))) {
  const info: BookInfo | SheetInfo = JSON.parse(readFileSync('public/art/sprites/' + name + '.json', 'utf8'))
  for (const [key, value] of Object.entries('sheets' in info ? info.sheets : { [name]: info })) sheets.set(key, { info: value, firstPage: 0 })
}
const renderer = { shadowMap: {}, setPixelRatio() {}, setSize() {} } as unknown as THREE.WebGLRenderer
const texture = new THREE.DataTexture()
const atlas = { sheets, bytes: 0, pageSize: 2048, colour: texture, marks: texture }
const field = { tiles: [texture, texture, texture, texture], landmark: texture }
for (const drill of cases) {
  const times: number[] = []
  let cards = 0,
    peak = 0,
    area = 0
  for (let run = 0; run < 5; run++) {
    const rng = new Rng(10)
    Math.random = () => rng.next()
    const world = drillWorld(3, drill.sides)
    drill.setup(world)
    grantUpgrades(world, drill, true)
    const stage = new FlatStage(renderer, world, { width: 1920, height: 1080, pixelRatio: 1, atlas, field })
    stage.distance = drill.distance ?? 23
    stage.lookAt(CENTRE.x + (drill.focus ?? 0), CENTRE.y)
    const mesh = stage.scene.children.find((c) => c instanceof THREE.Mesh) as THREE.Mesh<THREE.InstancedBufferGeometry>
    const rect = mesh.geometry.getAttribute('aCard')
    for (let i = 0; i < 60 * 20; i++) {
      if (!(i % 3)) {
        tendPowers(world)
        world.step()
      }
      const start = performance.now()
      if (!(i % 3)) stage.consume(world.events)
      stage.update(DT / 3, (i % 3) / 3)
      const cost = performance.now() - start
      if (run === 0 || i < 120) continue
      times.push(cost)
      const n = mesh.geometry.instanceCount
      cards += n
      peak = Math.max(peak, n)
      for (let j = 0; j < n; j++) area += Math.abs(rect.getZ(j) * rect.getW(j))
    }
    stage.dispose()
  }
  times.sort((a, b) => a - b)
  const n = times.length
  console.log(
    drill.id,
    JSON.stringify({
      frames: n,
      medianMs: times[n >> 1],
      p95Ms: times[Math.floor(0.95 * n)],
      meanCards: cards / n,
      peak,
      meanQuadArea: area / n,
    }),
  )
}
