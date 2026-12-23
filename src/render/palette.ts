import type { GroundTheme } from '@render/art'
import type { FactionId, PlayerId } from '@sim/types'

export const PLAYER_COLORS: readonly number[] = [0xffa62b, 0x39c6e0, 0xe0457b]
export const PLAYER_CSS: readonly string[] = ['#ffa62b', '#39c6e0', '#e0457b']

export const playerColor = (id: PlayerId): number => PLAYER_COLORS[id] ?? 0xffffff
export const playerCss = (id: PlayerId): string => PLAYER_CSS[id] ?? '#ffffff'

export interface MapTheme {
  ground: GroundTheme
  frond: number
  sun: number
  haze: number
  low: number
  mid: number
  high: number
  wall: number
}

export const MAP_THEMES: readonly MapTheme[] = [
  { ground: 'dune', frond: 0x7d7a45, sun: 0xffe4bd, haze: 0xd3a878, low: 0x37334f, mid: 0x465373, high: 0x667ca0, wall: 0x211d37 },
  { ground: 'ash', frond: 0x858a5c, sun: 0xfff0d8, haze: 0xb9bcae, low: 0x334339, mid: 0x52654d, high: 0x899164, wall: 0x202c2b },
  { ground: 'rust', frond: 0x7f7244, sun: 0xffdab2, haze: 0xbf8a74, low: 0x453636, mid: 0x6e5143, high: 0xaa7954, wall: 0x2a2024 },
  { ground: 'ash', frond: 0x7d8a72, sun: 0xffe2c0, haze: 0xa9b7b0, low: 0x3f5a58, mid: 0x7b7f78, high: 0xb0a590, wall: 0x1f2a2e },
]

export const FACTION_CSS: Record<FactionId, string> = { lamplighter: '#ffc466', gloam: '#b98cff', keth: '#5fe3c4' }
