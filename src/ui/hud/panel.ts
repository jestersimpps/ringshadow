import { playerCss } from '@render/palette'
import { armsMultiplier, plateBonus } from '@sim/combat'
import { QUEUE_MAX } from '@sim/commands'
import { UNITS, UPGRADES } from '@sim/factions'
import { litterIn } from '@sim/production'
import type { Building, Unit, UnitId, UpgradeId } from '@sim/types'
import { rangeOf, speedOf } from '@sim/units'
import { upgradeIcon } from '@ui/commandcard'
import { clock, el, icon, setText } from '@ui/dom'
import { healthColor, healthShare } from '@ui/health'
import { describeRole, rangeText } from '@ui/hud/facts'
import type { HudContext } from '@ui/hud/types'

type Body = Unit | Building

const MAX_CELLS = 45
const ROOMY_CELLS = 26
const round = (n: number): string => String(Math.round(n * 10) / 10)

export class SelectionPanel {
  readonly root = el('section', 'panel framed')
  private key = ''
  private live: Array<() => void> = []

  constructor(private readonly context: HudContext) {}

  refresh(): void {
    const { selection, player } = this.context
    const entities = selection.entities()
    const lead = selection.lead()
    const queue = lead?.kind === 'building' ? lead.queue.map((q) => q.id).join() + (lead.progress < 1 ? 'b' : '') : ''
    const key = `${entities.map((e) => e.id).join()}|${selection.subgroup}|${queue}|${player ? [...player.upgrades].join() : ''}`
    if (key === this.key) return
    this.key = key
    this.live = []
    this.root.classList.toggle('bare', !entities.length)
    if (selection.resource) this.showResource()
    else if (!lead) this.showEmpty()
    else if (entities.length > 1) this.showGroup(entities.filter((e): e is Body => e.kind === 'unit' || e.kind === 'building'), lead)
    else this.showSingle(lead)
    this.animate()
  }

  animate(): void {
    for (const update of this.live) update()
  }

  private showEmpty(): void {
    const hint = this.context.player
      ? ['Drag a box around your units, or press ', el('kbd', '', '`'), ' for an idle worker.']
      : ['Click anything on the field to inspect it.']
    this.root.replaceChildren(el('p', 'empty', ...hint))
  }

  private showResource(): void {
    const e = this.context.selection.resource
    if (!e) return
    const vent = e.kind === 'vent'
    const amount = el('p', 'status')
    if (!vent) this.live.push(() => setText(amount, `${e.amount} left`))
    this.root.replaceChildren(
      el('div', `portrait large ${vent ? 'phosphor' : 'iron'}`, icon(vent ? 'phosphor' : 'iron')),
      el('div', 'about', el('h2', '', vent ? 'Phosphor bloom' : 'Skyiron'), amount, el('p', 'blurb', vent ? 'Build a collector on it for a steady 78 phosphor a minute.' : 'Fell out of the rings a long time ago. Workers dig it up and carry it home.')),
    )
  }

  private portrait(id: string, size: 'large' | 'medium' | 'small'): HTMLElement {
    const img = el('img')
    img.src = this.context.portraits.get(id as UnitId) ?? ''
    img.alt = ''
    return el('div', `portrait ${size}`, img)
  }

  private bar(read: () => number, className = ''): HTMLElement {
    const bar = el('div', `bar ${className}`)
    this.live.push(() => {
      const share = read()
      bar.style.setProperty('--share', String(share))
      if (!className) bar.style.setProperty('--tone', healthColor(share))
    })
    return bar
  }

  private showSingle(e: Body): void {
    const { hooks, player } = this.context
    const hp = el('span', 'hp')
    const status = el('p', 'status')
    this.live.push(() => {
      setText(hp, `${Math.max(0, Math.ceil(e.hp))} / ${e.maxHp}`)
      setText(status, e.kind === 'unit' ? this.unitStatus(e) : this.buildingStatus(e))
    })
    const portrait = this.portrait(e.def.id, 'large')
    portrait.style.setProperty('--team', playerCss(e.owner))
    portrait.title = 'Centre the view here'
    portrait.onclick = (): void => hooks.focus(e.x, e.y)
    const about = el(
      'div', 'about',
      el('header', '', el('h2', '', e.def.name), el('span', 'role', describeRole(e.def)), status),
      el('div', 'health', this.bar(() => healthShare(e)), hp),
      this.stats(e),
      el('p', 'blurb', e.def.blurb),
    )
    this.root.replaceChildren(portrait, about)
    if (e.kind === 'building' && e.owner === player?.id && e.queue.length) this.root.append(this.queue(e))
  }

  private buildingStatus(b: Building): string {
    if (b.progress < 1) return `Building, ${Math.floor(b.progress * 100)}%`
    const wait = litterIn(this.context.world, b)
    if (wait !== null) return `Free skitters in ${clock(wait)}`
    const works = b.def.trains.length + b.def.researches.length > 0
    return works && b.owner === this.context.player?.id && !b.queue.length ? 'Nothing in production' : ''
  }

  private unitStatus(u: Unit): string {
    const w = this.context.world
    if (u.hidden) return 'Hidden'
    if (u.rootUntil > w.time) return 'Snared'
    if (u.burnUntil > w.time) return 'Burning'
    if (u.def.faction === 'keth' && w.isDetected(u)) return 'Exposed by a detector'
    if (u.def.role === 'worker') return { gather: 'Digging', build: 'Building', idle: 'Idle', move: u.cargo ? 'Hauling skyiron' : 'Moving', attack: 'Fighting' }[u.action]
    return u.hold ? 'Holding position' : { gather: '', build: '', idle: 'Ready', move: 'Moving', attack: 'Fighting' }[u.action]
  }

  private stats(e: Body): HTMLElement {
    const { world } = this.context
    const owner = world.player(e.owner)
    const list = el('dl', 'stats')
    const add = (label: string, value: string, bonus = ''): HTMLElement => {
      const dd = el('dd', '', value, bonus ? el('em', '', bonus) : null)
      list.append(el('div', '', el('dt', '', label), dd))
      return dd
    }
    const { weapon } = e.def
    if (weapon) {
      const extra = weapon.damage * (armsMultiplier(owner) - 1)
      const range = e.kind === 'unit' ? rangeOf(world, e) : weapon.range
      add('Damage', round(weapon.damage), extra ? `+${round(extra)}` : '')
      add('Per second', round((weapon.damage + extra) / weapon.cooldown))
      add('Range', rangeText(weapon.range), range > weapon.range ? `+${round(range - weapon.range)}` : '')
      add('Hits', weapon.hitsAir ? 'Ground, air' : 'Ground')
    }
    if (e.kind === 'unit') {
      if (e.def.heal) add('Heals', `${e.def.heal}/s`)
      const plate = plateBonus(owner)
      add('Armour', String(e.def.armor), plate ? `+${plate}` : '')
      const speed = add('Speed', '')
      this.live.push(() => setText(speed, round(speedOf(world, e))))
    }
    if (e.def.detect) add('Detects', String(e.def.detect))
    if (e.kind === 'building' && e.def.roster) add('Roster', `+${e.def.roster}`)
    if (e.kind === 'unit' && e.def.role !== 'worker') {
      const kills = add('Kills', '')
      this.live.push(() => setText(kills, String(e.kills)))
    }
    return list
  }

  private queue(b: Building): HTMLElement {
    const { hooks, portraits } = this.context
    const first = b.queue[0] as Building['queue'][number]
    const left = el('span', 'left')
    this.live.push(() => {
      const item = b.queue[0]
      setText(left, item ? clock(Math.ceil(item.total - item.time)) : '')
    })
    const slots = Array.from({ length: QUEUE_MAX }, (_, i) => {
      const q = b.queue[i]
      if (!q) return el('span', 'queue-slot')
      const name = q.kind === 'unit' ? UNITS[q.id as UnitId].name : UPGRADES[q.id as UpgradeId].name
      const src = portraits.get(q.id as UnitId)
      const art = src ? el('img') : icon(q.kind === 'upgrade' ? upgradeIcon(q.id as UpgradeId) : 'special')
      if (art instanceof HTMLImageElement) {
        art.src = src as string
        art.alt = name
      }
      const node = el('button', 'queue-slot queued', art)
      node.title = `Cancel ${name} for a full refund`
      node.onclick = (): void => hooks.cancelQueue(b.id, i)
      return node
    })
    const name = first.kind === 'unit' ? UNITS[first.id as UnitId].name : UPGRADES[first.id as UpgradeId].name
    const share = (): number => {
      const item = b.queue[0]
      return item ? item.time / item.total : 0
    }
    return el('div', 'queue', el('p', '', el('strong', '', name), left), this.bar(share, 'progress'), el('div', 'queue-items', ...slots))
  }

  private showGroup(entities: Body[], lead: Body): void {
    const order = this.context.selection.types()
    const sorted = [...entities].sort((a, b) => order.indexOf(a.def.id) - order.indexOf(b.def.id))
    const tabs = order.map((id, i) => this.typeTab(i, sorted.filter((e) => e.def.id === id), id === lead.def.id))
    if (order.length > 1) tabs.push(el('p', 'cycle', el('kbd', '', 'Tab'), ' next type'))
    const cells = sorted.slice(0, MAX_CELLS).map((e) => this.cell(e, entities, e.def.id === lead.def.id))
    const extra = sorted.length > MAX_CELLS ? el('span', 'more', `+${sorted.length - MAX_CELLS}`) : null
    this.root.replaceChildren(el('div', 'squad', el('div', 'types', ...tabs), el('div', `group${cells.length <= ROOMY_CELLS ? ' roomy' : ''}`, ...cells, extra)))
  }

  private typeTab(index: number, members: Body[], active: boolean): HTMLElement {
    const { selection, hooks } = this.context
    const first = members[0] as Body
    const tab = el('button', `type${active ? ' active' : ''}`, this.portrait(first.def.id, 'medium'), el('div', '', el('strong', '', first.def.name), el('span', '', String(members.length)), this.bar(() => members.reduce((sum, e) => sum + healthShare(e), 0) / members.length)))
    tab.title = 'Click to command this type. Double-click to select only these.'
    tab.onclick = (event): void => {
      if (event.detail > 1) hooks.select(members.map((e) => e.id))
      else selection.subgroup = index
    }
    return tab
  }

  private cell(e: Body, all: readonly Body[], lead: boolean): HTMLElement {
    const { hooks } = this.context
    const cell = this.portrait(e.def.id, 'small')
    cell.classList.toggle('lead', lead)
    cell.append(this.bar(() => healthShare(e)))
    cell.title = `${e.def.name}. Shift-click to drop it from the selection.`
    cell.onclick = (event): void => {
      if (event.shiftKey) hooks.select(all.filter((x) => x !== e).map((x) => x.id))
      else if (event.metaKey || event.ctrlKey) hooks.select(all.filter((x) => x.def.id === e.def.id).map((x) => x.id))
      else hooks.select([e.id])
    }
    return cell
  }
}
