import { link, still, unitHref } from '@guide/parts'
import { ROSTER } from '@guide/roster'
import type { GuideUnit } from '@guide/types'
import { FOOTING_REVIEWS, MAGIC_REVIEWS, WEAPON_REVIEWS, type NamedReview, type WeaponReview } from '@guide/weapons'
import { GUIDE_FACTIONS } from '@guide/world'
import { FACTION_IDS } from '@sim/factions'
import type { FactionId } from '@sim/types'
import { el } from '@ui/dom'

const RULES: readonly [string, string][] = [
  ['Where it starts', 'Every shot leaves the real muzzle, mouth, back or blade of the unit that fires it.'],
  ['How it flies', 'Heavy things fall, rockets speed up, cables sag, and light goes straight.'],
  ['What it does', 'The body decides. Flesh gives, plates spark, glass rings, and big things hardly move.'],
  ['What it leaves', 'Quills, nails, harpoons and glowing cuts stay in the wound until they fade.'],
  ['How it ends', 'The weapon decides the death. Only things that explode end in a fireball.'],
]

const row = (title: Node | string, { wrong, now }: WeaponReview): HTMLElement => {
  const name = el('th', '', title)
  name.scope = 'row'
  return el('tr', '', name, el('td', 'weapon-was', wrong), el('td', '', now))
}

const unitRow = (unit: GuideUnit): HTMLElement => row(link('weapon-name', unitHref(unit), el('span', 'versus-art', still(unit, 60)), unit.name), WEAPON_REVIEWS[unit.id])

const heading = (text: string): HTMLElement => {
  const th = el('th', '', text)
  th.scope = 'col'
  return th
}

const table = (tone: string, title: string, first: string, rows: readonly HTMLElement[]): HTMLElement =>
  el('section', `fights ${tone}`, el('h2', 'weapon-side', title), el('div', 'table-scroll', el('table', 'weapon-table', el('thead', '', el('tr', '', heading(first), heading('What was wrong'), heading('What it does now'))), el('tbody', '', ...rows))))

const faction = (id: FactionId): HTMLElement => table(id, GUIDE_FACTIONS[id].name, 'Unit', ROSTER[id].map(unitRow))

const named = (tone: string, title: string, first: string, reviews: readonly NamedReview[]): HTMLElement => table(tone, title, first, reviews.map((r) => row(r.name, r)))

export const weaponsPage = (): HTMLElement =>
  el(
    'article', 'weapons',
    el('h1', '', 'Weapon physics'),
    el('p', 'intro', 'A review of how all 39 units attack: what looked wrong, and what was changed. Weapons used to be built per type of projectile, so very different units shared one dart, one blob and one beam. Now each unit has its own.'),
    el('dl', 'weapon-rules', ...RULES.map(([name, text]) => el('div', '', el('dt', '', name), el('dd', '', text)))),
    ...FACTION_IDS.map(faction),
    named('footing', 'Feet and wheels', 'Moment', FOOTING_REVIEWS),
    named('keth', 'Keth powers', 'Power', MAGIC_REVIEWS),
  )
