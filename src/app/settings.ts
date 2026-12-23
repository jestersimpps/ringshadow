import type { Quality } from '@render/stage'

export interface Settings {
  sfx: number
  music: number
  quality: Quality
  edgePan: boolean
  guide: boolean
  speed: number
}

const KEY = 'ringshadow-settings'
const DEFAULTS: Settings = { sfx: 0.7, music: 0.45, quality: 'high', edgePan: true, guide: true, speed: 1 }

export const loadSettings = (): Settings => {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }
  } catch {
    return { ...DEFAULTS }
  }
}

export const saveSettings = (s: Settings): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    return
  }
}
