import { PERFORMANCES } from '@guide/effects'
import { castOf, Scene, VIEW } from '@guide/stage/scene'
import { loadPicture, loadSprite } from '@guide/stage/sprite'
import type { ActionId, GuideId, GuideUnit } from '@guide/types'
import type { FactionId } from '@sim/types'
import { el } from '@ui/dom'

const STEP = 1 / 60
const LONGEST = 0.1
const ORDER: ActionId[] = ['move', 'attack', 'special', 'fall']
const FIELDS: Record<FactionId, string> = { lamplighter: 'field_dune.webp', gloam: 'field_ash.webp', keth: 'field_rust.webp' }
const KEY_MOMENT: Record<ActionId, number> = { move: 1.6, attack: 1.28, special: 1.1, fall: 2.4 }
const MELEE_MOMENT = 2.48

export const keyMoment = (id: GuideId, action: ActionId): number => (action === 'attack' && PERFORMANCES[id].melee ? MELEE_MOMENT : KEY_MOMENT[action])

export interface PlayerEvents {
  onAction: (action: ActionId) => void
  onPlaying: (playing: boolean) => void
}

export class Player {
  readonly canvas = el('canvas', 'field')
  playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
  repeat = false
  private scene: Scene | null = null
  private field: HTMLImageElement | null = null
  private last = 0
  private request = 0
  private visible = true
  private readonly sizes = new ResizeObserver(() => this.fit())
  private readonly sight = new IntersectionObserver(([entry]) => this.setVisible(entry?.isIntersecting ?? true))

  constructor(private readonly unit: GuideUnit, private readonly events: PlayerEvents) {
    this.canvas.setAttribute('role', 'img')
    this.canvas.setAttribute('aria-label', `${unit.name} in the field`)
    this.sizes.observe(this.canvas)
    this.sight.observe(this.canvas)
  }

  async load(): Promise<void> {
    const ids = castOf(this.unit.id)
    const [field, ...sprites] = await Promise.all([loadPicture(FIELDS[this.unit.faction]), ...ids.map(loadSprite)])
    this.field = field
    this.scene = new Scene(this.unit.id, new Map(ids.map((id, i) => [id, sprites[i]!])))
    this.fit()
    this.show(this.scene.action)
  }

  choose(action: ActionId): void {
    this.repeat = true
    this.show(action)
  }

  playAll(): void {
    this.repeat = false
    this.setPlaying(true)
    this.show('move')
  }

  setPlaying(playing: boolean): void {
    this.playing = playing
    this.events.onPlaying(playing)
    this.schedule()
  }

  destroy(): void {
    cancelAnimationFrame(this.request)
    this.sizes.disconnect()
    this.sight.disconnect()
    this.scene = null
  }

  private show(action: ActionId): void {
    if (!this.scene) return
    this.scene.start(action)
    if (!this.playing) for (let t = 0; t < keyMoment(this.unit.id, action); t += STEP) this.scene.advance(STEP)
    else this.scene.advance(STEP)
    this.events.onAction(action)
    this.paint()
    this.schedule()
  }

  private setVisible(visible: boolean): void {
    this.visible = visible
    this.schedule()
  }

  private schedule(): void {
    cancelAnimationFrame(this.request)
    this.last = 0
    if (this.playing && this.visible && this.scene) this.request = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number): void => {
    const { scene } = this
    if (!scene) return
    const elapsed = this.last ? Math.min(LONGEST, (now - this.last) / 1000) : STEP
    this.last = now
    scene.advance(elapsed)
    if (scene.finished) {
      const next = this.repeat ? scene.action : (ORDER[(ORDER.indexOf(scene.action) + 1) % ORDER.length] as ActionId)
      scene.start(next)
      scene.advance(STEP)
      this.events.onAction(next)
    }
    this.paint()
    this.request = requestAnimationFrame(this.tick)
  }

  private fit(): void {
    const width = Math.round(this.canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1))
    if (!width || this.canvas.width === width) return
    this.canvas.width = width
    this.canvas.height = Math.round((width * VIEW.height) / VIEW.width)
    this.paint()
  }

  private paint(): void {
    const ctx = this.canvas.getContext('2d')
    if (!ctx || !this.scene || !this.field) return
    const zoom = this.canvas.width / VIEW.width
    ctx.setTransform(zoom, 0, 0, zoom, 0, 0)
    ctx.imageSmoothingQuality = 'high'
    this.scene.draw(ctx, this.field)
  }
}
