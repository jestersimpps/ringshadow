import { heightAt } from '@sim/map'
import type { PlayerId } from '@sim/types'
import type { World } from '@sim/world'
import { MAP_THEMES, playerCss, type MapTheme } from '@render/palette'
import type { Stage } from '@render/stage'
import { plannedSites } from '@sim/placement'

interface Ping {
  x: number
  y: number
  t: number
  color: string
}

const hex = (v: number): [number, number, number] => [(v >> 16) & 255, (v >> 8) & 255, v & 255]

const INK = 'rgba(8, 7, 10, 0.85)'

export class Minimap {
  readonly canvas = document.createElement('canvas')
  private readonly ctx: CanvasRenderingContext2D
  private readonly terrain: HTMLCanvasElement
  private readonly veil: HTMLCanvasElement
  private readonly veilCtx: CanvasRenderingContext2D
  private readonly veilData: ImageData
  private pings: Ping[] = []

  constructor(private readonly world: World, private readonly stage: Stage, private readonly viewer: PlayerId | null, readonly pixels: number) {
    this.canvas.width = this.canvas.height = pixels * 2
    this.ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D
    const { size } = world.map
    this.terrain = this.paintTerrain(size)
    this.veil = document.createElement('canvas')
    this.veil.width = this.veil.height = size
    this.veilCtx = this.veil.getContext('2d') as CanvasRenderingContext2D
    this.veilData = this.veilCtx.createImageData(size, size)
  }

  ping(x: number, y: number, color: string): void {
    this.pings.push({ x, y, t: 0, color })
  }

  toWorld(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect()
    const { size } = this.world.map
    return { x: ((clientX - r.left) / r.width) * size, y: ((clientY - r.top) / r.height) * size }
  }

  draw(dt: number): void {
    const { ctx, world } = this
    const { size } = world.map
    const k = this.canvas.width / size
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(this.terrain, 0, 0, this.canvas.width, this.canvas.height)
    this.paintVeil(size)
    ctx.drawImage(this.veil, 0, 0, this.canvas.width, this.canvas.height)
    const player = this.viewer === null ? null : world.player(this.viewer)
    const known = (x: number, y: number): boolean => !player || player.explored[world.tile(x, y)] !== 0
    for (const n of world.nodes) if (known(n.x, n.y)) this.gem(n.x * k, n.y * k, 4.5, '#c9dcf6')
    for (const v of world.vents) if (known(v.x, v.y)) this.gem(v.x * k, v.y * k, 7, '#63ffb0')
    for (const b of world.buildings) {
      if (!this.stage.sees(b)) continue
      this.block(b.x, b.y, b.def.size, playerCss(b.owner), k)
    }
    if (player) {
      for (const g of player.ghosts.values()) {
        const live = world.combatant(g.id)
        if (!live || !this.stage.sees(live)) this.block(g.x, g.y, g.def.size, `${playerCss(g.owner)}99`, k)
      }
      for (const site of plannedSites(world, player.id)) this.outline(site.x, site.y, site.def.size, playerCss(player.id), k)
    }
    for (const u of world.units) {
      if (!this.stage.sees(u)) continue
      this.dot(u.x * k, u.y * k, 2.6 + u.def.radius * 2.4, playerCss(u.owner))
    }
    this.drawPings(dt, k)
    this.drawFrustum(k)
  }

  private block(x: number, y: number, size: number, color: string, k: number): void {
    const s = size * k * 0.96
    this.ctx.fillStyle = INK
    this.ctx.fillRect(x * k - s / 2 - 1.5, y * k - s / 2 - 1.5, s + 3, s + 3)
    this.ctx.fillStyle = color
    this.ctx.fillRect(x * k - s / 2, y * k - s / 2, s, s)
  }

  private outline(x: number, y: number, size: number, color: string, k: number): void {
    const s = size * k * 0.96
    this.ctx.lineWidth = 2
    this.ctx.strokeStyle = color
    this.ctx.strokeRect(x * k - s / 2, y * k - s / 2, s, s)
  }

  private dot(x: number, y: number, radius: number, color: string): void {
    const { ctx } = this
    ctx.beginPath()
    ctx.arc(x, y, radius + 1.2, 0, Math.PI * 2)
    ctx.fillStyle = INK
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }

  private gem(x: number, y: number, radius: number, color: string): void {
    const { ctx } = this
    ctx.beginPath()
    ctx.moveTo(x, y - radius)
    ctx.lineTo(x + radius, y)
    ctx.lineTo(x, y + radius)
    ctx.lineTo(x - radius, y)
    ctx.closePath()
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = color
    ctx.fill()
  }

  private paintTerrain(size: number): HTMLCanvasElement {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
    const image = ctx.createImageData(size, size)
    const theme = MAP_THEMES[this.world.map.hue] as MapTheme
    const [low, mid, high, rock] = [hex(theme.low), hex(theme.mid), hex(theme.high), hex(theme.wall)] as const
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x
        const h = heightAt(this.world.map, x + 0.5, y + 0.5)
        const c = this.world.map.blocked[i] ? rock : h < 0.5 ? low : h < 1.5 ? mid : high
        image.data.set([c[0] * 0.62, c[1] * 0.62, c[2] * 0.62, 255], i * 4)
      }
    }
    ctx.putImageData(image, 0, 0)
    return canvas
  }

  private paintVeil(size: number): void {
    const { data } = this.veilData
    const player = this.viewer === null ? null : this.world.player(this.viewer)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x
        const alpha = !player || player.visible[i] ? 0 : player.explored[i] ? 105 : 238
        data[i * 4] = 8
        data[i * 4 + 1] = 8
        data[i * 4 + 2] = 26
        data[i * 4 + 3] = alpha
      }
    }
    this.veilCtx.putImageData(this.veilData, 0, 0)
  }

  private drawPings(dt: number, k: number): void {
    const { ctx } = this
    for (const p of this.pings) {
      p.t += dt
      const wave = (p.t * 1.4) % 1
      ctx.strokeStyle = p.color
      ctx.globalAlpha = 1 - wave
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(p.x * k, p.y * k, 6 + wave * 34, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    this.pings = this.pings.filter((p) => p.t < 3.2)
  }

  private drawFrustum(k: number): void {
    const { ctx } = this
    const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const
    ctx.lineJoin = 'round'
    ctx.beginPath()
    corners.forEach(([x, y], i) => {
      const p = this.stage.groundPoint(x, y)
      if (i === 0) ctx.moveTo(p.x * k, p.y * k)
      else ctx.lineTo(p.x * k, p.y * k)
    })
    ctx.closePath()
    ctx.strokeStyle = INK
    ctx.lineWidth = 6
    ctx.stroke()
    ctx.strokeStyle = '#fff6e2'
    ctx.lineWidth = 3
    ctx.stroke()
  }
}
