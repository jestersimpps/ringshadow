import type { Selection } from '@app/selection'
import { FACTION_CSS, playerCss } from '@render/palette'
import { FACTIONS } from '@sim/factions'
import type { Player } from '@sim/types'
import type { World } from '@sim/world'
import { clock, el, icon, setText, type IconName } from '@ui/dom'
import { CommandCard } from '@ui/hud/card'
import { GroupTabs } from '@ui/hud/groups'
import { Notices } from '@ui/hud/notices'
import { SelectionPanel } from '@ui/hud/panel'
import { ProductionStrip } from '@ui/hud/production'
import { PromptLine } from '@ui/hud/prompt'
import { ResourceBar } from '@ui/hud/resources'
import type { HudContext, HudHooks, Shortage } from '@ui/hud/types'
import type { PortraitSet } from '@ui/portraits'

const ALARM_SECONDS = 3

export class Hud {
  readonly root = el('div', 'hud')
  private readonly time = el('span', 'time')
  private readonly topLeft: HTMLElement
  private readonly map: HTMLElement
  private readonly notices: Notices
  private readonly resources: ResourceBar | null
  private readonly production: ProductionStrip
  private readonly groups: GroupTabs
  private readonly panel: SelectionPanel
  private readonly card: CommandCard
  private readonly prompt = new PromptLine()
  private readonly idleCount = el('b')
  private readonly armyCount = el('b')
  private readonly idle: HTMLButtonElement
  private readonly army: HTMLButtonElement
  private readonly context: HudContext
  private readonly scores: Array<() => void> = []
  private alarmUntil = -1

  constructor(
    private readonly world: World,
    private readonly player: Player | null,
    selection: Selection,
    portraits: PortraitSet,
    private readonly hooks: HudHooks,
    minimap: HTMLCanvasElement,
  ) {
    this.context = { world, player, selection, portraits, hooks }
    this.root.style.setProperty('--faction', player ? FACTION_CSS[player.faction] : '#f3e9d4')
    this.root.dataset['skin'] = player?.faction ?? 'lamplighter'
    this.root.addEventListener('mousedown', (e) => e.preventDefault())
    this.notices = new Notices(hooks.focus)
    this.resources = player ? new ResourceBar(world, player) : null
    this.production = new ProductionStrip(this.context)
    this.groups = new GroupTabs(this.context)
    this.panel = new SelectionPanel(this.context)
    this.card = new CommandCard(this.context)
    this.idle = this.sideButton('idle', this.idleCount, 'Idle', 'Next idle worker (`)', hooks.idleWorker)
    this.army = this.sideButton('army', this.armyCount, 'Army', 'Select every fighter', hooks.army)
    const menu = el('button', 'menu-button', icon('menu'), 'Menu')
    menu.onclick = hooks.menu
    const right = el('div', 'top-right', this.resources?.root ?? this.scoreboard(), this.production.root)
    this.topLeft = el('div', 'top-left', el('div', 'top-bar', menu, this.time))
    this.map = el('div', 'map framed', minimap)
    const left = el('div', 'corner', this.notices.alerts, player ? el('div', 'side', this.idle, this.army) : null, this.map)
    const centre = el('div', 'console', this.prompt.root, this.notices.toasts, this.groups.root, this.panel.root)
    if (!player) this.card.root.hidden = true
    this.root.append(el('header', 'top', this.topLeft, right), this.notices.banner, el('footer', 'bottom', left, centre, this.card.root))
  }

  dock(node: HTMLElement): void {
    this.topLeft.append(node)
  }

  toast(text: string, tone: 'warn' | 'info' = 'info'): void {
    this.notices.toast(text, tone)
  }

  announce(title: string, detail: string): void {
    this.notices.announce(title, detail)
  }

  alarm(text: string | null, x: number, y: number): void {
    this.alarmUntil = this.world.time + ALARM_SECONDS
    if (text) this.notices.alert(text, x, y)
  }

  shortage(kind: Shortage): void {
    this.resources?.flash(kind)
  }

  refresh(): void {
    setText(this.time, clock(this.world.time))
    this.map.classList.toggle('alarm', this.world.time < this.alarmUntil)
    for (const update of this.scores) update()
    if (this.player) this.refreshPlayer(this.player)
    this.panel.refresh()
  }

  animate(): void {
    this.panel.animate()
  }

  press(slot: number): boolean {
    return this.card.press(slot)
  }

  private refreshPlayer(player: Player): void {
    this.resources?.refresh()
    this.production.refresh()
    this.groups.refresh()
    this.card.refresh()
    this.prompt.refresh(this.hooks.card()?.mode ?? { kind: 'normal' })
    const own = this.world.units.filter((u) => u.owner === player.id)
    const workers = own.filter((u) => u.def.role === 'worker')
    const idle = workers.filter((u) => !u.orders.length).length
    setText(this.idleCount, String(idle))
    setText(this.armyCount, String(own.length - workers.length))
    this.idle.classList.toggle('waiting', idle > 0)
    this.idle.disabled = !idle
    this.army.disabled = own.length === workers.length
  }

  private sideButton(art: IconName, count: HTMLElement, label: string, title: string, run: () => void): HTMLButtonElement {
    const button = el('button', 'side-button', icon(art), label, count)
    button.title = title
    button.onclick = run
    return button
  }

  private scoreboard(): HTMLElement {
    const rows = this.world.players.map((p) => {
      const value = el('b')
      this.scores.push(() => setText(value, `${Math.round(p.rosterUsed)} roster, ${this.world.armyValue(p.id)} army`))
      const row = el('div', 'score', el('span', '', FACTIONS[p.faction].name), value)
      row.style.setProperty('--team', playerCss(p.id))
      return row
    })
    return el('div', 'scores framed slim', ...rows)
  }
}
