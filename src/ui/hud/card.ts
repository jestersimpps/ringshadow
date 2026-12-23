import { keyLabel } from '@app/controls'
import type { Player } from '@sim/types'
import { buildCard, type CardButton } from '@ui/commandcard'
import { el, icon, setText, type IconName } from '@ui/dom'
import type { HudContext, Shortage } from '@ui/hud/types'

const SLOTS = 12
const PRESS_MS = 120

interface Price {
  kind: Shortage
  art: IconName
  value: number
  short: boolean
}

const prices = (b: CardButton, p: Player): Price[] => {
  const all: Price[] = [
    { kind: 'iron', art: 'iron', value: b.cost?.iron ?? 0, short: p.iron < (b.cost?.iron ?? 0) },
    { kind: 'phosphor', art: 'phosphor', value: b.cost?.phosphor ?? 0, short: p.phosphor < (b.cost?.phosphor ?? 0) },
    { kind: 'roster', art: 'roster', value: b.roster, short: p.rosterCap - p.rosterUsed < b.roster },
  ]
  return all.filter((x) => x.value > 0)
}

export class CommandCard {
  readonly root = el('div', 'card framed')
  readonly tip = el('div', 'tip framed slim')
  private readonly slots: HTMLButtonElement[]
  private buttons: CardButton[] = []
  private key = ''
  private hovered = -1

  constructor(private readonly context: HudContext) {
    this.slots = Array.from({ length: SLOTS }, (_, i) => this.createSlot(i))
    this.root.append(...this.slots, this.tip)
    this.tip.setAttribute('role', 'tooltip')
  }

  refresh(): void {
    const { player } = this.context
    if (!player) return
    const context = this.context.hooks.card()
    this.buttons = context ? buildCard(context) : []
    const key = this.buttons
      .map((b) => [b.slot, b.key, b.locked ?? '', b.active, b.badge, Math.ceil(b.cooldown * 40), prices(b, player).map((x) => x.short).join()].join())
      .join('|')
    if (key !== this.key) {
      this.key = key
      this.slots.forEach((node, i) => this.paint(node, this.buttons.find((b) => b.slot === i), player))
    }
    if (this.hovered >= 0) this.showTip(this.hovered)
  }

  press(slot: number): boolean {
    this.refresh()
    const b = this.buttons.find((x) => x.slot === slot)
    if (!b || b.locked) return false
    b.run()
    const node = this.slots[slot]
    node?.classList.add('pressed')
    window.setTimeout(() => node?.classList.remove('pressed'), PRESS_MS)
    this.refresh()
    return true
  }

  private createSlot(index: number): HTMLButtonElement {
    const node = el('button', 'slot empty')
    node.onclick = (): void => {
      this.press(index)
    }
    node.onpointerenter = (): void => {
      this.hovered = index
      this.showTip(index)
    }
    node.onpointerleave = (): void => {
      this.hovered = -1
      this.tip.classList.remove('show')
    }
    return node
  }

  private paint(node: HTMLButtonElement, b: CardButton | undefined, player: Player): void {
    node.disabled = !b
    node.className = 'slot'
    if (!b) {
      node.classList.add('empty')
      node.replaceChildren()
      node.removeAttribute('aria-label')
      return
    }
    const cost = prices(b, player).filter((x) => x.kind !== 'roster')
    node.classList.toggle('locked', b.locked !== null)
    node.classList.toggle('poor', cost.some((x) => x.short))
    node.classList.toggle('active', b.active)
    node.classList.toggle('waiting', b.cooldown > 0)
    if (b.tone) node.classList.add(b.tone)
    node.style.setProperty('--cooldown', String(b.cooldown))
    node.setAttribute('aria-label', b.label)
    const face = cost.length && !b.locked ? el('span', 'price', ...cost.map((x) => el('span', `${x.kind}${x.short ? ' short' : ''}`, String(x.value)))) : null
    const parts = [this.art(b), el('kbd', '', keyLabel(b.slot)), b.badge ? el('span', 'badge', `×${b.badge}`) : null, b.locked ? icon('lock') : null, face]
    node.replaceChildren(...parts.filter((x): x is HTMLElement | SVGSVGElement => x !== null))
  }

  private art(b: CardButton): HTMLElement | SVGSVGElement | null {
    if (!b.image) return b.icon ? icon(b.icon) : null
    const img = el('img')
    img.src = b.image
    img.alt = ''
    return img
  }

  private showTip(slot: number): void {
    const { player } = this.context
    const b = this.buttons.find((x) => x.slot === slot)
    this.tip.classList.toggle('show', b !== undefined)
    if (!b || !player) return
    const costs = prices(b, player).map((x) => el('span', `${x.kind}${x.short ? ' short' : ''}`, icon(x.art), String(x.value)))
    if (b.time) costs.push(el('span', '', icon('idle'), `${b.time}s`))
    const lock = el('p', 'lock', icon('lock'), el('span'))
    setText(lock.lastElementChild as HTMLElement, b.locked ?? '')
    this.tip.replaceChildren(
      ...[
        el('header', '', el('strong', '', b.label), el('kbd', '', keyLabel(slot))),
        costs.length ? el('div', 'costs', ...costs) : null,
        el('p', '', b.blurb),
        b.facts.length ? el('dl', 'stats', ...b.facts.map(([label, value]) => el('div', '', el('dt', '', label), el('dd', '', value)))) : null,
        b.locked ? lock : null,
      ].filter((x): x is HTMLElement => x !== null),
    )
  }
}
