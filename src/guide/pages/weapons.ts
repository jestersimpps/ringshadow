import { link, still, unitHref } from '@guide/parts'
import { ROSTER } from '@guide/roster'
import type { GuideUnit } from '@guide/types'
import { FOOTING, POWERS, WEAPONS, type Rule } from '@guide/weapons'
import { GUIDE_FACTIONS } from '@guide/world'
import { FACTION_IDS } from '@sim/factions'
import type { FactionId } from '@sim/types'
import { el } from '@ui/dom'

const RULES: readonly Rule[] = [
  { name: 'Where it starts', text: 'Every shot leaves the real muzzle, mouth, back or blade of the unit that fires it.' },
  { name: 'How it flies', text: 'Heavy things fall, rockets speed up, cables sag, and light goes straight.' },
  { name: 'What it does', text: 'The body decides. Flesh gives, plates spark, glass rings, and big things hardly move.' },
  { name: 'What it leaves', text: 'Quills, nails, harpoons and glowing cuts stay in the wound until they fade.' },
  { name: 'How it ends', text: 'The weapon decides the death. Only things that explode end in a fireball.' },
]

const unitRow = (unit: GuideUnit): HTMLElement =>
  el('li', '', link('weapon-name', unitHref(unit), el('span', 'versus-art', still(unit, 60)), unit.name), el('p', '', WEAPONS[unit.id]))

const arsenal = (id: FactionId): HTMLElement => el('section', `fights ${id}`, el('h2', 'weapon-side', GUIDE_FACTIONS[id].name), el('ul', 'weapon-list', ...ROSTER[id].map(unitRow)))

const rules = (list: readonly Rule[]): HTMLElement => el('dl', 'weapon-rules', ...list.map(({ name, text }) => el('div', '', el('dt', '', name), el('dd', '', text))))

const chapter = (tone: string, title: string, list: readonly Rule[]): HTMLElement => el('section', `fights ${tone}`, el('h2', 'weapon-side', title), rules(list))

export const weaponsPage = (): HTMLElement =>
  el(
    'article', 'weapons',
    el('h1', '', 'How weapons work'),
    el('p', 'intro', 'No two units share a weapon. Each one fires from its own muzzle, mouth or blade, flies by its own weight and leaves its own kind of wound.'),
    rules(RULES),
    ...FACTION_IDS.map(arsenal),
    chapter('footing', 'Feet and wheels', FOOTING),
    chapter('keth', 'Powers and warnings', POWERS),
  )
