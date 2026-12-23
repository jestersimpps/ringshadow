import { link, still, unitHref } from '@guide/parts'
import { ALL_UNITS, GUIDE_ONLY, isPlayable, ROSTER } from '@guide/roster'
import type { GuideUnit } from '@guide/types'
import { GUIDE_FACTIONS } from '@guide/world'
import { FACTION_IDS } from '@sim/factions'
import { el } from '@ui/dom'

const entry = (unit: GuideUnit): HTMLElement =>
  el('li', '', link('nav-unit', unitHref(unit), el('span', 'nav-thumb', still(unit, 30)), el('span', 'nav-name', unit.name), isPlayable(unit.id) ? null : el('span', 'nav-tag', 'Not yet')))


export class Nav {
  readonly root = el('nav', 'nav')
  private readonly drawer = el('details', 'nav-drawer')
  private readonly links = new Map<string, HTMLAnchorElement>()

  constructor() {
    this.root.setAttribute('aria-label', 'Field guide')
    const search = el('input', 'nav-search')
    search.type = 'search'
    search.placeholder = 'Find a unit'
    search.setAttribute('aria-label', 'Find a unit')
    const items = new Map<GuideUnit, HTMLElement>(ALL_UNITS.map((u) => [u, entry(u)]))
    const groups = FACTION_IDS.map((id) => el('section', `nav-group ${id}`, el('h2', '', GUIDE_FACTIONS[id].name), el('ul', '', ...ROSTER[id].map((u) => items.get(u) as HTMLElement))))
    const nothing = el('p', 'nav-nothing', 'No unit has that name.')
    nothing.hidden = true
    search.oninput = (): void => {
      const wanted = search.value.trim().toLowerCase()
      for (const [unit, item] of items) item.hidden = !`${unit.name} ${unit.job}`.toLowerCase().includes(wanted)
      for (const group of groups) group.hidden = !group.querySelector('li:not([hidden])')
      nothing.hidden = groups.some((g) => !g.hidden)
    }
    const play = GUIDE_ONLY ? null : link('nav-page', './index.html', 'Play the game')
    const pages = el('div', 'nav-pages', link('nav-page', '#/', 'Overview'), link('nav-page', '#/buildings', 'Buildings and upgrades'), link('nav-page', '#/maps', 'Maps'), link('nav-page', '#/clash', 'Who meets whom'), link('nav-page', '#/weapons', 'How weapons work'), link('nav-page', '#/matchups', 'Test fights'), play)
    this.drawer.append(el('summary', '', 'All units'), search, nothing, ...groups)
    this.drawer.open = !matchMedia('(max-width: 960px)').matches
    this.root.append(link('nav-title', '#/', 'Ringshadow'), pages, this.drawer)
    for (const a of this.root.querySelectorAll('a')) this.links.set(a.getAttribute('href') ?? '', a)
  }

  mark(hash: string): void {
    for (const [href, a] of this.links) {
      if (href === hash) a.setAttribute('aria-current', 'page')
      else a.removeAttribute('aria-current')
    }
    if (matchMedia('(max-width: 960px)').matches) this.drawer.open = false
    else this.links.get(hash)?.scrollIntoView({ block: 'nearest' })
  }
}
