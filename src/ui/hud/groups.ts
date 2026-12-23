import type { Building, EntityId, Unit } from '@sim/types'
import { el, setText } from '@ui/dom'
import type { HudContext } from '@ui/hud/types'

interface GroupTab {
  root: HTMLButtonElement
  image: HTMLImageElement
  count: HTMLElement
}

const SLOTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0] as const
const HURT_SECONDS = 1.5

export class GroupTabs {
  readonly root = el('div', 'groups')
  private readonly tabs = new Map<number, GroupTab>()

  constructor(private readonly context: HudContext) {
    for (const slot of SLOTS) {
      const image = el('img')
      image.alt = ''
      const count = el('span', 'count')
      const root = el('button', 'group-tab', el('kbd', '', String(slot)), image, count)
      root.title = `Group ${slot}. Press ${slot} to select, twice to go there.`
      root.hidden = true
      root.onclick = (event): void => context.hooks.recall(slot, event.detail > 1)
      this.tabs.set(slot, { root, image, count })
      this.root.append(root)
    }
  }

  refresh(): void {
    const { selection, world, portraits } = this.context
    for (const [slot, tab] of this.tabs) {
      const members = this.members(selection.groups[slot] as EntityId[])
      tab.root.hidden = !members.length
      const lead = members[0]
      if (!lead) continue
      const src = portraits.get(this.commonest(members)) ?? ''
      if (tab.image.getAttribute('src') !== src) tab.image.src = src
      setText(tab.count, String(members.length))
      tab.root.classList.toggle('active', members.length === selection.ids.size && members.every((e) => selection.ids.has(e.id)))
      tab.root.classList.toggle('hurt', members.some((e) => world.time - e.lastHit < HURT_SECONDS))
    }
  }

  private members(ids: readonly EntityId[]): Array<Unit | Building> {
    return ids.map((id) => this.context.world.entity(id)).filter((e): e is Unit | Building => (e?.kind === 'unit' || e?.kind === 'building') && !e.dead)
  }

  private commonest(members: ReadonlyArray<Unit | Building>): Unit['def']['id'] | Building['def']['id'] {
    const tally = new Map<Unit['def']['id'] | Building['def']['id'], number>()
    for (const e of members) tally.set(e.def.id, (tally.get(e.def.id) ?? 0) + 1)
    return ([...tally].sort((a, b) => b[1] - a[1])[0] as [Unit['def']['id'], number])[0]
  }
}
