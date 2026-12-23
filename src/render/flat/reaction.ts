import type { Role } from '@render/flat/acting'
import type { Figure } from '@render/flat/painter'
import type { ProjectileKind, Unit, UnitId } from '@sim/types'

type Pose = Omit<Figure, 'sheet'>

// The body spring handles translation. These short secondary motions are
// measured from the hit, so they settle at the same time at every frame rate.
export interface Load {
  time: number
  dx: number
  dz: number
  kind: ProjectileKind | null
  amount: number
}

const weight: Record<ProjectileKind, number> = {
  slug: 0.53, nail: 0.43, quill: 0.74, arrow: 0.88, blade: 0.76, harpoon: 1,
  missile: 1, lob: 0.93, beam: 0.85, bolt: 1, shell: 1, barrel: 1, zap: 0.83,
  spit: 0.63, flame: 0.55, pull: 1,
}

export function receive(previous: Load | undefined, time: number, kind: ProjectileKind | null, dx: number, dz: number): Load {
  const amount = kind ? weight[kind] : 0.91
  if (previous && time - previous.time < 0.12 && amount <= previous.amount) return previous
  const load = previous ?? {} as Load
  load.time = time
  load.kind = kind
  load.dx = dx
  load.dz = dz
  load.amount = amount
  return load
}

export function yieldToHit(f: Pose, u: Unit, role: Role, h: Load, now: number): void {
  if (u.rides || u.status.lifted || u.status.stance === 'under') return
  const pull = h.kind === 'harpoon' || h.kind === 'pull'
  const pin = h.kind === 'arrow' || h.kind === 'quill'
  const duration = pull ? 0.43 : pin ? 0.34 : 0.28
  const t = (now - h.time) / duration
  if (t <= 0 || t >= 1) return
  // Fast arrest, then release under the unit's own weight.
  const beat = h.amount * 6.75 * t * (1 - t) ** 2
  const side = Math.abs(h.dx) > 0.22 ? h.dx : h.dz * 0.7
  const direction = pull ? -1 : 1
  const grounded = u.status.grounded
  const flying = role.lift > 0 && !grounded
  if (u.def.id === 'hunger') return
  if (flying) {
    f.spin -= side * direction * (pin ? 0.23 : 0.145) * beat
    f.y -= (pull ? 0.45 : pin ? 0.25 : 0.15) * beat
  } else if (role.body === 'machine' || role.body === 'glass') {
    // Load the suspension on the struck side. Never bend rigid bodies.
    f.spin -= side * direction * 0.025 * beat
    f.y -= (role.gait === 'roll' ? 0.036 : 0.022) * beat
    if (h.kind === 'zap') {
      f.glow *= 1 - beat
      f.tone *= 1 - 0.36 * beat
    }
  } else {
    const weight = beat * Math.min(1, 0.6 / u.def.radius)
    f.spin -= h.dx * direction * (pull ? 0.06 : 0.035) * weight
    f.y -= (pull ? 0.055 : 0.024) * weight
  }
}

const recoil: Partial<Record<UnitId, number>> = {
  longlight: 0.082, lighthouse: 0.044, dustrunner: 0.025, kestrel: 0.115,
  slagbarge: 0.072, gullet: 0.09, quillback: 0.07, harrow: 0.05,
  mote: 0.14, shrike: 0.095, duskwing: 0.085, skyhook: 0.073,
}

export function releaseShot(f: Pose, u: Unit, age: number): void {
  if (age <= 0 || age >= 0.36 || u.rides) return
  const kick = recoil[u.def.id]
  if (!kick) return
  const t = age / 0.36
  const wave = Math.sin(t * Math.PI * 2) * (1 - t) ** 2
  const side = u.def.air ? (u.attackSeq % 2 ? 1 : -1) : Math.cos(f.heading)
  if (u.def.air && !u.status.grounded) {
    f.spin += kick * side * wave
    f.y += kick * wave
  } else {
    // The barrel and slide already recoil in the attack frames.
    f.spin += 0.32 * kick * side * wave
    f.y -= kick * wave * 0.45
  }
}
