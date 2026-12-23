import type { UnitId } from '@sim/types'

export const CRUNCH = 0.57
export type Style = 'drive' | 'bite' | 'cut' | 'slam' | 'hook' | 'burst' | 'brood'
export interface Move {
  style: Style
  frame: number
  hold: number
  recovery: number
}
const move = (style: Style, frame: number, hold: number, recovery: number): Move => ({ style, frame, hold, recovery })
// Contact cells in art/sprites/*_moves.py. Run the approach against the
// weapon clock and the recovery against the actual impact, even on a kill.
export const MOVES: Partial<Record<UnitId, Move>> = {
  sapper: move('drive', 3, 0.083, 0.32),
  linesman: move('drive', 3, 0.065, 0.24),
  gnaw: move('bite', 3, 0.084, 0.3),
  skitter: move('bite', 3, 0.035, 0.28),
  breaker: move('slam', 5, 0.085, 0.36),
  hunger: move('slam', 5, 0.118, 0.41),
  bearer: move('drive', 3, 0.09, 0.32),
  glaive: move('cut', 3, 0.035, 0.28),
  wirehound: move('bite', 4, 0.11, 0.27),
  bulwark: move('drive', 3, 0.09, 0.38),
  blister: move('burst', 5, 0, 0),
  grasp: move('hook', 6, 0.05, 0.23),
  tangle: move('hook', 4, 0.096, 0.28),
  matron: move('brood', 5, 0, 0.62),
  pall: move('hook', 4, 0.085, 0.32),
  larva: move('bite', 0, 0.035, 0.18),
  echo: move('cut', 3, 0.023, 0.24),
  warden: move('drive', 3, 0.115, 0.31),
}
