import type { FieldArt } from '@render/flat/field'
import '@fontsource/barlow-condensed/400.css'
import '@fontsource/barlow-condensed/500.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow/400.css'
import '@fontsource/barlow/500.css'
import '@fontsource/big-shoulders-display/800'
import '@fontsource/big-shoulders-display/900'
import '@ui/style.css'
import '@ui/hud.css'
import * as THREE from 'three'
import { loadKeyLabels } from '@app/controls'
import { Session, type MatchConfig } from '@app/session'
import { loadSettings, saveSettings, type Settings } from '@app/settings'
import { SoundSystem } from '@audio/sound'
import { canSqueeze, loadAtlas, MATCH_SHEETS } from '@render/flat/atlas'
import { webField, webSheets } from '@render/flat/web'
import { Stage, type SpriteArt } from '@render/stage'
import { AiController } from '@sim/ai'
import { DT, World } from '@sim/world'
import { endScreen, mainMenu, pauseMenu } from '@ui/menu'
import { spritePortraits } from '@ui/portraits'

const base = import.meta.env.BASE_URL + 'art/'
const canvas = document.querySelector<HTMLCanvasElement>('#field') as HTMLCanvasElement
const layer = document.querySelector<HTMLElement>('#layer') as HTMLElement
const boot = document.querySelector<HTMLElement>('#boot') as HTMLElement

class Backdrop {
  private readonly world = new World({
    map: 'trivium',
    seed: Math.floor(Math.random() * 9999),
    players: (['lamplighter', 'gloam', 'keth'] as const).map((faction) => ({ faction, name: faction })),
  })
  private readonly bots = this.world.players.map((_, i) => new AiController(this.world, i, 'veteran', 5))
  private readonly stage: Stage
  private accumulator = 0
  private angle = 0

  constructor(renderer: THREE.WebGLRenderer, art: SpriteArt) {
    while (this.world.time < 78) this.tick()
    this.stage = new Stage(renderer, this.world, { ...art, viewer: null, width: window.innerWidth, height: window.innerHeight, pixelRatio: 1 })
    this.stage.distance = 26
  }

  frame(dt: number): void {
    this.accumulator += Math.min(dt, 0.1)
    while (this.accumulator >= DT) {
      this.accumulator -= DT
      this.tick()
      this.stage.consume(this.world.events)
    }
    this.angle += dt * 0.035
    const mid = this.world.map.size / 2
    this.stage.lookAt(mid + Math.cos(this.angle + 1.3) * 37, mid + Math.sin(this.angle + 1.3) * 37)
    this.stage.update(dt, this.accumulator / DT)
    this.stage.render()
  }

  resize(): void {
    this.stage.resize(window.innerWidth, window.innerHeight, 1)
  }

  dispose(): void {
    this.stage.dispose()
  }

  private tick(): void {
    this.bots.forEach((b) => b.update())
    this.world.step()
  }
}

class App {
  private readonly settings = loadSettings()
  private readonly sound = new SoundSystem()
  private readonly portraits = spritePortraits(import.meta.env.BASE_URL)
  private backdrop: Backdrop | null = null
  private session: Session | null = null
  private config: MatchConfig | null = null
  private modal: HTMLElement | null = null
  private last = performance.now()

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly art: SpriteArt,
  ) {
    this.sound.setVolumes(this.settings.sfx, this.settings.music)
    window.addEventListener('resize', () => this.backdrop?.resize())
    window.addEventListener('pointerdown', () => this.sound.unlock(), { capture: true })
    window.addEventListener('keydown', () => this.sound.unlock(), { capture: true })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.session && !this.modal) this.pause()
    })
    this.showMenu()
    this.renderer.setAnimationLoop((now) => this.frame(now))
  }

  private frame(now: number): void {
    const dt = Math.min(0.25, Math.max(0, (now - this.last) / 1000))
    this.last = now
    this.session?.frame(dt)
    this.backdrop?.frame(dt)
  }

  private showMenu(): void {
    this.closeSession()
    this.backdrop = new Backdrop(this.renderer, this.art)
    this.sound.mood(0)
    layer.replaceChildren(
      mainMenu(this.portraits, this.settings, {
        start: (c) => this.start(c),
        settings: (s) => this.applySettings(s),
        click: () => this.sound.ui('click'),
      }),
    )
  }

  private async start(config: MatchConfig): Promise<void> {
    this.closeSession()
    this.backdrop?.dispose()
    this.backdrop = null
    layer.replaceChildren(boot)
    boot.textContent = 'Loading battlefield…'
    let field: FieldArt
    try {
      field = config.map === 'trivium' ? this.art.field : await webField(base, config.map)
    } catch (error) {
      console.error(error)
      boot.textContent = 'The battlefield could not load. Check the connection and reload the page.'
      return
    }
    this.config = config
    this.session = new Session(
      this.renderer,
      canvas,
      config,
      this.settings,
      this.sound,
      this.portraits,
      {
        menu: () => (this.modal ? this.resume() : this.pause()),
        over: (world, viewer) => {
          this.sound.ui(viewer === null || world.winner === viewer ? 'victory' : 'defeat')
          this.openModal(
            endScreen(world, viewer, {
              again: () => this.start(this.config as MatchConfig),
              stay: () => this.closeModal(),
              quit: () => this.showMenu(),
            }),
          )
        },
      },
      { atlas: this.art.atlas, field },
    )
    layer.replaceChildren(this.session.root)
    this.last = performance.now()
  }

  private pause(): void {
    if (!this.session) return
    this.session.paused = true
    this.openModal(
      pauseMenu(this.settings, this.config?.viewer === null, {
        resume: () => this.resume(),
        surrender: () => {
          this.closeModal()
          this.session?.surrender()
        },
        quit: () => this.showMenu(),
        settings: (s) => this.applySettings(s),
      }),
    )
  }

  private resume(): void {
    this.closeModal()
    if (this.session) this.session.paused = false
  }

  private openModal(node: HTMLElement): void {
    this.closeModal()
    this.modal = node
    layer.append(node)
    node.querySelector<HTMLButtonElement>('.start')?.focus()
  }

  private closeModal(): void {
    this.modal?.remove()
    this.modal = null
  }

  private closeSession(): void {
    this.closeModal()
    this.session?.dispose()
    this.session = null
  }

  private applySettings(s: Settings): void {
    saveSettings(s)
    this.sound.setVolumes(s.sfx, s.music)
  }
}

const launch = async (): Promise<void> => {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  } catch (error) {
    console.error(error)
    boot.textContent = 'Ringshadow needs WebGL 2. Try a recent Chrome, Edge, Firefox or Safari with hardware acceleration on.'
    return
  }
  try {
    const [atlas, field] = await Promise.all([
      loadAtlas(webSheets(base + 'sprites/'), MATCH_SHEETS, canSqueeze(renderer), (done, total) => {
        boot.textContent = 'Loading sprites  ' + Math.round((100 * done) / total) + '%'
      }),
      webField(base, 'trivium'),
      loadKeyLabels(),
      document.fonts.ready,
    ])
    new App(renderer, { atlas, field })
    boot.remove()
  } catch (error) {
    console.error(error)
    boot.textContent = 'Some of the artwork did not load. Check that the server is still running, then reload the page.'
  }
}

void launch()
