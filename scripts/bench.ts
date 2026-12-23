import type { FieldArt } from '@render/flat/field'
import * as THREE from 'three'
import { CENTRE, DRILLS, drillWorld, grantUpgrades, sheetsFor, tendPowers } from '@app/proving/drills'
import type { Drill, DrillId, FieldView } from '@app/proving/types'
import { canSqueeze, loadAtlas, type Atlas } from '@render/flat/atlas'
import { FlatStage } from '@render/flat/stage'
import { webField, webSheets } from '@render/flat/web'
import { DT } from '@sim/world'

interface Case {
  drill: DrillId
  pixelRatio: number
}

const BATTLES: readonly DrillId[] = ['siege', 'ambush', 'breach', 'skyfall', 'lastlight', 'crossing', 'flood']
const casesOf = (drill: DrillId): Case[] => [1, 2].map((pixelRatio) => ({ drill, pixelRatio }))
const [WARM, COUNT] = [30, 60]
const report = document.querySelector('#report') as HTMLElement
const canvas = document.querySelector('#field') as HTMLCanvasElement
const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20))
const middle = (list: number[], at: number): string => (list.sort((a, b) => a - b)[Math.floor(list.length * at)] as number).toFixed(2)

const measure = async (renderer: THREE.WebGLRenderer, atlas: Atlas, field: FieldArt, c: Case): Promise<string> => {
  const drill = DRILLS.find((d) => d.id === c.drill) as Drill
  const world = drillWorld(3, drill.sides)
  drill.setup(world)
  grantUpgrades(world, drill, true)
  const size = { width: 1920, height: 1080, pixelRatio: c.pixelRatio }
  const stage: FieldView = new FlatStage(renderer, world, { ...size, atlas, field })
  stage.lookAt(CENTRE.x, CENTRE.y)
  for (let i = 0; i < 90; i++) {
    tendPowers(world)
    world.step()
    stage.consume(world.events)
  }
  const gl = renderer.getContext()
  const pixel = new Uint8Array(4)
  const [script, whole]: [number[], number[]] = [[], []]
  let calls = 0
  let triangles = 0
  renderer.info.autoReset = false
  for (let i = 0; i < WARM + COUNT; i++) {
    if (i % 3 === 0) {
      world.step()
      stage.consume(world.events)
    }
    renderer.info.reset()
    const t0 = performance.now()
    stage.update(DT / 3, (i % 3) / 3)
    stage.render()
    const t1 = performance.now()
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    const t2 = performance.now()
    if (i >= WARM) {
      script.push(t1 - t0)
      whole.push(t2 - t0)
      calls = renderer.info.render.calls
      triangles = renderer.info.render.triangles
    }
    if (i % 10 === 0) await pause()
  }
  stage.dispose()
  return [c.drill, `${c.pixelRatio}x`, 'sprites', 'script', middle(script, 0.5), 'whole', middle(whole, 0.5), 'slowest 5%', middle(whole, 0.95), 'draws', calls, 'triangles', triangles].join(' ')
}

const note = (text: string): void => {
  report.textContent = text
}
window.addEventListener('error', (e) => note(`FAILED ${e.message}`))

const portrait = (renderer: THREE.WebGLRenderer, atlas: Atlas, field: FieldArt): string => {
  const world = drillWorld(3)
  ;(DRILLS.find((d) => d.id === 'hunt') as Drill).setup(world)
  const stage = new FlatStage(renderer, world, { width: 1280, height: 720, pixelRatio: 1, atlas, field })
  stage.distance = 17
  stage.lookAt(CENTRE.x + 2, CENTRE.y)
  for (let i = 0; i < 115; i++) {
    world.step()
    stage.consume(world.events)
    stage.update(DT, 1)
  }
  stage.render()
  return canvas.toDataURL('image/png')
}

const run = async (): Promise<void> => {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  note('Loading art')
  const field = await webField('/art/', 'longshadow')
  const source = webSheets('/art/sprites/')
  const load = (id: DrillId): Promise<Atlas> => loadAtlas(source, sheetsFor(DRILLS.find((d) => d.id === id) as Drill), canSqueeze(renderer))
  if (location.search === '?portrait') {
    note(`${portrait(renderer, await load('hunt'), field)} DONE`)
    return
  }
  const lines = [`compressed ${canSqueeze(renderer)}`]
  for (const id of BATTLES) {
    note([...lines, `loading ${id}`].join('\n'))
    const started = performance.now()
    const atlas = await load(id)
    lines.push(`${id}: ${Math.round(atlas.bytes / 1e6)} MB of sprites, loaded in ${Math.round(performance.now() - started)} ms`)
    for (const c of casesOf(id)) lines.push(await measure(renderer, atlas, field, c))
    atlas.colour.dispose()
    atlas.marks.dispose()
  }
  report.textContent = [...lines, 'DONE'].join('\n')
}

run().catch((e: unknown) => {
  report.textContent = `FAILED ${e instanceof Error ? e.stack : String(e)}`
})
