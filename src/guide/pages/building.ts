import { buildingNeighbours } from '@guide/buildings'
import { buildingClips } from '@guide/clips'
import { buildingHref, costText, link, numbersCard, still, unitHref } from '@guide/parts'
import { unitOf } from '@guide/roster'
import { theatre } from '@guide/stage/theatre'
import type { GuideBuilding, GuideId } from '@guide/types'
import type { UnitPage } from '@guide/pages/unit'
import { upgradeTable } from '@guide/pages/buildings'
import { GUIDE_FACTIONS } from '@guide/world'
import { BUILDINGS } from '@sim/factions'
import type { BuildingDef } from '@sim/types'
import { el } from '@ui/dom'
import { rangeText } from '@ui/hud/facts'

const numbers = (def: BuildingDef): [string, string][] => {
  const { weapon } = def
  const rows: [string, string][] = [['Cost', costText(def.cost)], ['Build time', `${def.buildTime} s`], ['Health', String(def.hp)]]
  if (def.roster) rows.push(['Room for', `${def.roster} roster`])
  if (weapon) rows.push(['Damage', `${weapon.damage} every ${weapon.cooldown} s`], ['Range', rangeText(weapon.range)])
  if (def.detect) rows.push(['Finds hidden units', `Within ${def.detect}`])
  if (def.onVent) rows.push(['Stands on', 'A phosphor bloom'])
  if (def.requires.length) rows.push(['Needs', def.requires.map((id) => BUILDINGS[id].name).join(', ')])
  return rows
}

const trainees = (def: BuildingDef): HTMLElement | null =>
  def.trains.length === 0 ? null : el('section', 'versus-list', el('h2', '', 'Trains'), el('ul', 'trainees', ...def.trains.map((id) => {
    const unit = unitOf(id as GuideId)
    return el('li', '', link(`versus ${unit.faction}`, unitHref(unit), el('span', 'versus-art', still(unit, 64)), el('span', 'versus-text', el('strong', '', unit.name), el('span', '', unit.summary))))
  })))

export const buildingPage = (building: GuideBuilding): UnitPage => {
  const def = BUILDINGS[building.id]
  const { root, destroy } = theatre(def.name, buildingClips(building))
  const [previous, next] = buildingNeighbours(building)
  return {
    destroy,
    root: el(
      'article', `unit ${def.faction}`,
      el('header', 'unit-head', el('h1', '', def.name), el('p', 'unit-job', `Building, ${GUIDE_FACTIONS[def.faction].name}`), el('p', 'unit-summary', def.blurb)),
      root,
      el('div', 'reading', el('div', 'prose', el('h2', '', 'Why you build it'), el('p', '', building.purpose)), numbersCard(numbers(def))),
      trainees(def),
      def.researches.length ? el('section', 'versus-list', el('h2', '', 'Researches'), upgradeTable(def.researches)) : null,
      el('nav', 'turn', link('', buildingHref(previous.id), `Previous: ${BUILDINGS[previous.id].name}`), link('', buildingHref(next.id), `Next: ${BUILDINGS[next.id].name}`)),
    ),
  }
}
