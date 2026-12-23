import type * as THREE from 'three'
import { GRID_KEYS, type GridKey, type PointerMode } from '@app/controls'
import { Guide } from '@app/guide'
import { Selection } from '@app/selection'
import type { Settings } from '@app/settings'
import type { SoundSystem } from '@audio/sound'
import { Stage, type SpriteArt } from '@render/stage'
import { AiController, type Difficulty } from '@sim/ai'
import { ABILITIES, BUILDINGS, FACTIONS, UPGRADES } from '@sim/factions'
import type { MapId } from '@sim/map'
import { canPlace, overlaps, plannedSites, snapSite, ventAt } from '@sim/placement'
import type { BuildingId, Command, DenyReason, Entity, EntityId, FactionId, PlayerId, SimEvent, Unit, Vec2 } from '@sim/types'
import { DT, World } from '@sim/world'
import { el } from '@ui/dom'
import { Hud } from '@ui/hud/hud'
import { Minimap } from '@ui/minimap'
import { Overlay } from '@ui/overlay'
import type { PortraitSet } from '@ui/portraits'

export interface MatchConfig {
  map: MapId
  factions: FactionId[]
  viewer: PlayerId | null
  difficulty: Difficulty
}

export interface SessionHooks {
  menu: () => void
  over: (world: World, viewer: PlayerId | null) => void
}

const DENIALS: Record<DenyReason, string> = {
  iron: 'Not enough skyiron',
  phosphor: 'Not enough phosphor',
  roster: 'Roster is full. Build more housing',
  placement: 'Cannot build there',
  requires: 'Something else must be built first',
  queue: 'The queue is full',
  cooldown: 'Not ready yet',
}

const EDGE = 6
const PAN_SPEED = 30
const DRAG_THRESHOLD = 6

export class Session {
  readonly world: World
  readonly stage: Stage
  readonly root = el('div', 'session')
  paused = false
  private readonly bots: AiController[]
  private readonly selection: Selection
  private readonly overlay: Overlay
  private readonly minimap: Minimap
  private readonly hud: Hud
  private readonly guide: Guide | null
  private readonly abort = new AbortController()
  private readonly keys = new Set<string>()
  private mode: PointerMode = { kind: 'normal' }
  private building = false
  private accumulator = 0
  private hudClock = 0
  private mapClock = 0
  private pointer = { x: -1, y: -1, inside: false, shift: false }
  private drag: { x: number; y: number; button: number; focusX: number; focusZ: number } | null = null
  private lastClick = { at: 0, id: 0 }
  private lastRecall = { at: 0, slot: -1 }
  private alert: { x: number; y: number } | null = null
  private idleIndex = 0
  private tension = 0
  private ended = false

  constructor(
    renderer: THREE.WebGLRenderer,
    private readonly canvas: HTMLCanvasElement,
    private readonly config: MatchConfig,
    private readonly settings: Settings,
    private readonly sound: SoundSystem,
    portraits: PortraitSet,
    private readonly hooks: SessionHooks,
    art: SpriteArt,
  ) {
    const seed = Math.floor(Math.random() * 1e6)
    this.world = new World({ map: config.map, seed, players: config.factions.map((faction) => ({ faction, name: FACTIONS[faction].name })) })
    this.bots = config.factions.flatMap((_, i) => (i === config.viewer ? [] : [new AiController(this.world, i, config.difficulty, seed)]))
    this.stage = new Stage(renderer, this.world, {
      ...art, viewer: config.viewer, width: window.innerWidth, height: window.innerHeight, pixelRatio: this.pixelRatio(),
    })
    this.selection = new Selection(this.world, config.viewer)
    this.stage.selected = this.selection.ids
    this.overlay = new Overlay(this.world, this.stage, this.selection, config.viewer)
    this.minimap = new Minimap(this.world, this.stage, config.viewer, 224)
    const player = config.viewer === null ? null : this.world.player(config.viewer)
    if (player) sound.faction = player.faction
    this.hud = new Hud(this.world, player, this.selection, portraits, {
      card: () =>
        player && {
          world: this.world, player, selection: this.selection, portraits, mode: this.mode, building: this.building,
          setMode: (m) => this.setMode(m),
          setBuilding: (open) => {
            this.building = open
          },
          issue: (c) => this.issue(c),
        },
      focus: (x, y) => this.stage.lookAt(x, y),
      select: (ids) => this.select(ids),
      inspect: (id) => this.inspect(id),
      recall: (slot, centre) => this.recallGroup(slot, centre),
      cancelQueue: (building, index) => this.issue({ kind: 'cancel', building, index }),
      menu: () => this.hooks.menu(),
      idleWorker: () => this.nextIdleWorker(),
      army: () => this.selectArmy(),
    }, this.minimap.canvas)
    this.guide = player && settings.guide ? new Guide(this.world, player) : null
    if (this.guide) this.hud.dock(this.guide.root)
    this.root.append(this.overlay.canvas, this.hud.root)
    this.resize()
    this.listen()
    if (player) this.hud.announce(FACTIONS[player.faction].name, FACTIONS[player.faction].creed)
  }

  frame(dt: number): void {
    const step = Math.min(dt, 0.1)
    this.pan(step)
    if (!this.paused) this.advance(step * this.settings.speed)
    this.selection.prune()
    this.updateHover()
    this.updateSite()
    this.stage.update(this.paused ? 0 : step * this.settings.speed, Math.min(1, this.accumulator / DT))
    this.stage.render()
    this.overlay.draw(step)
    this.hud.animate()
    this.hudClock += step
    this.mapClock += step
    if (this.hudClock > 0.08) {
      this.hudClock = 0
      this.hud.refresh()
      this.guide?.update()
    }
    if (this.mapClock > 0.1) {
      this.minimap.draw(this.mapClock)
      this.mapClock = 0
    }
    this.tension = Math.max(0, this.tension - step * 0.08)
    this.sound.mood(this.tension)
  }

  resize(): void {
    const { innerWidth: w, innerHeight: h } = window
    this.stage.resize(w, h, this.pixelRatio())
    this.overlay.resize(w, h, Math.min(2, window.devicePixelRatio))
  }

  dispose(): void {
    this.abort.abort()
    this.stage.dispose()
    this.root.remove()
    this.canvas.style.cursor = ''
  }

  surrender(): void {
    if (this.config.viewer === null) return
    this.issue({ kind: 'surrender' })
    this.paused = false
  }

  private pixelRatio(): number {
    return this.settings.quality === 'high' ? Math.min(2, window.devicePixelRatio) : Math.min(1, window.devicePixelRatio)
  }

  private advance(dt: number): void {
    this.accumulator += dt
    let guard = 0
    while (this.accumulator >= DT && guard++ < 6) {
      this.accumulator -= DT
      for (const b of this.bots) b.update()
      this.world.step()
      this.stage.consume(this.world.events)
      for (const e of this.world.events) this.hear(e)
    }
    if (guard > 6) this.accumulator = 0
    if (this.ended) return
    const viewer = this.config.viewer
    const lost = viewer !== null && !this.world.player(viewer).alive
    if (this.world.winner === null && !lost) return
    this.ended = true
    window.setTimeout(() => this.hooks.over(this.world, viewer), 1800)
  }

  private hear(e: SimEvent): void {
    const viewer = this.config.viewer
    const mine = 'owner' in e && e.owner === viewer
    switch (e.kind) {
      case 'denied':
        if (!mine) return
        this.refuse(e.reason)
        if (e.reason === 'iron' || e.reason === 'phosphor' || e.reason === 'roster') this.hud.shortage(e.reason)
        return
      case 'underAttack':
        if (!mine) return
        this.tension = 1
        this.alert = { x: e.x, y: e.y }
        this.minimap.ping(e.x, e.y, '#ff5a4a')
        this.raiseAlarm(e.x, e.y, e.building)
        return
      case 'buildingDone':
        if (!mine) return
        this.sound.ui('complete')
        return
      case 'researched':
        if (!mine) return
        this.sound.ui('research')
        this.hud.toast(`${UPGRADES[e.upgrade].name} complete`)
        return
      case 'bounty':
        if (mine) this.overlay.float(e.x, e.y, `+${e.amount}`, '#b9cbe2')
        return
      case 'eliminated':
        if (!mine) this.hud.announce(FACTIONS[this.world.player(e.owner).faction].name, 'has been wiped out')
        return
      case 'fire':
      case 'impact':
      case 'death':
      case 'cast':
      case 'mined':
      case 'lands':
      case 'burst':
      case 'ping':
      case 'swallowed':
      case 'vanished':
      case 'passed':
      case 'domeBroken':
      case 'litter': {
        const visible = viewer === null || this.world.player(viewer).visible[this.world.tile(e.x, e.y)] !== 0
        if (!visible) return
        const dx = e.x - this.stage.focus.x
        const dy = e.y - this.stage.focus.z
        const near = Math.max(0, 1 - Math.hypot(dx, dy) / (this.stage.distance * 1.15))
        if (e.kind === 'fire') this.tension = Math.min(1, this.tension + near * 0.03)
        this.sound.event(e, near * near, dx / 24, this.settings.speed)
        return
      }
      default:
    }
  }

  private raiseAlarm(x: number, y: number, building: boolean): void {
    if (!this.offscreen(x, y)) {
      this.hud.alarm(null, x, y)
      return
    }
    this.sound.ui('alert')
    this.overlay.point(x, y)
    this.hud.alarm(building ? 'Base under attack' : 'Units under attack', x, y)
  }

  private offscreen(x: number, y: number): boolean {
    const p = this.stage.project(x, this.stage.ground.heightAt(x, y), y)
    return p.behind || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 0.8
  }

  private issue(command: Command): void {
    if (this.config.viewer !== null) this.world.issue(this.config.viewer, command)
  }

  private setMode(mode: PointerMode): void {
    this.mode = mode
    this.canvas.style.cursor = mode.kind === 'normal' ? '' : 'crosshair'
    if (mode.kind !== 'place') this.stage.site = null
  }

  private select(ids: Iterable<EntityId>): void {
    this.selection.set(ids)
    this.afterSelect()
  }

  private afterSelect(): void {
    this.building = false
    this.setMode({ kind: 'normal' })
    if (this.selection.ids.size) this.sound.ui('select')
  }

  private listen(): void {
    const { signal } = this.abort
    const on = <K extends keyof WindowEventMap>(type: K, handler: (e: WindowEventMap[K]) => void): void => window.addEventListener(type, handler, { signal })
    on('resize', () => this.resize())
    on('keydown', (e) => this.keyDown(e))
    on('keyup', (e) => {
      this.keys.delete(e.code)
      if (e.key === 'Alt') this.overlay.showAll = false
    })
    on('blur', () => {
      this.keys.clear()
      this.overlay.showAll = false
      this.pointer.inside = false
    })
    on('pointermove', (e) => this.pointerMove(e))
    on('pointerup', (e) => this.pointerUp(e))
    document.documentElement.addEventListener('pointerleave', () => (this.pointer.inside = false), { signal })
    this.canvas.addEventListener('pointerdown', (e) => this.pointerDown(e), { signal })
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
    this.root.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
    this.canvas.addEventListener('wheel', (e) => this.zoom(e), { signal, passive: false })
    const map = this.minimap.canvas
    map.addEventListener('pointerdown', (e) => this.minimapDown(e), { signal })
    map.addEventListener('pointermove', (e) => {
      if (e.buttons === 1 && this.mode.kind === 'normal') this.lookFromMinimap(e)
    }, { signal })
  }

  private zoom(e: WheelEvent): void {
    e.preventDefault()
    this.stage.distance = Math.max(11, Math.min(38, this.stage.distance * Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0012))))
  }

  private minimapDown(e: PointerEvent): void {
    e.preventDefault()
    const p = this.minimap.toWorld(e.clientX, e.clientY)
    if (e.button === 2 || (e.button === 0 && e.ctrlKey)) this.contextOrder(p.x, p.y, null, e.shiftKey)
    else if (this.mode.kind === 'target' || this.mode.kind === 'cast') this.resolveMode(p.x, p.y, null, e.shiftKey)
    else this.lookFromMinimap(e)
  }

  private lookFromMinimap(e: PointerEvent): void {
    const p = this.minimap.toWorld(e.clientX, e.clientY)
    this.stage.lookAt(p.x, p.y)
  }

  private pointerDown(e: PointerEvent): void {
    this.sound.unlock()
    if (this.paused) return
    const right = e.button === 2 || (e.button === 0 && e.ctrlKey)
    const at = this.worldAt(e.clientX, e.clientY)
    if (e.button === 1) {
      e.preventDefault()
      this.drag = { x: e.clientX, y: e.clientY, button: 1, focusX: this.stage.focus.x, focusZ: this.stage.focus.z }
      return
    }
    if (right) {
      if (this.mode.kind !== 'normal') this.setMode({ kind: 'normal' })
      else this.contextOrder(at.x, at.y, this.pick(e.clientX, e.clientY), e.shiftKey)
      return
    }
    if (e.button !== 0) return
    if (this.mode.kind !== 'normal') {
      this.resolveMode(at.x, at.y, this.pick(e.clientX, e.clientY), e.shiftKey)
      return
    }
    this.drag = { x: e.clientX, y: e.clientY, button: 0, focusX: 0, focusZ: 0 }
  }

  private pointerMove(e: PointerEvent): void {
    this.pointer = { x: e.clientX, y: e.clientY, inside: true, shift: e.shiftKey }
    if (!this.drag) return
    if (this.drag.button === 1) {
      const k = (this.stage.distance * 0.65) / window.innerHeight
      this.stage.lookAt(this.drag.focusX - (e.clientX - this.drag.x) * k, this.drag.focusZ - (e.clientY - this.drag.y) * k * 1.2)
      return
    }
    const far = Math.hypot(e.clientX - this.drag.x, e.clientY - this.drag.y) > DRAG_THRESHOLD
    if (far || this.overlay.box) this.overlay.box = { x0: this.drag.x, y0: this.drag.y, x1: e.clientX, y1: e.clientY }
  }

  private pointerUp(e: PointerEvent): void {
    const drag = this.drag
    this.drag = null
    if (!drag || drag.button !== 0) return
    const box = this.overlay.box
    this.overlay.box = null
    if (box) this.selectBox(box.x0, box.y0, box.x1, box.y1, e.shiftKey)
    else this.selectClick(e.clientX, e.clientY, e.shiftKey, e.metaKey)
  }

  private worldAt(clientX: number, clientY: number): { x: number; y: number } {
    return this.stage.groundPoint((clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2)
  }

  private pick(clientX: number, clientY: number): Entity | null {
    const { innerWidth: w, innerHeight: h } = window
    const scale = h / (2 * Math.tan((18 * Math.PI) / 180) * this.stage.distance)
    let best: Entity | null = null
    let bestScore = 1
    for (const u of this.world.units) {
      if (!this.stage.sees(u)) continue
      const p = this.stage.project(u.x, this.stage.elevation(u) + u.def.height * 0.45, u.y)
      if (p.behind) continue
      const r = (u.def.radius + 0.28) * scale
      const score = Math.hypot(p.x * w - clientX, (p.y * h - clientY) / 1.2) / r
      if (score < bestScore) {
        bestScore = score
        best = u
      }
    }
    if (best) return best
    const g = this.worldAt(clientX, clientY)
    for (const b of this.world.buildings) {
      if (!this.stage.sees(b)) continue
      const half = b.def.size / 2
      const p = this.stage.project(b.x, this.stage.elevation(b) + b.def.height * 0.5, b.y)
      const onBody = Math.hypot(p.x * w - clientX, p.y * h - clientY) < half * scale * 0.85
      if (onBody || (Math.abs(g.x - b.x) < half && Math.abs(g.y - b.y) < half)) return b
    }
    const node = this.world.nodes.find((n) => Math.hypot(n.x - g.x, n.y - g.y) < 0.95)
    if (node) return node
    return this.world.vents.find((v) => !v.buildingId && Math.hypot(v.x - g.x, v.y - g.y) < 1.6) ?? null
  }

  private selectClick(clientX: number, clientY: number, add: boolean, allOfType: boolean): void {
    const hit = this.pick(clientX, clientY)
    if (!hit) {
      if (!add) this.select([])
      return
    }
    const now = performance.now()
    const double = now - this.lastClick.at < 320 && this.lastClick.id === hit.id
    this.lastClick = { at: now, id: hit.id }
    if ((double || allOfType) && (hit.kind === 'unit' || hit.kind === 'building') && hit.owner === this.config.viewer) {
      const pool = hit.kind === 'unit' ? this.world.units : this.world.buildings
      const same = pool.filter((e) => e.def.id === hit.def.id && e.owner === hit.owner && !this.offscreen(e.x, e.y)).map((e) => e.id)
      this.select(same)
      return
    }
    if (add) {
      this.selection.toggle([hit.id])
      this.afterSelect()
    } else this.select([hit.id])
  }

  private selectBox(x0: number, y0: number, x1: number, y1: number, add: boolean): void {
    const { innerWidth: w, innerHeight: h } = window
    const [left, right] = [Math.min(x0, x1), Math.max(x0, x1)]
    const [top, bottom] = [Math.min(y0, y1), Math.max(y0, y1)]
    const inside = (e: Unit | { x: number; y: number }, elevation: number): boolean => {
      const p = this.stage.project(e.x, elevation, e.y)
      const sx = p.x * w
      const sy = p.y * h
      return !p.behind && sx >= left && sx <= right && sy >= top && sy <= bottom
    }
    const viewer = this.config.viewer
    const units = this.world.units.filter((u) => (viewer === null || u.owner === viewer) && inside(u, this.stage.elevation(u) + 0.4)).map((u) => u.id)
    const picked = units.length ? units : this.world.buildings.filter((b) => b.owner === viewer && inside(b, this.stage.elevation(b) + 0.6)).map((b) => b.id)
    if (add) {
      this.selection.set([...this.selection.ids, ...picked])
      this.afterSelect()
    } else this.select(picked)
  }

  private contextOrder(x: number, y: number, hit: Entity | null, queue: boolean): void {
    const units = this.selection.ownUnits.map((u) => u.id)
    if (units.length) {
      if (hit) {
        const enemy = (hit.kind === 'unit' || hit.kind === 'building') && hit.owner !== this.config.viewer
        this.issue({ kind: 'smart', units, targetId: hit.id, queue })
        this.mark(hit.x, hit.y, enemy)
        this.sound.ui(enemy ? 'attack' : 'order')
      } else {
        this.issue({ kind: 'move', units, x, y, queue })
        this.mark(x, y, false)
        this.sound.ui('order')
      }
      return
    }
    const buildings = this.selection.ownBuildings.filter((b) => b.def.trains.length).map((b) => b.id)
    if (buildings.length) this.setRally(buildings, x, y, hit)
  }

  private setRally(buildings: EntityId[], x: number, y: number, hit: Entity | null): void {
    this.issue({ kind: 'rally', buildings, x: hit?.x ?? x, y: hit?.y ?? y, targetId: hit?.kind === 'node' ? hit.id : 0 })
    this.mark(x, y, false)
    this.sound.ui('order')
  }

  private mark(x: number, y: number, hostile: boolean): void {
    this.stage.ring(x, y, 1.1, hostile ? [2, 0.4, 0.3] : [0.6, 1.7, 0.9], 0.4, 0.23)
  }

  private resolveMode(x: number, y: number, hit: Entity | null, queue: boolean): void {
    const mode = this.mode
    const units = this.selection.ownUnits.map((u) => u.id)
    if (mode.kind === 'place') {
      this.placeAt(mode.building, x, y, queue)
      return
    }
    if (mode.kind === 'cast') {
      this.issue({ kind: 'cast', units, ability: mode.ability, x, y, queue })
      this.mark(x, y, true)
      this.sound.ui('attack')
    } else if (mode.kind === 'target') {
      if (mode.action === 'rally') this.setRally(this.selection.ownBuildings.map((b) => b.id), x, y, hit)
      else {
        const foe = hit && (hit.kind === 'unit' || hit.kind === 'building') && hit.owner !== this.config.viewer ? hit : null
        if (mode.action === 'attackMove' && foe) this.issue({ kind: 'attack', units, targetId: foe.id, queue })
        else this.issue({ kind: mode.action, units, x, y, queue })
        this.mark(foe?.x ?? x, foe?.y ?? y, mode.action === 'attackMove')
        this.sound.ui(mode.action === 'attackMove' ? 'attack' : 'order')
      }
    }
    if (!queue) this.setMode({ kind: 'normal' })
  }

  private placeAt(building: keyof typeof BUILDINGS, x: number, y: number, queue: boolean): void {
    const site = this.siteFor(building, x, y)
    const workers = this.selection.ownUnits.filter((u) => u.def.role === 'worker').map((u) => u.id)
    if (this.isStaked(building, site, queue)) {
      this.refuse('placement')
      return
    }
    const fits = this.fits(building, site, queue)
    this.issue({ kind: 'place', units: workers, building, x: site.x, y: site.y, queue })
    if (!fits) return
    this.sound.ui('place')
    if (queue) return
    this.building = false
    this.setMode({ kind: 'normal' })
  }

  private refuse(reason: DenyReason): void {
    this.sound.ui('deny')
    this.hud.toast(DENIALS[reason], 'warn')
  }

  private isStaked(building: BuildingId, at: Vec2, queue: boolean): boolean {
    const { viewer } = this.config
    if (viewer === null) return false
    const replaced = new Set(queue ? [] : this.selection.ownUnits.map((u) => u.id))
    return plannedSites(this.world, viewer).some((site) => !replaced.has(site.builder) && overlaps(site, { ...at, def: BUILDINGS[building] }))
  }

  private fits(building: BuildingId, at: Vec2, queue: boolean): boolean {
    const { viewer } = this.config
    return viewer !== null && canPlace(this.world, this.world.player(viewer), building, at.x, at.y) && !this.isStaked(building, at, queue)
  }

  private siteFor(building: keyof typeof BUILDINGS, x: number, y: number): { x: number; y: number } {
    const def = BUILDINGS[building]
    const vent = def.onVent ? ventAt(this.world, x, y, 2.4) : null
    return vent ? { x: vent.x, y: vent.y } : snapSite(def, x, y)
  }

  private updateSite(): void {
    const viewer = this.config.viewer
    if (this.mode.kind !== 'place' || viewer === null) return
    if (!this.selection.ownUnits.some((u) => u.def.role === 'worker')) {
      this.setMode({ kind: 'normal' })
      return
    }
    const g = this.worldAt(this.pointer.x, this.pointer.y)
    const at = this.siteFor(this.mode.building, g.x, g.y)
    this.stage.site = { id: this.mode.building, x: at.x, y: at.y, valid: this.fits(this.mode.building, at, this.pointer.shift) }
  }

  private updateHover(): void {
    this.stage.hovered = this.pointer.inside && !this.drag ? (this.pick(this.pointer.x, this.pointer.y)?.id ?? 0) : 0
    if (this.mode.kind === 'cast') {
      const g = this.worldAt(this.pointer.x, this.pointer.y)
      const def = ABILITIES[this.mode.ability]
      this.stage.ring(g.x, g.y, def.radius, [1.6, 1.2, 0.6], 0.05)
    }
  }

  private pan(dt: number): void {
    let dx = 0
    let dy = 0
    if (this.keys.has('ArrowLeft')) dx -= 1
    if (this.keys.has('ArrowRight')) dx += 1
    if (this.keys.has('ArrowUp')) dy -= 1
    if (this.keys.has('ArrowDown')) dy += 1
    const p = this.pointer
    if (this.settings.edgePan && p.inside && document.hasFocus() && !this.paused && !this.drag) {
      if (p.x < EDGE) dx -= 1
      if (p.x > window.innerWidth - EDGE) dx += 1
      if (p.y < EDGE) dy -= 1
      if (p.y > window.innerHeight - EDGE) dy += 1
    }
    if (!dx && !dy) return
    const speed = PAN_SPEED * (this.stage.distance / 23) * dt
    this.stage.lookAt(this.stage.focus.x + dx * speed, this.stage.focus.z + dy * speed)
  }

  private keyDown(e: KeyboardEvent): void {
    if (this.paused && e.code !== 'Escape') return
    if (e.code.startsWith('Arrow')) {
      this.keys.add(e.code)
      e.preventDefault()
      return
    }
    if (e.key === 'Alt') {
      this.overlay.showAll = true
      e.preventDefault()
      return
    }
    if (e.repeat && !e.shiftKey) return
    const digit = /^Digit(\d)$/.exec(e.code)?.[1]
    if (digit !== undefined) {
      this.groupKey(Number(digit), e)
      return
    }
    if (e.metaKey || e.ctrlKey) return
    if (e.code === 'Escape') {
      this.escape()
      return
    }
    if (e.code === 'Space') {
      e.preventDefault()
      this.jump()
      return
    }
    if (e.code === 'Tab') {
      e.preventDefault()
      this.selection.subgroup++
      return
    }
    if (e.code === 'Backquote' || e.code === 'IntlBackslash') {
      this.nextIdleWorker()
      return
    }
    const slot = GRID_KEYS.indexOf(e.code as GridKey)
    if (slot >= 0 && this.hud.press(slot)) this.sound.ui('click')
  }

  private escape(): void {
    if (this.mode.kind !== 'normal') this.setMode({ kind: 'normal' })
    else if (this.building) this.building = false
    else this.hooks.menu()
  }

  private jump(): void {
    const home = this.config.viewer === null ? null : this.world.player(this.config.viewer)
    const target = this.alert ?? (home ? { x: home.startX, y: home.startY } : null)
    this.alert = null
    if (target) this.stage.lookAt(target.x, target.y)
  }

  private groupKey(slot: number, e: KeyboardEvent): void {
    e.preventDefault()
    if (e.ctrlKey || e.altKey || e.metaKey) {
      this.selection.assign(slot, false)
      return
    }
    if (e.shiftKey) {
      this.selection.assign(slot, true)
      return
    }
    const now = performance.now()
    this.recallGroup(slot, now - this.lastRecall.at < 350 && this.lastRecall.slot === slot)
    this.lastRecall = { at: now, slot }
  }

  private recallGroup(slot: number, centre: boolean): void {
    if (!this.selection.recall(slot)) return
    this.afterSelect()
    if (centre) this.centerOnSelection()
  }

  private inspect(id: EntityId): void {
    this.select([id])
    this.centerOnSelection()
  }

  private centerOnSelection(): void {
    const list = this.selection.entities()
    if (!list.length) return
    this.stage.lookAt(list.reduce((s, x) => s + x.x, 0) / list.length, list.reduce((s, x) => s + x.y, 0) / list.length)
  }

  private nextIdleWorker(): void {
    const idle = this.world.units.filter((u) => u.owner === this.config.viewer && u.def.role === 'worker' && !u.orders.length)
    const u = idle[this.idleIndex++ % Math.max(1, idle.length)]
    if (!u) return
    this.select([u.id])
    this.stage.lookAt(u.x, u.y)
  }

  private selectArmy(): void {
    this.select(this.world.units.filter((u) => u.owner === this.config.viewer && u.def.role !== 'worker').map((u) => u.id))
  }
}
