import { isPlayable } from '@guide/roster'
import { pictureOf, stillUrl } from '@guide/stills'
import type { GuideUnit } from '@guide/types'
import type { BuildingId, Cost } from '@sim/types'
import { el } from '@ui/dom'

export const unitHref = (unit: GuideUnit): string => `#/unit/${unit.id}`

export const link = (className: string, href: string, ...children: (Node | string | null)[]): HTMLAnchorElement => {
  const a = el('a', className, ...children)
  a.href = href
  return a
}

export const still = (unit: GuideUnit, height: number): HTMLImageElement => {
  const [w = 1, h = 1] = pictureOf(unit.id).still
  const image = el('img')
  image.src = stillUrl(unit.id)
  image.alt = ''
  image.loading = 'lazy'
  image.width = Math.round((height * w) / h)
  image.height = Math.round(height)
  return image
}

export const buildingHref = (id: BuildingId): string => `#/building/${id}`

export const portrait = (id: BuildingId, size: number): HTMLImageElement => {
  const image = el('img')
  image.src = `${import.meta.env?.BASE_URL ?? '/'}art/portraits/${id}.png`
  image.alt = ''
  image.loading = 'lazy'
  image.width = image.height = size
  return image
}

export const costText = ({ iron, phosphor }: Cost): string => `${iron} skyiron${phosphor ? `, ${phosphor} phosphor` : ''}`

export const numbersCard = (rows: readonly (readonly [string, string])[]): HTMLElement =>
  el('aside', 'numbers', el('h2', '', 'Numbers'), el('dl', '', ...rows.flatMap(([k, v]) => [el('dt', '', k), el('dd', '', v)])))

export const status = (unit: GuideUnit): HTMLElement =>
  isPlayable(unit.id) ? el('span', 'status live', 'In the game') : el('span', 'status', 'Not in matches yet')
