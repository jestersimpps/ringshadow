import { PHOSPHOR_RATE } from '@sim/production'
import type { Player } from '@sim/types'
import type { World } from '@sim/world'
import { el, icon, setText, type IconName } from '@ui/dom'
import type { Shortage } from '@ui/hud/types'

interface Cell {
  root: HTMLElement
  value: HTMLElement
  note: HTMLElement
}

const TIGHT = 3

const cell = (kind: Shortage, art: IconName, title: string): Cell => {
  const value = el('b')
  const note = el('span', 'rate')
  const root = el('div', `res ${kind}`, icon(art), el('div', '', value, note))
  root.title = title
  return { root, value, note }
}

export class ResourceBar {
  readonly root: HTMLElement
  private readonly cells: Record<Shortage, Cell> = {
    iron: cell('iron', 'iron', 'Skyiron. Workers dig it up.'),
    phosphor: cell('phosphor', 'phosphor', 'Phosphor. Collectors draw it from blooms.'),
    roster: cell('roster', 'roster', 'Roster used and available. Housing raises the limit.'),
  }

  constructor(private readonly world: World, private readonly player: Player) {
    const { iron, phosphor, roster } = this.cells
    roster.root.append(el('i', 'fill'))
    this.root = el('div', 'resources framed slim', iron.root, phosphor.root, roster.root)
  }

  refresh(): void {
    const { world, player } = this
    const { iron, phosphor, roster } = this.cells
    setText(iron.value, String(Math.floor(player.iron)))
    setText(iron.note, `+${Math.round(player.incomeRate)}/min`)
    setText(phosphor.value, String(Math.floor(player.phosphor)))
    const collectors = world.buildings.filter((b) => b.owner === player.id && b.def.role === 'collector' && b.progress >= 1).length
    setText(phosphor.note, `+${Math.round(collectors * PHOSPHOR_RATE * 60)}/min`)
    const used = Math.ceil(player.rosterUsed)
    const free = player.rosterCap - used
    setText(roster.value, `${used}/${player.rosterCap}`)
    setText(roster.note, free <= 0 ? 'full' : free <= TIGHT ? `${free} left` : 'roster')
    roster.root.classList.toggle('full', free <= 0)
    roster.root.classList.toggle('tight', free > 0 && free <= TIGHT)
    roster.root.style.setProperty('--share', String(Math.min(1, used / Math.max(1, player.rosterCap))))
  }

  flash(kind: Shortage): void {
    const { root } = this.cells[kind]
    root.classList.remove('short')
    void root.offsetWidth
    root.classList.add('short')
  }
}
