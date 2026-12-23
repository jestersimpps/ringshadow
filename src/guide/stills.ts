import manifest from '@guide/frames.json'
import type { GuideId } from '@guide/types'

interface Picture {
  size: number
  still: [number, number]
}

const PICTURES = manifest as unknown as Record<GuideId, Picture>
const BASE = import.meta.env?.BASE_URL ?? '/'

export const pictureOf = (id: GuideId): Picture => PICTURES[id]

export const stillUrl = (id: GuideId): string => `${BASE}guide/still/${id}.webp`
