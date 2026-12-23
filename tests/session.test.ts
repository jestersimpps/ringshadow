// @vitest-environment jsdom
import type * as THREE from 'three'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Session, type MatchConfig } from '@app/session'
import type { Settings } from '@app/settings'
import { SoundSystem } from '@audio/sound'
import { BUILDINGS } from '@sim/factions'
import { overlaps, plannedSites, snapSite } from '@sim/placement'
import type { Building } from '@sim/types'
import { endScreen, mainMenu, pauseMenu } from '@ui/menu'
import { diskMatch } from '../scripts/sheets'
import { createHeadless } from '../scripts/headless'

const settings: Settings = { sfx: 0, music: 0, quality: 'low', edgePan: false, guide: true, speed: 1 }
const config: MatchConfig = { map: 'glasscanyon', factions: ['lamplighter', 'gloam'], viewer: 0, difficulty: 'recruit' }

const context2d = (): CanvasRenderingContext2D => {
  const known: Record<string, unknown> = {
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    createLinearGradient: () => ({ addColorStop: () => undefined }),
  }
  return new Proxy(known, { get: (t, k: string) => t[k] ?? ((): void => undefined), set: () => true }) as unknown as CanvasRenderingContext2D
}

let art: Awaited<ReturnType<typeof diskMatch>>
let renderer: THREE.WebGLRenderer
let canvas: HTMLCanvasElement
let session: Session
const menu = vi.fn()
const over = vi.fn()

const frames = (seconds: number): void => {
  // Exercise all simulation, camera and HUD updates. Only rasterize the
  // final frame of a time jump on the software WebGL context.
  const skip = vi.spyOn(session.stage, 'render').mockImplementation(() => {})
  try {
    for (let i = 1; i < seconds * 20; i++) session.frame(0.05)
  } finally {
    skip.mockRestore()
  }
  session.frame(0.05)
}
const key = (code: string, extra: KeyboardEventInit = {}): void => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, cancelable: true, ...extra }))
  window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code }))
}
const pointer = (target: EventTarget, type: string, x: number, y: number, button = 0): void => {
  target.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button, bubbles: true, cancelable: true }))
}
const screen = (x: number, y: number, lift = 0.4): [number, number] => {
  const p = session.stage.project(x, session.stage.ground.heightAt(x, y) + lift, y)
  return [p.x * window.innerWidth, p.y * window.innerHeight]
}
const click = (x: number, y: number, button = 0): void => {
  const [sx, sy] = screen(x, y)
  pointer(window, 'pointermove', sx, sy)
  pointer(canvas, 'pointerdown', sx, sy, button)
  pointer(window, 'pointerup', sx, sy, button)
}
const boxAll = (): void => {
  pointer(canvas, 'pointerdown', 0, 0)
  pointer(window, 'pointermove', window.innerWidth, window.innerHeight)
  pointer(window, 'pointerup', window.innerWidth, window.innerHeight)
}
const hq = (): Building => session.world.buildings.find((b) => b.owner === 0 && b.def.role === 'hq') as Building
const mine = (role: string): number => session.world.units.filter((u) => u.owner === 0 && u.def.role === role).length
const slot = (n: number): HTMLButtonElement => session.root.querySelectorAll<HTMLButtonElement>('.slot')[n] as HTMLButtonElement

beforeAll(async () => {
  HTMLCanvasElement.prototype.getContext = context2d as unknown as typeof HTMLCanvasElement.prototype.getContext
  // Keep the real renderer within the headless drawing buffer while preserving CSS coordinates.
  vi.stubGlobal('devicePixelRatio', 0.25)
  renderer = createHeadless(320, 200).renderer
  art = await diskMatch(renderer, config.map)
}, 30000)

afterAll(() => vi.unstubAllGlobals())

beforeEach(() => {
  canvas = document.createElement('canvas')
  document.body.replaceChildren(canvas)
  const sound = new SoundSystem()
  vi.spyOn(sound, 'unlock').mockReturnValue(undefined)
  session = new Session(renderer, canvas, config, settings, sound, new Map(), { menu, over }, art)
  document.body.append(session.root)
  frames(0.3)
})

afterEach(() => {
  session.dispose()
  vi.clearAllMocks()
})

describe('a player at the controls', () => {
  it('selects the headquarters and trains a worker by hotkey', () => {
    click(hq().x, hq().y)
    frames(0.2)
    expect(session.root.querySelector('.panel h2')?.textContent).toBe(hq().def.name)
    expect(slot(0).getAttribute('aria-label')).toBe('Sapper')
    key('KeyQ')
    frames(0.2)
    expect(hq().queue).toHaveLength(1)
    expect(session.root.querySelectorAll('.queued')).toHaveLength(1)
    frames(18)
    expect(mine('worker')).toBe(9)
  })

  it('drags a box over the workers and sends them somewhere', () => {
    boxAll()
    frames(0.2)
    expect(session.root.querySelectorAll('.portrait.small').length).toBeGreaterThan(3)
    const home = hq()
    const mid = session.world.map.size / 2
    const a = Math.atan2(mid - home.y, mid - home.x)
    click(home.x + Math.cos(a) * 6, home.y + Math.sin(a) * 6, 2)
    frames(0.2)
    expect(session.world.units.filter((u) => u.owner === 0 && u.orders[0]?.kind === 'move').length).toBeGreaterThan(3)
  })

  it('places a building with the build menu', () => {
    session.world.player(0).iron = 800
    key('Backquote')
    const worker = session.world.units.find((u) => u.owner === 0)
    if (!worker) throw new Error('missing worker')
    session.world.issue(0, { kind: 'stop', units: session.world.units.filter((u) => u.owner === 0).map((u) => u.id) })
    frames(0.2)
    key('Backquote')
    key('KeyZ')
    frames(0.1)
    expect(slot(1).getAttribute('aria-label')).toBe('Billet')
    key('KeyW')
    const home = hq()
    const mid = session.world.map.size / 2
    const a = Math.atan2(mid - home.y, mid - home.x)
    session.stage.lookAt(home.x, home.y)
    frames(0.1)
    const [sx, sy] = screen(home.x + Math.cos(a) * 7, home.y + Math.sin(a) * 7, 0)
    pointer(window, 'pointermove', sx, sy)
    frames(0.1)
    expect(session.stage.site?.valid).toBe(true)
    pointer(canvas, 'pointerdown', sx, sy)
    frames(0.1)
    expect(plannedSites(session.world, 0).map((site) => site.def.id)).toEqual(['billet'])
    frames(8)
    expect(session.world.buildings.some((b) => b.owner === 0 && b.def.id === 'billet')).toBe(true)
    expect(plannedSites(session.world, 0)).toHaveLength(0)
  })

  it('refuses a plot that overlaps one already marked', () => {
    session.world.player(0).iron = 800
    const [first, second] = session.world.units.filter((u) => u.owner === 0)
    const home = hq()
    const mid = session.world.map.size / 2
    const a = Math.atan2(mid - home.y, mid - home.x)
    const at = snapSite(BUILDINGS.billet, home.x + Math.cos(a) * 7, home.y + Math.sin(a) * 7)
    session.world.issue(0, { kind: 'place', units: [first!.id], building: 'billet', x: at.x, y: at.y, queue: false })
    frames(0.1)
    expect(plannedSites(session.world, 0)).toMatchObject([{ ...at, builder: first!.id }])
    click(second!.x, second!.y)
    frames(0.1)
    key('KeyZ')
    frames(0.1)
    key('KeyW')
    session.stage.lookAt(home.x, home.y)
    frames(0.1)
    const [sx, sy] = screen(at.x, at.y, 0)
    pointer(window, 'pointermove', sx, sy)
    session.frame(0.02)
    expect(session.stage.site && overlaps({ ...session.stage.site, def: BUILDINGS.billet }, { ...at, def: BUILDINGS.billet })).toBe(true)
    expect(session.stage.site?.valid).toBe(false)
    pointer(canvas, 'pointerdown', sx, sy)
    frames(0.1)
    expect(plannedSites(session.world, 0).filter((site) => site.builder === second!.id)).toHaveLength(0)
  })

  it('stores and recalls a control group', () => {
    click(hq().x, hq().y)
    key('Digit4', { ctrlKey: true })
    key('Backquote')
    key('Digit4')
    frames(0.2)
    expect(session.root.querySelector('.panel h2')?.textContent).toBe(hq().def.name)
  })

  it('shows a tab for a control group and selects it on click', () => {
    click(hq().x, hq().y)
    key('Digit4', { ctrlKey: true })
    key('Backquote')
    frames(0.2)
    const tabs = [...session.root.querySelectorAll<HTMLButtonElement>('.group-tab')].filter((t) => !t.hidden)
    expect(tabs).toHaveLength(1)
    expect(tabs[0]?.querySelector('kbd')?.textContent).toBe('4')
    tabs[0]?.click()
    frames(0.2)
    expect(session.root.querySelector('.panel h2')?.textContent).toBe(hq().def.name)
    expect(tabs[0]?.classList.contains('active')).toBe(true)
  })

  it('lists what is in production and opens the building behind it', () => {
    click(hq().x, hq().y)
    key('KeyQ')
    key('KeyQ')
    key('Backquote')
    frames(0.2)
    const jobs = session.root.querySelectorAll<HTMLButtonElement>('.job')
    expect(jobs).toHaveLength(1)
    expect(jobs[0]?.querySelector('.count')?.textContent).toBe('×2')
    jobs[0]?.click()
    frames(0.2)
    expect(session.root.querySelector('.panel h2')?.textContent).toBe(hq().def.name)
  })

  it('explains an armed order until it is cancelled', () => {
    boxAll()
    key('KeyA')
    frames(0.2)
    const prompt = session.root.querySelector('.prompt')
    expect(prompt?.classList.contains('show')).toBe(true)
    expect(prompt?.querySelector('strong')?.textContent).toBe('Attack')
    key('Escape')
    frames(0.2)
    expect(prompt?.classList.contains('show')).toBe(false)
    expect(menu).not.toHaveBeenCalled()
  })

  it('raises an alert for an attack out of view and goes there on click', () => {
    const home = hq()
    const far = session.world.map.size - 8
    session.stage.lookAt(home.x < far / 2 ? far : 8, home.y < far / 2 ? far : 8)
    frames(0.1)
    const step = session.world.step.bind(session.world)
    vi.spyOn(session.world, 'step').mockImplementationOnce(() => {
      step()
      session.world.events.push({ kind: 'underAttack', owner: 0, x: home.x, y: home.y, building: true })
    })
    frames(0.2)
    const alert = session.root.querySelector<HTMLButtonElement>('.alert')
    expect(alert?.querySelector('span')?.textContent).toBe('Base under attack')
    alert?.click()
    frames(1)
    expect(Math.hypot(session.stage.focus.x - home.x, session.stage.focus.z - home.y)).toBeLessThan(6)
  })

  it('drops a unit from the selection with a shift-click', () => {
    boxAll()
    frames(0.2)
    const cells = (): HTMLElement[] => [...session.root.querySelectorAll<HTMLElement>('.portrait.small')]
    const before = cells().length
    cells()[0]?.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
    frames(0.2)
    expect(cells()).toHaveLength(before - 1)
  })

  it('keeps keyboard focus off the console buttons', () => {
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    session.root.querySelector('.side-button')?.dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
  })

  it('says why an order was refused', () => {
    session.world.player(0).iron = 0
    click(hq().x, hq().y)
    key('KeyQ')
    frames(0.2)
    expect(session.root.querySelector('.toast')?.textContent).toBe('Not enough skyiron')
  })

  it('opens the menu with Escape and ends on surrender', async () => {
    key('Escape')
    expect(menu).toHaveBeenCalledOnce()
    session.surrender()
    frames(1)
    expect(session.world.winner).toBe(1)
    await vi.waitFor(() => expect(over).toHaveBeenCalledOnce(), { timeout: 3000 })
    const screen = endScreen(session.world, 0, { again: menu, stay: menu, quit: menu })
    expect(screen.querySelectorAll('tbody tr')).toHaveLength(2)
  })

  it('stops when paused', () => {
    session.paused = true
    const before = session.world.tick
    frames(1)
    expect(session.world.tick).toBe(before)
  })
})

describe('menus', () => {
  it('starts the match that was picked', () => {
    const start = vi.fn()
    const node = mainMenu(new Map(), { ...settings }, { start, settings: vi.fn(), click: vi.fn() })
    const press = (text: string): void => {
      const b = [...node.querySelectorAll('button')].find((x) => x.querySelector('strong, h2')?.textContent === text || x.textContent === text)
      if (!b) throw new Error(`no button ${text}`)
      b.click()
    }
    press('The Keth')
    press('Three-way hunt')
    press('Begin')
    const picked = start.mock.calls[0]?.[0] as MatchConfig
    expect(picked.factions[0]).toBe('keth')
    expect(new Set(picked.factions).size).toBe(3)
    expect(picked.map).toBe('trivium')
    expect(picked.viewer).toBe(0)
  })

  it('builds the pause menu', () => {
    const resume = vi.fn()
    const node = pauseMenu({ ...settings }, false, { resume, surrender: vi.fn(), quit: vi.fn(), settings: vi.fn() })
    node.querySelector<HTMLButtonElement>('.start')?.click()
    expect(resume).toHaveBeenCalledOnce()
  })
})
