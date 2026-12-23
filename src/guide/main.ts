import '@fontsource/barlow-condensed/500.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow/400.css'
import '@fontsource/barlow/500.css'
import '@fontsource/barlow/600.css'
import '@fontsource/big-shoulders-display/800'
import '@fontsource/big-shoulders-display/900'
import '@guide/guide.css'
import { Nav } from '@guide/nav'
import { findBuilding } from '@guide/buildings'
import { buildingPage } from '@guide/pages/building'
import { buildingsPage } from '@guide/pages/buildings'
import { clashPage } from '@guide/pages/clash'
import { homePage } from '@guide/pages/home'
import { mapsPage } from '@guide/pages/maps'
import { matchupsPage } from '@guide/pages/matchups'
import { unitPage } from '@guide/pages/unit'
import { weaponsPage } from '@guide/pages/weapons'
import { findUnit } from '@guide/roster'
import { BUILDINGS } from '@sim/factions'
import { el } from '@ui/dom'

interface Page {
  title: string
  build: () => HTMLElement
}

const HOME: Page = { title: 'Field guide', build: homePage }
const PAGES: Record<string, Page> = {
  '#/': HOME,
  '#/matchups': { title: 'Test fights', build: matchupsPage },
  '#/clash': { title: 'Who meets whom', build: clashPage },
  '#/weapons': { title: 'How weapons work', build: weaponsPage },
  '#/buildings': { title: 'Buildings and upgrades', build: buildingsPage },
  '#/maps': { title: 'Maps', build: mapsPage },
}

const host = document.querySelector<HTMLElement>('#guide') as HTMLElement
const nav = new Nav()
const main = el('main')
let leave = (): void => {}

const open = (): void => {
  const hash = location.hash || '#/'
  const unit = findUnit(hash.replace('#/unit/', ''))
  const building = findBuilding(hash.replace('#/building/', ''))
  const shown = unit ? unitPage(unit) : building ? buildingPage(building) : null
  const route = `#/${hash.split('/')[1] ?? ''}`
  const page = PAGES[route] ?? HOME
  leave()
  leave = (): void => {}
  document.body.dataset.faction = unit?.faction ?? (building ? BUILDINGS[building.id].faction : '')
  if (shown) {
    leave = shown.destroy
    main.replaceChildren(shown.root)
  } else main.replaceChildren(page.build())
  document.title = `${unit?.name ?? (building ? BUILDINGS[building.id].name : page.title)} · Ringshadow`
  nav.mark(unit ? `#/unit/${unit.id}` : building ? '#/buildings' : PAGES[route] ? route : '#/')
  window.scrollTo(0, 0)
}

host.append(nav.root, main)
window.addEventListener('hashchange', open)
open()
