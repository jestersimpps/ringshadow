import type { Unit } from '@sim/types'

const CELL = 4

export class SpatialHash {
  private readonly cells: Unit[][]
  private readonly width: number

  constructor(size: number) {
    this.width = Math.ceil(size / CELL)
    this.cells = Array.from({ length: this.width * this.width }, () => [])
  }

  rebuild(units: readonly Unit[]): void {
    for (const c of this.cells) c.length = 0
    for (const u of units) if (!u.dead) (this.cells[this.index(u.x, u.y)] as Unit[]).push(u)
  }

  query(x: number, y: number, r: number, visit: (u: Unit) => void): void {
    const x0 = this.clamp((x - r) / CELL)
    const x1 = this.clamp((x + r) / CELL)
    const y0 = this.clamp((y - r) / CELL)
    const y1 = this.clamp((y + r) / CELL)
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        for (const u of this.cells[cy * this.width + cx] as Unit[]) if (!u.dead) visit(u)
      }
    }
  }

  private clamp(v: number): number {
    return Math.max(0, Math.min(this.width - 1, Math.floor(v)))
  }

  private index(x: number, y: number): number {
    return this.clamp(y / CELL) * this.width + this.clamp(x / CELL)
  }
}
