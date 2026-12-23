export const HEALTH_GOOD = '#7dea9a'
export const HEALTH_WORN = '#ffc04d'
export const HEALTH_LOW = '#ff5a4a'

export const healthColor = (share: number): string => (share > 0.6 ? HEALTH_GOOD : share > 0.3 ? HEALTH_WORN : HEALTH_LOW)

export const healthShare = (e: { hp: number; maxHp: number }): number => Math.max(0, Math.min(1, e.hp / e.maxHp))
