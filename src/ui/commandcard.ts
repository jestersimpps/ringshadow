import type { PointerMode } from '@app/controls'
import type { Selection } from '@app/selection'
import { ABILITIES, BUILDINGS, FACTIONS, UNITS, UPGRADES } from '@sim/factions'
import { canAfford, hasTech } from '@sim/placement'
import type { Building, BuildingId, Command, Cost, Player, Unit, UpgradeId } from '@sim/types'
import type { World } from '@sim/world'
import type { IconName } from '@ui/dom'
import { facts } from '@ui/hud/facts'
import type { PortraitSet } from '@ui/portraits'

export interface CardButton {
  slot: number
  key: string
  label: string
  blurb: string
  image: string | null
  icon: IconName | null
  cost: Cost | null
  roster: number
  time: number
  locked: string | null
  affordable: boolean
  active: boolean
  cooldown: number
  badge: number
  tone: 'go' | 'fight' | 'still' | 'power' | null
  facts: Array<[string, string]>
  run: () => void
}

export interface CardContext {
  world: World
  player: Player
  selection: Selection
  portraits: PortraitSet
  mode: PointerMode
  building: boolean
  setMode: (mode: PointerMode) => void
  setBuilding: (open: boolean) => void
  issue: (command: Command) => void
}

const BUILD_ORDER = ['hq', 'housing', 'barracks', 'collector', 'factory', 'turret', 'lab'] as const

const button = (slot: number, key: string, label: string, blurb: string, run: () => void, extra: Partial<CardButton> = {}): CardButton => ({
  slot, key, label, blurb, run, image: null, icon: null, cost: null, roster: 0, time: 0, locked: null, affordable: true, active: false, cooldown: 0, badge: 0, tone: null, facts: [], ...extra,
})

const missingTech = (p: Player, requires: readonly BuildingId[]): string | null => {
  if (hasTech(p, requires)) return null
  return `Requires ${requires.map((id) => BUILDINGS[id].name).join(', ')}`
}

const buildMenu = (c: CardContext): CardButton[] => {
  const faction = FACTIONS[c.player.faction]
  const buttons = BUILD_ORDER.map((role, slot) => {
    const def = BUILDINGS[faction.buildings[role]]
    return button(slot, `build-${def.id}`, def.name, def.blurb, () => c.setMode({ kind: 'place', building: def.id }), {
      image: c.portraits.get(def.id) ?? null, cost: def.cost, time: def.buildTime, facts: facts(def), locked: missingTech(c.player, def.requires),
      affordable: canAfford(c.player, def.cost), active: c.mode.kind === 'place' && c.mode.building === def.id,
    })
  })
  buttons.push(button(11, 'back', 'Back', 'Return to unit orders.', () => {
    c.setBuilding(false)
    c.setMode({ kind: 'normal' })
  }, { icon: 'cancel' }))
  return buttons
}

const unitCard = (c: CardContext, units: readonly Unit[], lead: Unit): CardButton[] => {
  const ids = units.map((u) => u.id)
  const targeting = (action: 'move' | 'attackMove' | 'patrol'): boolean => c.mode.kind === 'target' && c.mode.action === action
  const buttons: CardButton[] = [
    button(0, 'move', 'Move', 'Go to a point and ignore enemies on the way.', () => c.setMode({ kind: 'target', action: 'move' }), { icon: 'move', tone: 'go', active: targeting('move') }),
    button(1, 'patrol', 'Patrol', 'Walk back and forth, attacking anything met.', () => c.setMode({ kind: 'target', action: 'patrol' }), { icon: 'patrol', tone: 'go', active: targeting('patrol') }),
    button(4, 'attack', 'Attack', 'Advance to a point and fight everything on the way. Click an enemy to focus it.', () => c.setMode({ kind: 'target', action: 'attackMove' }), { icon: 'attack', tone: 'fight', active: targeting('attackMove') }),
    button(5, 'stop', 'Stop', 'Drop all orders.', () => c.issue({ kind: 'stop', units: ids }), { icon: 'stop', tone: 'still' }),
    button(6, 'hold', 'Hold', 'Stand still and only fight what comes into range.', () => c.issue({ kind: 'hold', units: ids }), { icon: 'hold', tone: 'still', active: units.every((u) => u.hold) }),
  ]
  if (lead.def.role === 'worker') {
    buttons.push(button(8, 'build', 'Build', 'Open the list of structures.', () => c.setBuilding(true), { icon: 'build', tone: 'power' }))
  }
  const ability = lead.def.ability
  if (!ability) return buttons
  const def = ABILITIES[ability]
  const casters = units.filter((u) => u.def.ability === ability)
  const wait = Math.max(0, Math.min(...casters.map((u) => u.abilityReady)) - c.world.time)
  buttons.push(button(8, `cast-${ability}`, def.name, def.blurb, () => {
    if (def.targeted) c.setMode({ kind: 'cast', ability })
    else c.issue({ kind: 'cast', units: casters.map((u) => u.id), ability, x: 0, y: 0, queue: false })
  }, { icon: ability, tone: 'power', cooldown: wait / def.cooldown, active: c.mode.kind === 'cast' && c.mode.ability === ability }))
  return buttons
}

export const upgradeIcon = (id: UpgradeId): IconName => (id.includes('Arms') ? 'arms' : id.includes('Plate') ? 'plate' : 'special')

const nextUpgrades = (b: Building, p: Player): UpgradeId[] =>
  b.def.researches.filter((id) => {
    if (p.upgrades.has(id)) return false
    const before = UPGRADES[id].requires
    return !before || p.upgrades.has(before)
  })

const buildingCard = (c: CardContext, group: readonly Building[], lead: Building): CardButton[] => {
  if (lead.progress < 1) {
    return [button(11, 'cancel', 'Cancel', 'Tear it down and recover 75% of the cost.', () => c.issue({ kind: 'cancel', building: lead.id, index: 0 }), { icon: 'cancel' })]
  }
  const same = group.filter((b) => b.def.id === lead.def.id && b.progress >= 1)
  const shortest = (): Building => same.reduce((a, b) => (b.queue.length < a.queue.length ? b : a), lead)
  const buttons: CardButton[] = lead.def.trains.map((id, slot) => {
    const def = UNITS[id]
    return button(slot, `train-${id}`, def.batch > 1 ? `${def.name} ×${def.batch}` : def.name, def.blurb, () => c.issue({ kind: 'train', building: shortest().id, unit: id }), {
      image: c.portraits.get(id) ?? null, cost: def.cost, roster: def.roster, time: def.buildTime, facts: facts(def),
      badge: same.reduce((sum, b) => sum + b.queue.filter((q) => q.id === id).length, 0),
      locked: missingTech(c.player, def.requires), affordable: canAfford(c.player, def.cost),
    })
  })
  nextUpgrades(lead, c.player).forEach((id, slot) => {
    const def = UPGRADES[id]
    buttons.push(button(slot, `research-${id}`, def.name, def.blurb, () => c.issue({ kind: 'research', building: lead.id, upgrade: id }), {
      icon: upgradeIcon(id), tone: 'power', cost: def.cost, time: def.time, affordable: canAfford(c.player, def.cost), locked: c.player.researching.has(id) ? 'In progress' : null,
    }))
  })
  if (lead.def.trains.length) {
    buttons.push(button(8, 'rally', 'Rally', 'Choose where new units gather. Right-click works too.', () => c.setMode({ kind: 'target', action: 'rally' }), { icon: 'rally', tone: 'go', active: c.mode.kind === 'target' && c.mode.action === 'rally' }))
  }
  if (lead.queue.length) {
    buttons.push(button(11, 'cancel', 'Cancel last', 'Remove the last item in the queue for a full refund.', () => c.issue({ kind: 'cancel', building: lead.id, index: lead.queue.length - 1 }), { icon: 'cancel' }))
  }
  return buttons
}

export const buildCard = (c: CardContext): CardButton[] => {
  const units = c.selection.ownUnits
  const lead = c.selection.lead()
  if (lead?.kind === 'unit' && lead.owner === c.player.id) {
    return c.building && units.some((u) => u.def.role === 'worker') ? buildMenu(c) : unitCard(c, units, lead)
  }
  if (lead?.kind === 'building' && lead.owner === c.player.id) return buildingCard(c, c.selection.ownBuildings, lead)
  return []
}
