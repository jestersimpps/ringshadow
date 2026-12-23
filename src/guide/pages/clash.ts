import { link, still, unitHref } from '@guide/parts'
import { ALL_UNITS, HAS_PROVING_GROUND, ROSTER, unitOf } from '@guide/roster'
import type { GuideUnit } from '@guide/types'
import { GUIDE_FACTIONS } from '@guide/world'
import { meet } from '@render/clash/meet'
import { SIGNATURES } from '@render/clash/signatures'
import type { Fate, Fighter } from '@render/clash/types'
import { FACTION_IDS } from '@sim/factions'
import { el } from '@ui/dom'

const ENDINGS: Record<Fate, string> = {
  fling: 'is thrown off its feet', cleave: 'comes apart along a glowing cut', crush: 'is pressed flat', melt: 'softens and slumps', char: 'burns black where it stands', pin: 'goes down with the thing still in it',
  shred: 'is torn to pieces', implode: 'folds into itself and is gone', drag: 'is pulled towards its killer', drain: 'sinks down, emptied', zap: 'jerks, smokes and goes quiet',
}
const FIRST: readonly [Fighter, Fighter] = ['grasp', 'linesman']

const pickedFrom = (hash: string): [GuideUnit, GuideUnit] => {
  const ids = hash.split('/').slice(2)
  const known = (id: string | undefined, otherwise: Fighter): GuideUnit => ALL_UNITS.find((u) => u.id === id) ?? unitOf(otherwise)
  return [known(ids[0], FIRST[0]), known(ids[1], FIRST[1])]
}

const picker = (label: string, chosen: GuideUnit, pick: (id: string) => void): HTMLElement => {
  const select = el('select', 'pick-list')
  for (const faction of FACTION_IDS) {
    const group = el('optgroup')
    group.label = GUIDE_FACTIONS[faction].name
    for (const unit of ROSTER[faction]) group.append(new Option(unit.name, unit.id, false, unit === chosen))
    select.append(group)
  }
  select.onchange = (): void => pick(select.value)
  return el('label', 'pick', el('span', '', label), select)
}

const oneWay = (a: GuideUnit, b: GuideUnit): HTMLElement => {
  const met = meet(a.id, b.id)
  const head = el('div', 'clash-pair', el('span', 'versus-art', still(a, 68)), el('h2', '', `${a.name} attacks ${b.name}`), el('span', 'versus-art', still(b, 68)))
  if (!met) return el('section', `clash-way ${a.faction}`, head, el('p', '', `It cannot. The ${a.name} has nothing that reaches the ${b.name}.`))
  return el(
    'section', `clash-way ${a.faction}`, head,
    el('dl', 'clash-steps',
      el('dt', '', 'The blow'), el('dd', '', `The ${a.name} ${met.strike.does}.`),
      el('dt', '', 'The answer'), el('dd', '', met.answer.says),
      met.signature ? el('dt', 'clash-only', 'Only these two') : null, met.signature ? el('dd', 'clash-only', met.signature) : null,
      el('dt', '', 'The end'), el('dd', '', `The ${b.name} ${ENDINGS[met.strike.end]}. ${met.answer.last}`)),
  )
}

const moments = (): HTMLElement =>
  el('ul', 'clash-moments', ...Object.entries(SIGNATURES).map(([pair, moment]) => {
    const [a, b] = (pair.split('>') as [Fighter, Fighter]).map(unitOf) as [GuideUnit, GuideUnit]
    return el('li', a.faction, link('', `#/clash/${a.id}/${b.id}`, `${a.name} and ${b.name}`), el('p', '', moment.does))
  }))

export const clashPage = (): HTMLElement => {
  const [a, b] = pickedFrom(location.hash)
  const go = (one: string, two: string): void => { location.hash = `#/clash/${one}/${two}` }
  return el(
    'article', 'clash',
    el('h1', '', 'Who meets whom'),
    el('p', 'intro', 'Pick any two units to see what happens when they fight. The attacker decides the blow by what is in front of it, and every victim takes a hit in its own way.'),
    el('div', 'pick-row', picker('First unit', a, (id) => go(id, b.id)), picker('Second unit', b, (id) => go(a.id, id)), HAS_PROVING_GROUND ? link('stage-button', `./proving.html?fight=${a.id},${b.id}`, 'Watch this fight') : null),
    el('div', 'clash-ways', oneWay(a, b), a === b ? null : oneWay(b, a)),
    el('p', 'more-links', link('more', unitHref(a), `About the ${a.name}`), link('more', unitHref(b), `About the ${b.name}`)),
    el('h2', 'clash-heading', 'Pairs with a moment of their own'),
    moments(),
  )
}
