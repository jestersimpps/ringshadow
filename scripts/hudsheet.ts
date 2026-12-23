import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { JSDOM } from 'jsdom'
import { diskMatch } from './sheets'
import { createHeadless } from './headless'

type Scene = 'army' | 'factory' | 'single' | 'build'

const args = new Map(process.argv.slice(2).map((a) => a.split('=') as [string, string]))
const out = resolve(args.get('out') ?? '.')
const css = resolve(args.get('css') ?? 'dist')
const scene = (args.get('scene') ?? 'army') as Scene
const faction = args.get('faction') ?? 'lamplighter'
const rival = args.get('rival') ?? (faction === 'gloam' ? 'keth' : 'gloam')
const until = Number(args.get('at') ?? 260)
const W = Number(args.get('w') ?? 1600)
const H = Number(args.get('h') ?? 900)
const name = args.get('name') ?? `${faction}-${scene}`

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true })
const { window } = dom
Object.assign(globalThis, { window, document: window.document, HTMLImageElement: window.HTMLImageElement })

interface Op {
  id: number
  op: string
  set?: unknown
  args?: unknown[]
}
const ops: Op[] = []
const canvases: Array<{ id: number; node: HTMLCanvasElement }> = []
const pack = (v: unknown): unknown => {
  if (v instanceof window.HTMLCanvasElement) return { canvas: canvases.findIndex((c) => c.node === v) }
  if (typeof v === 'object' && v !== null && 'data' in v) {
    const image = v as { data: Uint8ClampedArray; width: number; height: number }
    return { image: Buffer.from(image.data).toString('base64'), w: image.width, h: image.height }
  }
  return v
}
window.HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement): unknown {
  const known = canvases.find((c) => c.node === this)
  const id = known?.id ?? canvases.push({ id: canvases.length, node: this }) - 1
  const state: Record<string, unknown> = { createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) }
  return new Proxy(state, {
    get: (t, k: string) => t[k] ?? ((...a: unknown[]): void => void ops.push({ id, op: k, args: a.map(pack) })),
    set: (_, k: string, v: unknown) => {
      ops.push({ id, op: k, set: v })
      return true
    },
  })
} as never

const { AiController } = await import('@sim/ai')
const { World } = await import('@sim/world')
const { FACTIONS } = await import('@sim/factions')
const { Stage } = await import('@render/stage')
const { spritePortraits } = await import('@ui/portraits')
const { Selection } = await import('@app/selection')
const { Minimap } = await import('@ui/minimap')
const { Overlay } = await import('@ui/overlay')
const { Hud } = await import('@ui/hud/hud')
const { Guide } = await import('@app/guide')
type Faction = keyof typeof FACTIONS

mkdirSync(out, { recursive: true })
const portraits = spritePortraits(`file://${resolve('public')}/`)

const lineup = [faction, rival] as Faction[]
const world = new World({ map: 'longshadow', seed: 11, players: lineup.map((f) => ({ faction: f, name: FACTIONS[f].name })) })
const bots = lineup.map((_, i) => new AiController(world, i, 'veteran', 11))
while (world.time < until && world.winner === null) {
  bots.forEach((b) => b.update())
  world.step()
}
const player = world.player(0)
const { renderer, save } = createHeadless(W, H)
const stage = new Stage(renderer, world, { ...await diskMatch(renderer, world.map.id), viewer: 0, width: W, height: H, pixelRatio: 1 })
const selection = new Selection(world, 0)
stage.selected = selection.ids
const own = world.units.filter((u) => u.owner === 0)
const army = own.filter((u) => u.def.role !== 'worker')
const workers = own.filter((u) => u.def.role === 'worker')
const buildings = world.buildings.filter((b) => b.owner === 0)
selection.groups[1] = army.filter((u) => u.def.role === 'line').map((u) => u.id)
selection.groups[2] = army.filter((u) => u.def.role !== 'line').map((u) => u.id)
selection.groups[5] = buildings.filter((b) => b.def.role === 'barracks').map((b) => b.id)
const barracks = buildings.find((b) => b.def.role === 'barracks' && b.progress >= 1) ?? buildings[0]
let mode: import('@app/controls').PointerMode = { kind: 'normal' }
if (scene === 'army') {
  selection.set(army.map((u) => u.id))
  army.forEach((u, i) => (u.hp *= [1, 0.8, 0.5, 1, 0.25][i % 5] as number))
  mode = { kind: 'target', action: 'attackMove' }
}
if (scene === 'factory' && barracks) {
  Object.assign(player, { iron: 640, phosphor: 45 })
  selection.set([barracks.id])
  for (const id of [...barracks.def.trains, ...barracks.def.trains].slice(0, 3)) world.issue(0, { kind: 'train', building: barracks.id, unit: id })
  for (let i = 0; i < 90; i++) world.step()
}
if (scene === 'single') selection.set([(army.sort((a, b) => b.def.cost.iron - a.def.cost.iron)[0] ?? workers[0])?.id ?? 0])
if (scene === 'build') selection.set(workers.slice(0, 1).map((u) => u.id))
const lead = selection.entities()[0]
if (lead) stage.lookAt(lead.x, lead.y)
const overlay = new Overlay(world, stage, selection, 0)
const minimap = new Minimap(world, stage, 0, 224)
const noop = (): void => undefined
const hud = new Hud(world, player, selection, portraits, {
  card: () => ({ world, player, selection, portraits, mode, building: scene === 'build', setMode: noop, setBuilding: noop, issue: noop }),
  focus: noop, select: noop, inspect: noop, recall: noop, cancelQueue: noop, menu: noop, idleWorker: noop, army: noop,
}, minimap.canvas)
if (scene === 'build' || scene === 'factory') hud.dock(new Guide(world, player).root)
for (let i = 0; i < 6; i++) stage.update(0.05, 1)
stage.render()
save(`${out}/${name}-field.png`)
overlay.resize(W, H, 1)
if (scene === 'army') {
  overlay.point(player.startX, player.startY)
  hud.alarm('Base under attack', 0, 0)
}
if (scene === 'factory') {
  hud.shortage('phosphor')
  hud.toast('Not enough phosphor', 'warn')
}
minimap.draw(0.1)
overlay.draw(0.05)
hud.refresh()
const tipSlot = { army: -1, factory: 1, single: -1, build: 4 }[scene]
if (tipSlot >= 0) hud.root.querySelectorAll('.slot')[tipSlot]?.dispatchEvent(new window.Event('pointerenter'))
hud.refresh()
const mount = window.document.createElement('div')
mount.className = 'session'
mount.append(overlay.canvas, hud.root)
canvases.forEach(({ node, id }) => {
  node.dataset['id'] = String(id)
})
const styles = existsSync(`${css}/assets`) ? readdirSync(`${css}/assets`).filter((f) => f.endsWith('.css')).map((f) => `<link rel="stylesheet" href="file://${css}/assets/${f}">`).join('') : ''
const loose = canvases.map(({ node, id }) => ({ id, w: node.width, h: node.height }))
const replay = `const C=${JSON.stringify(loose)}.map(c=>{const n=document.querySelector('canvas[data-id="'+c.id+'"]')||document.createElement('canvas');n.width=c.w;n.height=c.h;return n});
const un=v=>{if(v&&v.canvas!==undefined)return C[v.canvas];if(v&&v.image!==undefined){const b=Uint8ClampedArray.from(atob(v.image),x=>x.charCodeAt(0));return new ImageData(b,v.w,v.h)}return v};
document.fonts.ready.then(()=>{for(const o of ${JSON.stringify(ops)}){const x=C[o.id].getContext('2d');if('set' in o)x[o.op]=o.set;else x[o.op](...(o.args||[]).map(un))}});`
writeFileSync(`${out}/${name}.html`, `<!doctype html><meta charset="utf-8">${styles}<style>*{animation:none!important;transition:none!important}body{background:url(${name}-field.png) 0 0/${W}px ${H}px}</style><div id="layer">${mount.outerHTML}</div><script>${replay}</script>`)
process.exit(0)
