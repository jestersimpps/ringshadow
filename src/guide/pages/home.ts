import { link, still, unitHref } from '@guide/parts'
import { isPlayable, ROSTER } from '@guide/roster'
import { pictureOf } from '@guide/stills'
import type { GuideUnit } from '@guide/types'
import { GUIDE_FACTIONS, PLANET } from '@guide/world'
import { FACTION_IDS } from '@sim/factions'
import type { FactionId } from '@sim/types'
import { el } from '@ui/dom'

const LINEUP_SCALE = 0.86

const standing = (unit: GuideUnit): HTMLElement =>
  el('li', '', link(`stander${isPlayable(unit.id) ? '' : ' planned'}`, unitHref(unit), still(unit, pictureOf(unit.id).size * LINEUP_SCALE), el('span', '', unit.name)))

const band = (id: FactionId): HTMLElement => {
  const faction = GUIDE_FACTIONS[id]
  return el(
    'section', `band ${id}`,
    el('div', 'band-text',
      el('div', '', el('h2', '', faction.name), el('p', 'band-lead', `${faction.people}. ${faction.survival}`)),
      el('p', '', faction.history),
      el('p', '', faction.playstyle)),
    el('div', 'lineup', ...[true, false].map((live) => el('ul', '', ...ROSTER[id].filter((u) => isPlayable(u.id) === live).map(standing)))),
  )
}

export const homePage = (): HTMLElement =>
  el(
    'article', 'home',
    el('header', 'cover',
      el('h1', '', 'Field guide'),
      el('p', '', 'Three peoples fight over the iron that falls on Landfall. This is what they fight with: 39 units, 21 buildings and the ground they fight over, filmed in the game itself.')),
    el('dl', 'planet', ...PLANET.map((fact) => el('div', '', el('dt', '', fact.name), el('dd', '', fact.text)))),
    ...FACTION_IDS.map(band),
    el('p', 'legend', 'You can train 21 of these units in a match. The 18 with a dashed name plate are finished and fight in the test fields, but no building trains them yet.'),
  )
