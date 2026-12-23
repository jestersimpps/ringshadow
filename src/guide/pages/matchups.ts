import { link, unitHref } from '@guide/parts'
import { DUEL_BUDGET, duelists, duelScore } from '@guide/roster'
import type { GuideUnit } from '@guide/types'
import { GUIDE_FACTIONS } from '@guide/world'
import type { FactionId } from '@sim/types'
import { el } from '@ui/dom'

const CLOSE = 20
const PAIRS: [FactionId, FactionId][] = [['lamplighter', 'gloam'], ['gloam', 'keth'], ['keth', 'lamplighter']]

const cell = (score: number): HTMLElement => {
  if (Math.abs(score) < CLOSE) return el('td', 'even', 'Close')
  return el('td', score > 0 ? 'won' : 'lost', `${score > 0 ? 'Won' : 'Lost'} ${Math.abs(score)}`)
}

const table = ([rows, columns]: [FactionId, FactionId]): HTMLElement => {
  const heading = (unit: GuideUnit, scope: string): HTMLElement => {
    const th = el('th', '', link('', unitHref(unit), unit.name))
    th.scope = scope
    return th
  }
  const foes = duelists(columns)
  return el(
    'section', 'fights',
    el('h2', '', `${GUIDE_FACTIONS[rows].name} against ${GUIDE_FACTIONS[columns].name}`),
    el('div', 'table-scroll', el('table', '',
      el('thead', '', el('tr', '', el('td'), ...foes.map((u) => heading(u, 'col')))),
      el('tbody', '', ...duelists(rows).map((u) => el('tr', '', heading(u, 'row'), ...foes.map((f) => cell(duelScore(u.id, f.id) ?? 0))))))),
  )
}

export const matchupsPage = (): HTMLElement =>
  el(
    'article', 'matchups',
    el('h1', '', 'Test fights'),
    el('p', 'intro', `Each side spends ${DUEL_BUDGET.toLocaleString('en')} resources on one kind of unit, and the two groups fight in the real game with no player helping. Read across a row: "Won 76" means that unit won with about 76% of its health left.`),
    el('p', 'intro', 'These fights leave out abilities, upgrades and mixed armies, so treat them as a starting point. Workers and units without a weapon are not included.'),
    ...PAIRS.map(table),
  )
