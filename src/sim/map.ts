import { lowwater } from '@sim/maps/lowwater'
import { spillway } from '@sim/maps/spillway'
import { valueNoise } from '@sim/rng'
import type { Vec2 } from '@sim/types'

export type MapId = 'longshadow' | 'glasscanyon' | 'trivium' | 'lowwater' | 'spillway'

export interface BaseSite extends Vec2 {
  facing: number
  start: number
}

export interface NodeSpot extends Vec2 {
  amount: number
}

export type District = 'warehouses' | 'quay' | 'works' | 'homes' | 'market' | 'crane' | 'shrine' | 'signal' | 'boats'

export interface CityBlock extends Vec2 {
  wide: number
  deep: number
  use: District
}

export interface MapInfo {
  id: MapId
  name: string
  blurb: string
  players: 2 | 3
  size: number
  hue: number
  built?: true
}

export interface GameMap extends MapInfo {
  heights: Float32Array
  blocked: Uint8Array
  buildable: Uint8Array
  bases: BaseSite[]
  nodes: NodeSpot[]
  vents: Vec2[]
  starts: Vec2[]
  blocks: CityBlock[]
}

type HeightOp = (x: number, y: number, current: number) => number

interface BaseSpec extends Vec2 {
  facing: number
  vents: number
  main: boolean
  amount: number
  center: boolean
  ventSide: number
}

const WALL = 3.1

export class MapBuilder {
  private readonly ops: HeightOp[] = []
  private readonly bases: BaseSpec[] = []
  private readonly blocks: CityBlock[] = []
  private readonly mid: number

  constructor(private readonly info: MapInfo, private readonly fold: number) {
    this.mid = info.size / 2
  }

  blob(cx: number, cy: number, r: number, level: number, rough = 1.6): this {
    this.ops.push((x, y, h) => {
      const wobble = (valueNoise(x * 0.23, y * 0.23, 7) - 0.5) * 2 * rough
      return Math.hypot(x - cx, y - cy) < r + wobble ? level : h
    })
    return this
  }

  ridge(ax: number, ay: number, bx: number, by: number, r: number, level = WALL, rough = 1.1): this {
    this.ops.push((x, y, h) => {
      const wobble = (valueNoise(x * 0.3, y * 0.3, 11) - 0.5) * 2 * rough
      return segmentDistance(x, y, ax, ay, bx, by).distance < r + wobble ? level : h
    })
    return this
  }

  ramp(ax: number, ay: number, bx: number, by: number, width: number, from: number, to: number): this {
    this.ops.push((x, y, h) => {
      const { distance, t, inside } = segmentDistance(x, y, ax, ay, bx, by)
      return inside && distance < width / 2 ? from + (to - from) * t : h
    })
    return this
  }

  terrace(x: number, y: number, wide: number, deep: number, level: number): this {
    this.ops.push((px, py, h) => (Math.abs(px - x) < wide / 2 && Math.abs(py - y) < deep / 2 ? level : h))
    return this
  }

  block(x: number, y: number, wide: number, deep: number, use: District): this {
    this.blocks.push({ x, y, wide, deep, use })
    return this
  }

  base(x: number, y: number, facing: number, options: Partial<Omit<BaseSpec, 'x' | 'y' | 'facing'>> = {}): this {
    this.bases.push({ x, y, facing, vents: 1, main: false, amount: 1100, center: false, ventSide: 1, ...options })
    return this
  }

  build(): GameMap {
    const { size } = this.info
    const heights = new Float32Array(size * size)
    for (let ty = 0; ty < size; ty++) {
      for (let tx = 0; tx < size; tx++) heights[ty * size + tx] = this.heightAt(tx + 0.5, ty + 0.5)
    }
    const map: GameMap = {
      ...this.info,
      heights,
      blocked: new Uint8Array(size * size),
      buildable: new Uint8Array(size * size),
      bases: [],
      nodes: [],
      vents: [],
      starts: [],
      blocks: [],
    }
    markCliffs(map)
    this.placeBlocks(map)
    this.placeBases(map)
    return map
  }

  private heightAt(x: number, y: number): number {
    const { size, players } = this.info
    let h = 1
    for (const op of this.ops) {
      for (let k = 0; k < this.fold; k++) {
        const p = this.rotate(x, y, -k)
        h = op(p.x, p.y, h)
      }
    }
    const wobble = this.info.built ? 0 : (valueNoise(x * 0.2, y * 0.2, 3) - 0.5) * 3
    const edge = players === 3 ? this.mid - 3 - Math.hypot(x - this.mid, y - this.mid) : Math.min(x, y, size - x, size - y) - 2.5
    return edge + wobble < 0.6 ? WALL : h
  }

  private rotate(x: number, y: number, steps: number): Vec2 {
    const a = (steps * Math.PI * 2) / this.fold
    const dx = x - this.mid
    const dy = y - this.mid
    return { x: this.mid + dx * Math.cos(a) - dy * Math.sin(a), y: this.mid + dx * Math.sin(a) + dy * Math.cos(a) }
  }

  private placeBlocks(map: GameMap): void {
    for (const spec of this.blocks) {
      for (let k = 0; k < this.fold; k++) {
        const { x, y } = this.rotate(spec.x, spec.y, k)
        map.blocks.push({ ...spec, x, y })
        for (let ty = Math.round(y - spec.deep / 2); ty < Math.round(y + spec.deep / 2); ty++) {
          for (let tx = Math.round(x - spec.wide / 2); tx < Math.round(x + spec.wide / 2); tx++) {
            map.blocked[ty * map.size + tx] = 1
            map.buildable[ty * map.size + tx] = 0
          }
        }
      }
    }
  }

  private placeBases(map: GameMap): void {
    for (const spec of this.bases) {
      const copies = spec.center ? 1 : this.fold
      for (let k = 0; k < copies; k++) {
        const p = this.rotate(spec.x, spec.y, k)
        const facing = spec.facing + (k * Math.PI * 2) / this.fold
        const x = Math.floor(p.x) + 0.5
        const y = Math.floor(p.y) + 0.5
        map.bases.push({ x, y, facing, start: spec.main ? map.starts.length : -1 })
        if (spec.main) map.starts.push({ x, y })
        this.placeResources(map, spec, x, y, facing)
      }
    }
  }

  private placeResources(map: GameMap, spec: BaseSpec, x: number, y: number, facing: number): void {
    const count = spec.center ? 12 : 8
    for (let i = 0; i < count; i++) {
      const angle = spec.center
        ? facing + (i / count) * Math.PI * 2
        : facing + ((i - (count - 1) / 2) / (count - 1)) * 2.05
      const r = spec.center ? 8 : 6.9 + (i % 2) * 0.9
      const nx = Math.floor(x + Math.cos(angle) * r) + 0.5
      const ny = Math.floor(y + Math.sin(angle) * r) + 0.5
      if (!map.nodes.some((n) => n.x === nx && n.y === ny)) map.nodes.push({ x: nx, y: ny, amount: spec.amount })
    }
    if (spec.center) return
    const ventAngles = spec.vents === 2 ? [1.75, -1.75] : [1.8 * spec.ventSide]
    for (const offset of ventAngles) {
      map.vents.push({
        x: Math.floor(x + Math.cos(facing + offset) * 7.4) + 0.5,
        y: Math.floor(y + Math.sin(facing + offset) * 7.4) + 0.5,
      })
    }
  }
}

const segmentDistance = (x: number, y: number, ax: number, ay: number, bx: number, by: number): { distance: number; t: number; inside: boolean } => {
  const dx = bx - ax
  const dy = by - ay
  const raw = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)
  const t = Math.max(0, Math.min(1, raw))
  return { distance: Math.hypot(x - ax - dx * t, y - ay - dy * t), t, inside: raw >= 0 && raw <= 1 }
}

const markCliffs = (map: GameMap): void => {
  const { size, heights, blocked, buildable } = map
  for (let ty = 0; ty < size; ty++) {
    for (let tx = 0; tx < size; tx++) {
      const i = ty * size + tx
      const h = heights[i] as number
      if (h >= 2.6 || tx === 0 || ty === 0 || tx === size - 1 || ty === size - 1) {
        blocked[i] = 1
        continue
      }
      let drop = 0
      let flat = true
      for (const [ox, oy] of NEIGHBOURS) {
        const n = heights[(ty + oy) * size + tx + ox] as number
        drop = Math.max(drop, h - n)
        if (Math.abs(n - h) > 0.02) flat = false
      }
      if (drop > 0.55) blocked[i] = 1
      else if (flat) buildable[i] = 1
    }
  }
}

const NEIGHBOURS: ReadonlyArray<readonly [number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]

export const MAP_INFO: Record<MapId, MapInfo> = {
  longshadow: { id: 'longshadow', name: 'Long Shadow', blurb: 'Glowing forests, high bases and a sunken centre.', players: 2, size: 116, hue: 0 },
  glasscanyon: { id: 'glasscanyon', name: 'Glass Canyon', blurb: 'Two camps in a tropical gorge. Expect early raids.', players: 2, size: 92, hue: 1 },
  trivium: { id: 'trivium', name: 'Trivium', blurb: 'Three mesas in the ruins of a steam-powered city.', players: 3, size: 136, hue: 2 },
  spillway: { id: 'spillway', name: 'The Spillway', blurb: 'Seize the dam or cross upriver to steal the rich mines.', players: 2, size: 120, hue: 1, built: true },
  lowwater: { id: 'lowwater', name: 'Low Water', blurb: 'A port built for a sea that never came. Fight through its streets and dry canals.', players: 2, size: 108, hue: 3, built: true },
}

const builders: Record<MapId, () => GameMap> = {
  longshadow: () =>
    new MapBuilder(MAP_INFO.longshadow, 2)
      .blob(22, 94, 18, 2)
      .blob(96, 96, 14, 2)
      .blob(58, 58, 16, 0)
      .ridge(66, 112, 68, 94, 2.4)
      .ridge(47, 76, 54, 78, 2.6)
      .ridge(14, 66, 26, 68, 2.2)
      .ridge(34, 44, 32, 54, 2.2)
      .blob(74, 72, 2.6, WALL, 0.8)
      .ramp(36, 87, 44, 87, 8, 2, 1)
      .ramp(86.5, 89, 76, 82, 9, 2, 1)
      .ramp(40, 64, 49, 61, 9, 1, 0)
      .ramp(63, 76, 61, 67, 9, 1, 0)
      .base(20, 96, Math.PI * 0.78, { main: true, vents: 2, amount: 1300 })
      .base(53, 98, Math.PI * 0.5)
      .base(17, 54, Math.PI)
      .base(98, 98, Math.PI * 0.25)
      .base(58.5, 58.5, 0, { center: true, amount: 700 })
      .build(),
  glasscanyon: () =>
    new MapBuilder(MAP_INFO.glasscanyon, 2)
      .blob(19, 72, 16, 2)
      .blob(46, 46, 11, 0)
      .ridge(54.5, 88, 57.5, 73, 2.2)
      .ridge(4, 48, 16, 48, 2.4)
      .ridge(30, 45, 27, 37, 2)
      .ramp(31, 65, 38, 62, 7, 2, 1)
      .ramp(35, 54, 41, 50, 8, 1, 0)
      .base(18, 74, Math.PI * 0.75, { main: true, vents: 2, amount: 1300 })
      .base(43, 77, Math.PI * 0.5, { ventSide: -1 })
      .base(13, 34, Math.PI)
      .build(),
  trivium: () =>
    new MapBuilder(MAP_INFO.trivium, 3)
      .blob(68, 114, 16, 2)
      .blob(68, 68, 17, 0)
      .ridge(88, 86, 95, 91, 2.6)
      .blob(108, 92, 2.6, WALL, 0.8)
      .ramp(80, 108, 87, 104, 8, 2, 1)
      .ramp(68, 92, 68, 82, 10, 1, 0)
      .base(68, 117, Math.PI * 0.5, { main: true, vents: 2, amount: 1300 })
      .base(97, 103, Math.PI * 0.27, { ventSide: -1 })
      .base(116, 77, Math.PI * 0.03)
      .base(68.5, 68.5, 0, { center: true, amount: 800 })
      .build(),
  spillway: () => spillway(new MapBuilder(MAP_INFO.spillway, 2)),
  lowwater: () => lowwater(new MapBuilder(MAP_INFO.lowwater, 2)),
}

const cache = new Map<MapId, GameMap>()

export const loadMap = (id: MapId): GameMap => {
  const existing = cache.get(id)
  if (existing) return existing
  const map = builders[id]()
  cache.set(id, map)
  return map
}

export const tileIndex = (map: Pick<MapInfo, 'size'>, x: number, y: number): number => {
  const tx = Math.max(0, Math.min(map.size - 1, Math.floor(x)))
  const ty = Math.max(0, Math.min(map.size - 1, Math.floor(y)))
  return ty * map.size + tx
}

export const heightAt = (map: GameMap, x: number, y: number): number => {
  const { size, heights } = map
  const fx = Math.max(0, Math.min(size - 1.001, x - 0.5))
  const fy = Math.max(0, Math.min(size - 1.001, y - 0.5))
  const ix = Math.floor(fx)
  const iy = Math.floor(fy)
  const u = fx - ix
  const v = fy - iy
  const i = iy * size + ix
  const a = heights[i] as number
  const b = heights[i + 1] as number
  const c = heights[i + size] as number
  const d = heights[i + size + 1] as number
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
