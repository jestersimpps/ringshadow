import { BUILDINGS, FACTIONS, UNITS } from '@sim/factions'
import type { Player } from '@sim/types'
import type { World } from '@sim/world'
import { el } from '@ui/dom'

interface Step {
  text: string
  detail: string
  done: () => boolean
}

export class Guide {
  readonly root = el('aside', 'guide framed slim')
  private index = 0
  private readonly steps: Step[]

  constructor(world: World, player: Player) {
    const f = FACTIONS[player.faction]
    const name = (role: keyof typeof f.buildings): string => BUILDINGS[f.buildings[role]].name
    const worker = UNITS[f.units.worker].name
    const has = (role: keyof typeof f.buildings, count = 1): boolean => world.buildings.filter((b) => b.owner === player.id && b.def.role === role).length >= count
    const fighters = (): number => world.units.filter((u) => u.owner === player.id && u.def.role !== 'worker').length
    this.steps = [
      { text: `Train a ${worker}`, detail: `Click your ${name('hq')}, then press Q. Keep doing this for the first few minutes.`, done: () => world.units.filter((u) => u.owner === player.id && u.def.role === 'worker').length > 8 },
      { text: `Build a ${name('barracks')}`, detail: `Select a ${worker}, press Z to open the build list, then E.`, done: () => has('barracks') },
      { text: `Build a ${name('housing')}`, detail: 'Roster is your unit limit. When it fills up, production stops.', done: () => has('housing') },
      { text: `Put a ${name('collector')} on a phosphor bloom`, detail: 'The glowing green patches. Phosphor pays for upgrades and advanced units.', done: () => has('collector') },
      { text: 'Raise six fighters', detail: `Train them at the ${name('barracks')}. Drag a box to select, press A and click to attack-move.`, done: () => fighters() >= 6 },
      { text: 'Claim a second base', detail: `Build another ${name('hq')} beside a fresh ore field.`, done: () => has('hq', 2) },
      { text: 'Finish it', detail: 'Destroy every enemy structure.', done: () => world.winner === player.id },
    ]
    this.render()
  }

  update(): void {
    const step = this.steps[this.index]
    if (!step?.done()) return
    while (this.steps[this.index]?.done()) this.index++
    this.render()
  }

  private render(): void {
    const step = this.steps[this.index]
    this.root.hidden = !step
    if (!step) return
    const track = el('div', 'guide-steps', ...this.steps.map((_, i) => el('i', i < this.index ? 'done' : i === this.index ? 'now' : '')))
    track.setAttribute('role', 'img')
    track.setAttribute('aria-label', `Step ${this.index + 1} of ${this.steps.length}`)
    this.root.replaceChildren(track, el('strong', '', step.text), el('p', '', step.detail))
  }
}
