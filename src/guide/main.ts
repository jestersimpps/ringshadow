import '@fontsource/barlow-condensed/500.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow/400.css'
import '@fontsource/barlow/500.css'
import '@fontsource/barlow/600.css'
import '@fontsource/big-shoulders-display/800'
import '@fontsource/big-shoulders-display/900'
import '@guide/guide.css'
import { Nav } from '@guide/nav'
import { homePage } from '@guide/pages/home'
import { clashPage } from '@guide/pages/clash'
import { matchupsPage } from '@guide/pages/matchups'
import { unitPage } from '@guide/pages/unit'
import { weaponsPage } from '@guide/pages/weapons'
import { findUnit } from '@guide/roster'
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
  '#/weapons': { title: 'Weapon physics', build: weaponsPage },
}

const host = document.querySelector<HTMLElement>('#guide') as HTMLElement
const nav = new Nav()
const main = el('main')
let leave = (): void => {}

const open = (): void => {
  const hash = location.hash || '#/'
  const unit = findUnit(hash.replace('#/unit/', ''))
  const route = `#/${hash.split('/')[1] ?? ''}`
  const page = PAGES[route] ?? HOME
  leave()
  leave = (): void => {}
  document.body.dataset.faction = unit?.faction ?? ''
  if (unit) {
    const shown = unitPage(unit)
    leave = shown.destroy
    main.replaceChildren(shown.root)
  } else main.replaceChildren(page.build())
  document.title = `${unit?.name ?? page.title} · Ringshadow`
  nav.mark(unit ? `#/unit/${unit.id}` : PAGES[route] ? route : '#/')
  window.scrollTo(0, 0)
}

host.append(nav.root, main)
window.addEventListener('hashchange', open)
open()
