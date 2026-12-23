import { isPlayable } from '@guide/roster'
import { framesOf, stillUrl } from '@guide/stage/sprite'
import type { GuideUnit } from '@guide/types'
import { el } from '@ui/dom'

export const unitHref = (unit: GuideUnit): string => `#/unit/${unit.id}`

export const link = (className: string, href: string, ...children: (Node | string | null)[]): HTMLAnchorElement => {
  const a = el('a', className, ...children)
  a.href = href
  return a
}

export const still = (unit: GuideUnit, height: number): HTMLImageElement => {
  const [w = 1, h = 1] = framesOf(unit.id).still
  const image = el('img')
  image.src = stillUrl(unit.id)
  image.alt = ''
  image.loading = 'lazy'
  image.width = Math.round((height * w) / h)
  image.height = Math.round(height)
  return image
}

export const status = (unit: GuideUnit): HTMLElement =>
  isPlayable(unit.id) ? el('span', 'status live', 'In the game') : el('span', 'status', 'Proving ground only')
