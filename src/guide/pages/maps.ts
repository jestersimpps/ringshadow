import { FIELDS } from '@guide/fields'
import { BORDER, extent, SIN } from '@render/flat/field'
import { loadMap, MAP_INFO, type MapId } from '@sim/map'
import type { Vec2 } from '@sim/types'
import { el } from '@ui/dom'

const BASE = import.meta.env?.BASE_URL ?? '/'

const picture = (source: string, alt: string, className: string): HTMLImageElement => {
  const image = el('img', className)
  image.src = `${BASE}guide/map/${source}.webp`
  image.alt = alt
  image.loading = 'lazy'
  return image
}

const pin = (kind: string, label = ''): HTMLElement => el('span', `pin ${kind}`, label)

const pinned = (dot: HTMLElement, { x, y }: Vec2, size: number): HTMLElement => {
  const { width, height } = extent({ size })
  dot.style.left = `${((x + BORDER) / width) * 100}%`
  dot.style.top = `${((y * SIN + BORDER) / height) * 100}%`
  return dot
}

const plan = (id: MapId): HTMLElement => {
  const { name, size } = MAP_INFO[id]
  const map = loadMap(id)
  return el(
    'figure', 'plan',
    el('div', 'plan-ground',
      picture(`${id}-plan`, `${name} from above`, ''),
      ...map.bases.filter((b) => b.start < 0).map((b) => pinned(pin('spare'), b, size)),
      ...map.vents.map((v) => pinned(pin('bloom'), v, size)),
      ...map.bases.filter((b) => b.start >= 0).map((b) => pinned(pin('home', String(b.start + 1)), b, size))),
  )
}

const field = (id: MapId): HTMLElement => {
  const { name, players, size, blurb } = MAP_INFO[id]
  const { story, advice } = FIELDS[id]
  return el(
    'section', 'map',
    picture(id, `${name}, seen from the game camera`, 'map-view'),
    el('div', 'map-text',
      el('div', '', el('h2', '', name), el('p', 'map-lead', blurb), el('p', '', story), el('p', '', advice), el('p', 'map-size', `${players} players, ${size} by ${size} tiles`)),
      plan(id)),
  )
}

export const mapsPage = (): HTMLElement =>
  el(
    'article', 'maps',
    el('h1', '', 'Maps'),
    el('p', 'intro', 'Five places on Landfall where somebody would fight. The ground is the same for everyone: no weather, no night, no surprises except the other player.'),
    el('ul', 'plan-key', el('li', '', pin('home', '1'), 'Starting base'), el('li', '', pin('spare'), 'Free iron field'), el('li', '', pin('bloom'), 'Phosphor bloom')),
    ...(Object.keys(MAP_INFO) as MapId[]).map(field),
  )
