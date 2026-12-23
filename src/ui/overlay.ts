import type { Selection } from '@app/selection'
import type { Stage } from '@render/stage'
import type { Combatant, PlayerId } from '@sim/types'
import type { World } from '@sim/world'
import { HEALTH_LOW, healthColor, healthShare } from '@ui/health'

interface Floater {
  x: number
  y: number
  text: string
  color: string
  t: number
}

interface Pointer {
  x: number
  y: number
  t: number
}

const POINTER_SECONDS = 4
const NOTCH = 50
const POINTER_MARGIN = { side: 46, top: 76, bottom: 270, corner: 300, stack: 370 } as const

export interface DragBox {
  x0: number
  y0: number
  x1: number
  y1: number
}

export class Overlay {
  readonly canvas = document.createElement('canvas')
  private readonly ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D
  private floaters: Floater[] = []
  private pointers: Pointer[] = []
  private width = 1
  private height = 1
  showAll = false
  box: DragBox | null = null

  constructor(private readonly world: World, private readonly stage: Stage, private readonly selection: Selection, private readonly viewer: PlayerId | null) {
    this.canvas.className = 'overlay'
  }

  resize(width: number, height: number, ratio: number): void {
    this.width = width
    this.height = height
    this.canvas.width = width * ratio
    this.canvas.height = height * ratio
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  }

  float(x: number, y: number, text: string, color: string): void {
    this.floaters.push({ x, y, text, color, t: 0 })
  }

  point(x: number, y: number): void {
    const near = this.pointers.find((p) => Math.hypot(p.x - x, p.y - y) < 8)
    if (near) Object.assign(near, { x, y, t: Math.min(near.t, 0.6) })
    else this.pointers.push({ x, y, t: 0 })
  }

  draw(dt: number): void {
    const { ctx } = this
    ctx.clearRect(0, 0, this.width, this.height)
    for (const u of this.world.units) this.bar(u, u.def.height, 14 + u.def.radius * 26)
    for (const b of this.world.buildings) this.bar(b, b.def.height, 26 + b.def.size * 13)
    this.drawFloaters(dt)
    this.drawRallies()
    this.drawPointers(dt)
    if (!this.box) return
    const { x0, y0, x1, y1 } = this.box
    ctx.strokeStyle = 'rgba(140, 255, 190, 0.95)'
    ctx.fillStyle = 'rgba(140, 255, 190, 0.08)'
    ctx.lineWidth = 1.5
    ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0))
    ctx.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0))
  }

  private bar(e: Combatant, height: number, width: number): void {
    const selected = this.selection.ids.has(e.id)
    const building = e.kind === 'building' && e.progress < 1
    if (!selected && !this.showAll && e.hp >= e.maxHp * 0.995 && !building) return
    if (!this.stage.sees(e)) return
    const p = this.stage.project(e.x, this.stage.elevation(e) + height + 0.55, e.y)
    if (p.behind || p.x < -0.05 || p.x > 1.05 || p.y < -0.05 || p.y > 1.05) return
    const { ctx } = this
    const w = Math.round(width * (24 / this.stage.distance))
    const x = Math.round(p.x * this.width - w / 2)
    const y = Math.round(p.y * this.height)
    const share = healthShare(e)
    ctx.fillStyle = 'rgba(8, 7, 10, 0.86)'
    ctx.fillRect(x - 2, y - 2, w + 4, 8)
    const own = this.viewer === null || e.owner === this.viewer
    ctx.fillStyle = own ? healthColor(share) : HEALTH_LOW
    ctx.fillRect(x, y, w * share, 4)
    ctx.fillStyle = 'rgba(8, 7, 10, 0.6)'
    for (let mark = NOTCH; mark < e.maxHp; mark += NOTCH * Math.ceil(e.maxHp / (NOTCH * 10))) ctx.fillRect(Math.round(x + (w * mark) / e.maxHp), y, 1, 4)
    if (building) {
      ctx.fillStyle = 'rgba(8, 7, 10, 0.82)'
      ctx.fillRect(x - 2, y + 6, w + 4, 6)
      ctx.fillStyle = '#f3e9d4'
      ctx.fillRect(x, y + 7, w * e.progress, 3)
    }
    if (!selected || e.owner !== this.viewer) return
    const group = this.selection.groupOf(e.id)
    if (group < 0) return
    ctx.fillStyle = 'rgba(8, 7, 10, 0.86)'
    ctx.fillRect(x + w + 3, y - 5, 13, 14)
    ctx.font = '600 13px "Barlow Condensed"'
    ctx.fillStyle = '#f3e9d4'
    ctx.fillText(String(group), x + w + 7, y + 6)
  }

  private drawRallies(): void {
    const { ctx } = this
    for (const b of this.selection.ownBuildings) {
      if (!b.hasRally) continue
      const from = this.stage.project(b.x, this.stage.ground.heightAt(b.x, b.y), b.y)
      const to = this.stage.project(b.rallyX, this.stage.ground.heightAt(b.rallyX, b.rallyY), b.rallyY)
      if (from.behind || to.behind) continue
      ctx.strokeStyle = 'rgba(140, 255, 190, 0.55)'
      ctx.setLineDash([6, 6])
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(from.x * this.width, from.y * this.height)
      ctx.lineTo(to.x * this.width, to.y * this.height)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = '#8cffbe'
      ctx.beginPath()
      ctx.arc(to.x * this.width, to.y * this.height, 4, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  private drawPointers(dt: number): void {
    const { ctx } = this
    const { side, top, bottom, corner, stack } = POINTER_MARGIN
    for (const p of this.pointers) {
      p.t += dt
      const at = this.stage.project(p.x, this.stage.ground.heightAt(p.x, p.y), p.y)
      const flip = at.behind ? -1 : 1
      const dx = (at.x - 0.5) * this.width * flip
      const dy = (at.y - 0.5) * this.height * flip
      if (!at.behind && at.x > 0 && at.x < 1 && at.y > 0 && at.y < 1) continue
      const angle = Math.atan2(dy, dx)
      const x = Math.max(side, Math.min(this.width - side, this.width / 2 + dx))
      const y = Math.max(top, Math.min(this.height - (x < corner ? stack : bottom), this.height / 2 + dy))
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      ctx.globalAlpha = Math.min(1, POINTER_SECONDS - p.t) * (0.72 + 0.28 * Math.cos(p.t * 9))
      ctx.beginPath()
      ctx.moveTo(17, 0)
      ctx.lineTo(-11, -15)
      ctx.lineTo(-4, 0)
      ctx.lineTo(-11, 15)
      ctx.closePath()
      ctx.fillStyle = HEALTH_LOW
      ctx.strokeStyle = 'rgba(8, 7, 10, 0.9)'
      ctx.lineWidth = 3
      ctx.stroke()
      ctx.fill()
      ctx.restore()
    }
    this.pointers = this.pointers.filter((p) => p.t < POINTER_SECONDS)
  }

  private drawFloaters(dt: number): void {
    const { ctx } = this
    ctx.font = '600 15px "Barlow Condensed"'
    ctx.textAlign = 'center'
    for (const f of this.floaters) {
      f.t += dt
      const p = this.stage.project(f.x, this.stage.ground.heightAt(f.x, f.y) + 1.4 + f.t * 1.6, f.y)
      if (p.behind) continue
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2)
      ctx.fillStyle = 'rgba(8, 7, 10, 0.8)'
      ctx.fillText(f.text, p.x * this.width + 1, p.y * this.height + 1)
      ctx.fillStyle = f.color
      ctx.fillText(f.text, p.x * this.width, p.y * this.height)
    }
    ctx.globalAlpha = 1
    ctx.textAlign = 'left'
    this.floaters = this.floaters.filter((f) => f.t < 1.2)
  }
}
