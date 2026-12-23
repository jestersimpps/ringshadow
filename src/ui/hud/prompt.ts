import type { PointerMode } from '@app/controls'
import { ABILITIES, BUILDINGS } from '@sim/factions'
import { el } from '@ui/dom'
import type { OrderPrompt } from '@ui/hud/types'

const ORDERS: Record<Extract<PointerMode, { kind: 'target' }>['action'], OrderPrompt> = {
  move: { title: 'Move', detail: 'Click where to go. Hold Shift to add stops.' },
  attackMove: { title: 'Attack', detail: 'Click ground to advance, or an enemy to focus it.' },
  patrol: { title: 'Patrol', detail: 'Click the far end of the route.' },
  rally: { title: 'Rally', detail: 'Click where new units should gather.' },
}

export const promptFor = (mode: PointerMode): OrderPrompt | null => {
  switch (mode.kind) {
    case 'normal':
      return null
    case 'target':
      return ORDERS[mode.action]
    case 'cast':
      return { title: ABILITIES[mode.ability].name, detail: mode.ability === 'fullBeam' ? 'Click where the lamp should point.' : 'Click the centre of the area.' }
    case 'place': {
      const def = BUILDINGS[mode.building]
      return { title: def.name, detail: def.onVent ? 'Click a phosphor bloom.' : 'Click open ground. Hold Shift to place several.' }
    }
  }
}

export class PromptLine {
  readonly root = el('p', 'prompt')
  private title = ''

  refresh(mode: PointerMode): void {
    const prompt = promptFor(mode)
    if ((prompt?.title ?? '') === this.title) return
    this.title = prompt?.title ?? ''
    this.root.classList.toggle('show', prompt !== null)
    if (prompt) this.root.replaceChildren(el('strong', '', prompt.title), el('span', '', prompt.detail), el('span', 'cancel', el('kbd', '', 'Esc'), ' cancel'))
  }
}
