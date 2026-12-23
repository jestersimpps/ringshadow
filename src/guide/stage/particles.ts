import type { Spray } from '@guide/effects'
import type { Point } from '@guide/stage/sprite'

interface Particle {
  x: number
  y: number
  height: number
  vx: number
  vy: number
  climb: number
  age: number
  life: number
  size: number
  spray: Spray
}

const GRAVITY = 300
const PUFF_SIZE = 12
const puffs = new Map<string, HTMLCanvasElement>()

export const softDot = (color: string): HTMLCanvasElement => {
  const known = puffs.get(color)
  if (known) return known
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  const fill = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  fill.addColorStop(0, color)
  fill.addColorStop(0.45, `${color}88`)
  fill.addColorStop(1, `${color}00`)
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, 64, 64)
  puffs.set(color, canvas)
  return canvas
}

export class Particles {
  private items: Particle[] = []

  constructor(private readonly random: () => number) {}

  emit(spray: Spray, at: Point, height: number, scale = 1): void {
    for (let i = 0; i < spray.count; i++) {
      const angle = this.random() * Math.PI * 2
      const speed = spray.speed * (0.3 + this.random() * 0.7)
      this.items.push({
        x: at.x + (this.random() - 0.5) * (spray.wide ?? 24) * scale,
        y: at.y,
        height: height * (0.7 + this.random() * 0.6),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.5,
        climb: (spray.rise ?? 30) * (0.5 + this.random()),
        age: 0,
        life: (spray.life ?? 0.8) * (0.6 + this.random() * 0.6),
        size: (spray.size ?? 4) * (0.6 + this.random() * 0.8),
        spray,
      })
    }
  }

  flame(from: Point, to: Point, inner: string, outer: string): void {
    const angle = Math.atan2(to.y - from.y, to.x - from.x)
    for (let i = 0; i < 6; i++) {
      const away = angle + (this.random() - 0.5) * 0.42
      const speed = 330 + this.random() * 220
      const color = this.random() < 0.4 ? inner : outer
      this.items.push({ x: from.x, y: from.y, height: 0, vx: Math.cos(away) * speed, vy: Math.sin(away) * speed, climb: 14, age: 0, life: 0.32 + this.random() * 0.22, size: 15 + this.random() * 13, spray: { color, at: 'muzzle', count: 1, speed, solid: true } })
    }
  }

  advance(dt: number): void {
    for (const p of this.items) {
      p.age += dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.height += p.climb * dt
      const drag = Math.exp(-dt * (p.spray.solid ? 1.6 : 2.4))
      p.vx *= drag
      p.vy *= drag
      if (p.spray.solid && p.size < PUFF_SIZE) p.climb -= GRAVITY * dt
      if (p.height < 0) {
        p.height = 0
        p.climb = 0
      }
    }
    this.items = this.items.filter((p) => p.age < p.life)
  }

  draw(ctx: CanvasRenderingContext2D, solid: boolean): void {
    ctx.save()
    if (!solid) ctx.globalCompositeOperation = 'lighter'
    for (const p of this.items) {
      if ((p.spray.solid ?? false) !== solid) continue
      const share = p.age / p.life
      ctx.globalAlpha = Math.min(1, (1 - share) * 1.6) * (p.size >= PUFF_SIZE ? 0.32 : 0.9)
      const grown = p.size * (p.size >= PUFF_SIZE ? 1 + share * 1.5 : 1)
      if (solid && p.size < PUFF_SIZE) {
        ctx.fillStyle = p.spray.color
        ctx.beginPath()
        ctx.arc(p.x, p.y - p.height, grown * 0.5, 0, Math.PI * 2)
        ctx.fill()
      } else ctx.drawImage(softDot(p.spray.color), p.x - grown * 1.4, p.y - p.height - grown * 1.4, grown * 2.8, grown * 2.8)
    }
    ctx.restore()
  }
}
