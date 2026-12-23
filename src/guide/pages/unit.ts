import { unitClips } from '@guide/clips'
import { costText, link, numbersCard, still, status, unitHref } from '@guide/parts'
import { duelScore, HAS_PROVING_GROUND, neighbours, unitOf } from '@guide/roster'
import { theatre } from '@guide/stage/theatre'
import type { GuideUnit, Matchup } from '@guide/types'
import { GUIDE_FACTIONS } from '@guide/world'
import { ABILITIES, UNITS } from '@sim/factions'
import type { UnitDef } from '@sim/types'
import { el } from '@ui/dom'
import { rangeText } from '@ui/hud/facts'

export interface UnitPage {
  root: HTMLElement
  destroy: () => void
}

const result = (unit: GuideUnit, foe: GuideUnit): HTMLElement | null => {
  const score = duelScore(unit.id, foe.id)
  if (score === null) return null
  return el('span', 'result', score > 0 ? `Won the test fight with ${score}% health left` : `Lost the test fight, enemy kept ${-score}%`)
}

const matchup = (unit: GuideUnit, match: Matchup): HTMLElement => {
  const foe = unitOf(match.id)
  return el('li', '', link(`versus ${foe.faction}`, unitHref(foe), el('span', 'versus-art', still(foe, 64)), el('span', 'versus-text', el('strong', '', foe.name), el('span', '', match.why), result(unit, foe))))
}

const matchups = (unit: GuideUnit, title: string, list: Matchup[], empty: string): HTMLElement =>
  el('section', 'versus-list', el('h2', '', title), list.length ? el('ul', '', ...list.map((m) => matchup(unit, m))) : el('p', 'nothing', empty))

const numbers = (def: UnitDef): [string, string][] => {
  const { weapon } = def
  const rows: [string, string][] = [['Cost', `${costText(def.cost)}${def.batch > 1 ? ` for ${def.batch}` : ''}`], ['Health', String(def.hp)], ['Armour', `${def.armor}, ${def.armorClass}`], ['Speed', String(def.speed)], ['Sight', String(def.sight)]]
  if (weapon) {
    rows.push(['Damage', `${weapon.damage} every ${weapon.cooldown} s`], ['Range', rangeText(weapon.range)])
    rows.push(['Hits', weapon.hitsAir && weapon.hitsGround ? 'Ground and air' : weapon.hitsAir ? 'Air only' : 'Ground only'])
  }
  if (def.heal) rows.push(['Heals', `${def.heal} health a second`])
  if (def.detect) rows.push(['Finds hidden units', `Within ${def.detect}`])
  if (def.ability) rows.push(['Ability', ABILITIES[def.ability].name])
  return rows
}

export const unitPage = (unit: GuideUnit): UnitPage => {
  const { root, destroy } = theatre(unit.name, unitClips(unit))
  const [previous, next] = neighbours(unit)
  const rival = unit.beats[0] ?? unit.losesTo[0]
  return {
    destroy,
    root: el(
      'article', `unit ${unit.faction}`,
      el('header', 'unit-head',
        el('h1', '', unit.name),
        el('p', 'unit-job', `${unit.job}, ${GUIDE_FACTIONS[unit.faction].name}`, status(unit)),
        el('p', 'unit-summary', unit.summary)),
      root,
      el('div', 'reading',
        el('div', 'prose', el('h2', '', 'Why it exists'), el('p', '', unit.purpose), el('h2', '', 'Backstory'), el('p', '', unit.story)),
        numbersCard(numbers(UNITS[unit.id]))),
      el('div', 'versus-columns',
        matchups(unit, 'Strong against', unit.beats, 'Nothing. It is a worker, so keep it out of fights.'),
        matchups(unit, 'Weak against', unit.losesTo, '')),
      el('p', 'more-links', link('more', '#/matchups', 'See every test fight'), rival && HAS_PROVING_GROUND ? link('more', `./proving.html?fight=${unit.id},${rival.id}`, `Watch it fight the ${unitOf(rival.id).name}`) : null),
      el('nav', 'turn', link('', unitHref(previous), `Previous: ${previous.name}`), link('', unitHref(next), `Next: ${next.name}`)),
    ),
  }
}
