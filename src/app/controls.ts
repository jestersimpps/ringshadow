import type { AbilityId, BuildingId } from '@sim/types'

export type PointerMode =
  | { kind: 'normal' }
  | { kind: 'target'; action: 'move' | 'attackMove' | 'patrol' | 'rally' }
  | { kind: 'cast'; ability: AbilityId }
  | { kind: 'place'; building: BuildingId }

export const GRID_KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'] as const

export type GridKey = (typeof GRID_KEYS)[number]

const labels = new Map<GridKey, string>(GRID_KEYS.map((k) => [k, k.slice(3)]))

interface KeyboardWithLayout {
  getLayoutMap: () => Promise<Map<string, string>>
}

export const loadKeyLabels = async (): Promise<void> => {
  const keyboard = (navigator as Navigator & { keyboard?: KeyboardWithLayout }).keyboard
  if (!keyboard?.getLayoutMap) return
  const map = await keyboard.getLayoutMap().catch(() => null)
  if (!map) return
  for (const k of GRID_KEYS) {
    const label = map.get(k)
    if (label) labels.set(k, label.toUpperCase())
  }
}

export const keyLabel = (slot: number): string => labels.get(GRID_KEYS[slot] as GridKey) ?? ''
