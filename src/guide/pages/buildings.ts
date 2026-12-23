import { buildingsOf } from '@guide/buildings'
import { buildingHref, costText, link, portrait } from '@guide/parts'
import type { GuideBuilding } from '@guide/types'
import { GUIDE_FACTIONS } from '@guide/world'
import { BUILDINGS, FACTION_IDS, UPGRADES } from '@sim/factions'
import type { FactionId, UpgradeId } from '@sim/types'
import { el } from '@ui/dom'

const heading = (text: string, scope: string): HTMLElement => {
  const th = el('th', '', text)
  th.scope = scope
  return th
}

export const upgradeTable = (ids: readonly UpgradeId[]): HTMLElement =>
  el('div', 'table-scroll', el('table', 'upgrades',
    el('thead', '', el('tr', '', ...['Upgrade', 'What it does', 'Cost', 'Time'].map((t) => heading(t, 'col')))),
    el('tbody', '', ...ids.map((id) => {
      const { name, blurb, cost, time, requires } = UPGRADES[id]
      return el('tr', '', heading(name, 'row'), el('td', '', requires ? `${blurb} Needs ${UPGRADES[requires].name}.` : blurb), el('td', '', costText(cost)), el('td', '', `${time} s`))
    }))))

const site = ({ id }: GuideBuilding): HTMLElement =>
  el('li', '', link('stander', buildingHref(id), portrait(id, BUILDINGS[id].size * 18 + 76), el('span', '', BUILDINGS[id].name)))

const camp = (faction: FactionId): HTMLElement => {
  const buildings = buildingsOf(faction)
  return el(
    'section', `band ${faction}`,
    el('h2', '', GUIDE_FACTIONS[faction].name),
    el('div', 'lineup', el('ul', '', ...buildings.map(site))),
    el('h3', '', 'Upgrades'),
    upgradeTable(buildings.flatMap((b) => BUILDINGS[b.id].researches)),
  )
}

export const buildingsPage = (): HTMLElement =>
  el(
    'article', 'buildings',
    el('h1', '', 'Buildings and upgrades'),
    el('p', 'intro', 'Every faction has seven buildings: a base, housing, a phosphor collector, two that train units, a turret and a place for research. Pick one to see it go up, work and fall.'),
    ...FACTION_IDS.map(camp),
  )
