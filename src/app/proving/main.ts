import type { FieldArt } from '@render/flat/field'
import '@fontsource/barlow-condensed/500.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow/400.css'
import '@fontsource/big-shoulders-display/900'
import '@ui/style.css'
import './proving.css'
import * as THREE from 'three'
import { CENTRE, contactDuel, DRILLS, drillWorld, grantUpgrades, holdersOf, PACK, pack, parade, powersOf, sheetsFor, tendPowers, usePower, single, versus } from '@app/proving/drills'
import { choices, picker, type Group } from '@app/proving/widgets'
import type { Drill, FieldView } from '@app/proving/types'
import { loadSettings } from '@app/settings'
import { AUDIO_ENABLED, SoundSystem } from '@audio/sound'
import { canSqueeze, loadAtlas, type Atlas } from '@render/flat/atlas'
import { FlatStage } from '@render/flat/stage'
import { webField, webSheets } from '@render/flat/web'
import { ABILITIES, FACTIONS, isUnitId, UNITS } from '@sim/factions'
import type { AbilityId, FactionId, SimEvent, UnitId } from '@sim/types'
import { DT, type World } from '@sim/world'

const AFTERMATH = 4.5
const ZOOM = { near: 11, far: 38, usual: 23 }

const BATTLES = DRILLS.slice(0, 6)
const SMALL = DRILLS.slice(6)
const SIDES: readonly FactionId[] = ['lamplighter', 'gloam', 'keth']
const ROSTER: readonly Group[] = SIDES.map((faction) => ({
  label: FACTIONS[faction].name,
  options: Object.values(UNITS).filter((u) => u.faction === faction && u.role !== 'spawn').map((u) => ({ value: u.id, label: u.name })),
}))
const params = new URLSearchParams(window.location.search)
const pair = (): [UnitId, UnitId] | null => {
  const [a = '', b = ''] = (params.get('duel') ?? params.get('fight'))?.split(',') ?? []
  return isUnitId(a) && isUnitId(b) && UNITS[a].role !== 'spawn' && UNITS[b].role !== 'spawn' ? [a, b] : null
}
const asked = (): Drill | undefined => {
  const pick = pair()
  if (pick && params.has('duel') && params.get('close') === '1') return contactDuel(...pick)
  return pick ? (params.has('duel') ? single : versus)(...pick) : DRILLS.find(d => d.id === params.get('drill'))
}
const rivalOf = (faction: FactionId): FactionId => (faction === 'gloam' ? 'lamplighter' : 'gloam')

class ProvingGround {
  private world!: World
  private stage: FieldView | null = null
  private atlas: Atlas | null = null
  private order = 0
  private drill: Drill = DRILLS[0] as Drill
  private readonly source = webSheets(base + 'sprites/')
  private speed = 1
  private upgrades = true
  private byThemselves = true
  private readonly rivals: [UnitId, UnitId] = pair() ?? ['glaive', 'linesman']
  private readonly sound = new SoundSystem()
  private readonly powers = document.createElement('fieldset')
  private readonly battles = choices('Battle', BATTLES.map((d) => ({ value: d, label: d.name })), this.drill, (d) => this.choose(d))
  private distance = ZOOM.usual
  private accumulator = 0
  private seed = 3
  private endedAt = 0
  private last = performance.now()
  private readonly gaps: number[] = []
  private readonly work: number[] = []
  private buttons: { id: AbilityId; button: HTMLButtonElement }[] = []
  private readonly note = document.createElement('p')
  private readonly meter = document.createElement('output')
  private readonly quality = loadSettings().quality

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly canvas: HTMLCanvasElement, root: HTMLElement, private readonly field: FieldArt) {
    root.append(this.heading(), this.controls())
    this.listen()
    this.choose(asked() ?? this.drill)
    renderer.setAnimationLoop((now) => this.frame(now))
  }

  private heading(): HTMLElement {
    const box = document.createElement('header')
    box.className = 'proving-note'
    const title = document.createElement('h1')
    title.textContent = 'Proving ground'
    const hint = document.createElement('p')
    hint.textContent = 'Right-click sends the left army. Scroll to zoom.' + (AUDIO_ENABLED ? ' Click once for sound.' : '')
    box.append(title, this.note, hint, this.meter)
    return box
  }

  private controls(): HTMLElement {
    const bar = document.createElement('div')
    bar.className = 'proving'
    this.powers.className = 'proving-powers'
    bar.append(
      this.powers,
      this.battles.set,
      this.matchup(),
      picker('Other drills', [
        { label: 'Small drills', options: SMALL.map((d) => ({ value: d.id, label: d.name })) },
        { label: 'Parades', options: SIDES.map((f) => ({ value: f, label: `${FACTIONS[f].name} parade` })) },
      ], null, 'More drills', (id) => this.choose(SMALL.find((d) => d.id === id) ?? parade(id as FactionId, rivalOf(id as FactionId)))),
      choices('Upgrades', [{ value: true, label: 'Upgrades on' }, { value: false, label: 'Off' }], this.upgrades, (on) => {
        this.upgrades = on
        grantUpgrades(this.world, this.drill, on)
      }).set,
      choices('Speed', [{ value: 1, label: 'Full speed' }, { value: 0.25, label: 'Slow motion' }], this.speed, (s) => {
        this.speed = s
      }).set,
    )
    return bar
  }

  private matchup(): HTMLElement {
    const set = document.createElement('fieldset')
    const title = document.createElement('legend')
    title.textContent = 'Any unit against any other'
    const go = document.createElement('button')
    go.type = 'button'
    go.textContent = 'Armies'
    go.className = 'proving-go'
    go.addEventListener('click', () => this.choose(versus(...this.rivals)))
    const duel = document.createElement('button')
    duel.type = 'button'
    duel.textContent = '1v1'
    duel.className = 'proving-go'
    duel.addEventListener('click', () => this.choose(single(...this.rivals)))
    set.append(title, ...([0, 1] as const).map((i) => picker(i ? 'Right army' : 'Left army', ROSTER, this.rivals[i], null, (id) => {
      this.rivals[i] = id as UnitId
    })), duel, go)
    return set
  }

  private choose(drill: Drill): void {
    this.drill = drill
    this.battles.mark(drill)
    this.distance = drill.distance ?? ZOOM.usual
    this.listPowers(powersOf(drill))
    void this.load(drill)
  }

  private async load(drill: Drill): Promise<void> {
    const order = ++this.order
    this.note.textContent = `Loading ${drill.name}`
    try {
      const atlas = await loadAtlas(this.source, sheetsFor(drill), canSqueeze(this.renderer))
      if (order !== this.order) return dropAtlas(atlas)
      const old = this.atlas
      this.atlas = atlas
      this.begin()
      if (old) dropAtlas(old)
    } catch (error) {
      if (order === this.order) this.note.textContent = `${drill.name} could not load. ${error instanceof Error ? error.message : ''}`
    }
  }

  private listPowers(ids: readonly AbilityId[]): void {
    const title = document.createElement('legend')
    title.textContent = 'Special attacks'
    const own = choices('Special attacks', [{ value: true, label: 'Specials on their own' }, { value: false, label: 'By hand' }], this.byThemselves, (on) => {
      this.byThemselves = on
    })
    this.buttons = ids.map((id) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'proving-power'
      button.title = ABILITIES[id].blurb
      button.addEventListener('click', () => usePower(this.world, id))
      return { id, button }
    })
    this.powers.hidden = !ids.length
    this.powers.replaceChildren(title, ...own.set.querySelectorAll('button'), ...this.buttons.map((b) => b.button))
  }

  private showPowers(): void {
    for (const { id, button } of this.buttons) {
      const holders = holdersOf(this.world, id)
      const wait = Math.ceil(Math.min(...holders.map((u) => u.abilityReady - this.world.time)))
      const { name } = ABILITIES[id]
      const label = holders.length && wait > 0 ? `${name} in ${wait}` : name
      if (button.textContent !== label) button.textContent = label
      button.disabled = !holders.length || wait > 0
    }
  }

  private hear(events: readonly SimEvent[]): void {
    if (!AUDIO_ENABLED) return
    for (const e of events) {
      if (!('x' in e)) continue
      const near = Math.max(0, 1 - Math.hypot(e.x - CENTRE.x, e.y - CENTRE.y) / (this.distance * 1.15))
      this.sound.event(e, near * near, (e.x - CENTRE.x) / 24, this.speed)
    }
  }

  private begin(): void {
    this.world = drillWorld(this.seed++, this.drill.sides)
    this.drill.setup(this.world)
    grantUpgrades(this.world, this.drill, this.upgrades)
    this.note.textContent = this.drill.note
    this.endedAt = 0
    this.accumulator = 0
    this.show()
  }

  private show(): void {
    if (!this.atlas) return
    this.stage?.dispose()
    const size = { width: window.innerWidth, height: window.innerHeight, pixelRatio: this.pixelRatio() }
    this.stage = new FlatStage(this.renderer, this.world, { ...size, atlas: this.atlas, field: this.field })
    this.stage.distance = this.distance
    this.stage.lookAt(CENTRE.x + (this.drill.focus ?? 0), CENTRE.y)
    this.gaps.length = 0
    this.work.length = 0
  }

  private pixelRatio(): number {
    return Math.min(this.quality === 'high' ? 2 : 1, window.devicePixelRatio)
  }

  private listen(): void {
    this.sound.setVolumes(loadSettings().sfx, 0)
    window.addEventListener('pointerdown', () => this.sound.unlock(), { capture: true })
    window.addEventListener('resize', () => this.stage?.resize(window.innerWidth, window.innerHeight, this.pixelRatio()))
    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      if (!this.stage) return
      const at = this.stage.groundPoint((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2)
      this.world.issue(PACK, { kind: 'attackMove', units: pack(this.world).map((u) => u.id), ...at, queue: false })
    })
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault()
      this.distance = Math.max(ZOOM.near, Math.min(ZOOM.far, this.distance * Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0012))))
      if (this.stage) this.stage.distance = this.distance
    }, { passive: false })
  }

  private frame(now: number): void {
    const real = Math.min(0.1, Math.max(0, (now - this.last) / 1000))
    this.last = now
    const { stage } = this
    if (!stage) return
    const started = performance.now()
    const dt = real * this.speed
    this.accumulator += dt
    while (this.accumulator >= DT) {
      this.accumulator -= DT
      if (this.byThemselves) tendPowers(this.world)
      this.world.step()
      stage.consume(this.world.events)
      this.hear(this.world.events)
    }
    stage.update(dt, this.accumulator / DT)
    stage.render()
    this.showPowers()
    this.measure(real, performance.now() - started)
    this.repeat()
  }

  private repeat(): void {
    if (!this.endedAt && this.drill.finished(this.world)) this.endedAt = this.world.time
    if (this.endedAt && this.world.time - this.endedAt > AFTERMATH) this.begin()
  }

  private measure(gap: number, work: number): void {
    this.gaps.push(gap)
    this.work.push(work)
    if (this.gaps.length < 45) return
    const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length
    this.meter.textContent = `${Math.round(1 / mean(this.gaps))} frames per second, ${mean(this.work).toFixed(1)} ms of script per frame`
    this.gaps.length = 0
    this.work.length = 0
  }
}

const dropAtlas = (atlas: Atlas): void => {
  atlas.colour.dispose()
  atlas.marks.dispose()
}

const canvas = document.querySelector<HTMLCanvasElement>('#field') as HTMLCanvasElement
const root = document.querySelector<HTMLElement>('#proving') as HTMLElement
const base = `${import.meta.env.BASE_URL}art/`

const start = async (): Promise<void> => {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  new ProvingGround(renderer, canvas, root, await webField(base, 'longshadow'))
}

start().catch((error: unknown) => {
  root.textContent = `The proving ground could not load. ${error instanceof Error ? error.message : ''}`
})
