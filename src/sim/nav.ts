import type { GameMap } from '@sim/map'
import type { Vec2 } from '@sim/types'

const UNREACHED = 65535
const BUCKETS = 16

export interface FlowField {
  key: number
  dist: Uint16Array
  version: number
  used: number
  goalX: number
  goalY: number
  half: number
  wide: boolean
}

export class NavGrid {
  readonly size: number
  readonly blocked: Uint8Array
  readonly wide: Uint8Array
  version = 1
  private readonly fields = new Map<number, FlowField>()
  private readonly buckets: number[][] = Array.from({ length: BUCKETS }, () => [])
  private clock = 0
  private budget = 0

  constructor(map: GameMap) {
    this.size = map.size
    this.blocked = new Uint8Array(map.blocked)
    this.wide = new Uint8Array(map.blocked.length)
    this.rebuildWide(0, 0, this.size - 1, this.size - 1)
  }

  beginTick(): void {
    this.clock++
    this.budget = 2
  }

  setRect(cx: number, cy: number, size: number, value: number): void {
    const x0 = Math.round(cx - size / 2)
    const y0 = Math.round(cy - size / 2)
    for (let y = y0; y < y0 + size; y++) {
      for (let x = x0; x < x0 + size; x++) this.blocked[y * this.size + x] = value
    }
    this.rebuildWide(x0 - 1, y0 - 1, x0 + size, y0 + size)
    this.version++
  }

  isBlocked(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return true
    return this.blocked[Math.floor(y) * this.size + Math.floor(x)] !== 0
  }

  nearestFree(x: number, y: number, maxRadius = 14, wide = false): Vec2 | null {
    const grid = wide ? this.wide : this.blocked
    const tx = Math.floor(x)
    const ty = Math.floor(y)
    let best: Vec2 | null = null
    let bestDistance = Infinity
    for (let r = 0; r <= maxRadius; r++) {
      if (best && r > bestDistance + 1) break
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue
          const nx = tx + ox
          const ny = ty + oy
          if (nx < 0 || ny < 0 || nx >= this.size || ny >= this.size || grid[ny * this.size + nx]) continue
          const d = Math.hypot(nx + 0.5 - x, ny + 0.5 - y)
          if (d < bestDistance) {
            bestDistance = d
            best = { x: nx + 0.5, y: ny + 0.5 }
          }
        }
      }
    }
    return best
  }

  lineClear(x0: number, y0: number, x1: number, y1: number, radius: number, wide: boolean): boolean {
    const grid = wide ? this.wide : this.blocked
    const dx = x1 - x0
    const dy = y1 - y0
    const length = Math.hypot(dx, dy)
    if (length < 0.01) return true
    const steps = Math.ceil(length / 0.45)
    const px = (-dy / length) * radius
    const py = (dx / length) * radius
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const x = x0 + dx * t
      const y = y0 + dy * t
      if (this.solid(grid, x + px, y + py) || this.solid(grid, x - px, y - py)) return false
    }
    return true
  }

  field(goalX: number, goalY: number, half: number, wide: boolean): FlowField {
    const tile = Math.floor(goalY) * this.size + Math.floor(goalX)
    const key = (tile * 8 + Math.ceil(half)) * 2 + (wide ? 1 : 0)
    let field = this.fields.get(key)
    if (!field) {
      this.evict()
      field = { key, dist: new Uint16Array(this.size * this.size), version: 0, used: 0, goalX, goalY, half, wide }
      this.fields.set(key, field)
      this.solve(field)
    } else if (field.version !== this.version && this.budget > 0) {
      this.budget--
      this.solve(field)
    }
    field.used = this.clock
    return field
  }

  reachable(field: FlowField, x: number, y: number): boolean {
    return field.dist[Math.floor(y) * this.size + Math.floor(x)] !== UNREACHED
  }

  distance(field: FlowField, x: number, y: number): number {
    return (field.dist[Math.floor(y) * this.size + Math.floor(x)] as number) / 10
  }

  waypoint(field: FlowField, x: number, y: number, radius: number, out: Vec2): boolean {
    const { size } = this
    const dist = field.dist
    let tx = Math.floor(x)
    let ty = Math.floor(y)
    let current = dist[ty * size + tx] as number
    if (current === UNREACHED) {
      const entry = this.nearestReached(dist, tx, ty)
      if (entry < 0) return false
      out.x = (entry % size) + 0.5
      out.y = Math.floor(entry / size) + 0.5
      return true
    }
    out.x = tx + 0.5
    out.y = ty + 0.5
    const slack = Math.min(radius, 0.42)
    for (let step = 0; step < 16 && current > 0; step++) {
      let best = current
      let bx = tx
      let by = ty
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (!ox && !oy) continue
          const nx = tx + ox
          const ny = ty + oy
          if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue
          const d = dist[ny * size + nx] as number
          if (d >= best) continue
          if (ox && oy && (dist[ty * size + nx] === UNREACHED || dist[ny * size + tx] === UNREACHED)) continue
          best = d
          bx = nx
          by = ny
        }
      }
      if (best === current) break
      tx = bx
      ty = by
      current = best
      if (step > 0 && !this.lineClear(x, y, tx + 0.5, ty + 0.5, slack, false)) break
      out.x = tx + 0.5
      out.y = ty + 0.5
    }
    return true
  }

  private nearestReached(dist: Uint16Array, tx: number, ty: number): number {
    for (let r = 1; r <= 4; r++) {
      let best = -1
      let bestDist = UNREACHED
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          const nx = tx + ox
          const ny = ty + oy
          if (nx < 0 || ny < 0 || nx >= this.size || ny >= this.size) continue
          const d = dist[ny * this.size + nx] as number
          if (d < bestDist) {
            bestDist = d
            best = ny * this.size + nx
          }
        }
      }
      if (best >= 0) return best
    }
    return -1
  }

  private solid(grid: Uint8Array, x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return true
    return grid[Math.floor(y) * this.size + Math.floor(x)] !== 0
  }

  private evict(): void {
    if (this.fields.size < 140) return
    let oldest: FlowField | null = null
    for (const f of this.fields.values()) if (!oldest || f.used < oldest.used) oldest = f
    if (oldest) this.fields.delete(oldest.key)
  }

  private rebuildWide(x0: number, y0: number, x1: number, y1: number): void {
    const { size, blocked, wide } = this
    for (let y = Math.max(0, y0); y <= Math.min(size - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(size - 1, x1); x++) {
        let solid = 0
        for (let oy = -1; oy <= 1 && !solid; oy++) {
          for (let ox = -1; ox <= 1 && !solid; ox++) {
            const nx = x + ox
            const ny = y + oy
            if (nx < 0 || ny < 0 || nx >= size || ny >= size || blocked[ny * size + nx]) solid = 1
          }
        }
        wide[y * size + x] = solid
      }
    }
  }

  private seed(field: FlowField, grid: Uint8Array): void {
    const { size, buckets } = this
    const first = buckets[0] as number[]
    const gx = Math.floor(field.goalX)
    const gy = Math.floor(field.goalY)
    if (field.half > 0) {
      const pad = field.wide ? 2 : 1
      const x0 = Math.round(field.goalX - field.half) - pad
      const y0 = Math.round(field.goalY - field.half) - pad
      const span = Math.round(field.half * 2) + pad * 2
      for (let y = y0; y < y0 + span; y++) {
        for (let x = x0; x < x0 + span; x++) {
          if (x < 0 || y < 0 || x >= size || y >= size) continue
          const i = y * size + x
          if (grid[i]) continue
          field.dist[i] = 0
          first.push(i)
        }
      }
      if (first.length) return
    }
    const free = grid[gy * size + gx] ? this.nearestFree(field.goalX, field.goalY, 14, field.wide) : { x: gx, y: gy }
    if (!free) return
    const i = Math.floor(free.y) * size + Math.floor(free.x)
    field.dist[i] = 0
    first.push(i)
  }

  private solve(field: FlowField): void {
    const { size, buckets } = this
    const { dist } = field
    const grid = field.wide ? this.wide : this.blocked
    dist.fill(UNREACHED)
    for (const b of buckets) b.length = 0
    this.seed(field, grid)
    let cost = 0
    let idle = 0
    while (idle <= BUCKETS) {
      const bucket = buckets[cost % BUCKETS] as number[]
      if (!bucket.length) {
        cost++
        idle++
        continue
      }
      idle = 0
      while (bucket.length) {
        const i = bucket.pop() as number
        if (dist[i] !== cost) continue
        const x = i % size
        const y = (i - x) / size
        const w = x > 0 && !grid[i - 1]
        const e = x < size - 1 && !grid[i + 1]
        const n = y > 0 && !grid[i - size]
        const s = y < size - 1 && !grid[i + size]
        if (w) this.relax(dist, i - 1, cost + 10)
        if (e) this.relax(dist, i + 1, cost + 10)
        if (n) this.relax(dist, i - size, cost + 10)
        if (s) this.relax(dist, i + size, cost + 10)
        if (n && w && !grid[i - size - 1]) this.relax(dist, i - size - 1, cost + 14)
        if (n && e && !grid[i - size + 1]) this.relax(dist, i - size + 1, cost + 14)
        if (s && w && !grid[i + size - 1]) this.relax(dist, i + size - 1, cost + 14)
        if (s && e && !grid[i + size + 1]) this.relax(dist, i + size + 1, cost + 14)
      }
      cost++
    }
    field.version = this.version
  }

  private relax(dist: Uint16Array, i: number, cost: number): void {
    if (cost >= (dist[i] as number)) return
    dist[i] = cost
    ;(this.buckets[cost % BUCKETS] as number[]).push(i)
  }
}
