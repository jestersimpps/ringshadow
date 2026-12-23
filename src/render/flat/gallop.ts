import type { UnitId } from '@sim/types'
import type { Figure } from './painter'
import { TAU } from './canvas'

interface Gait {
  // Support groups per cycle, leading contact, suspension height, pitch, reach.
  groups: number
  lead: number
  lift: number
  pitch: number
  reach: number
}

// The Wirehound gathers its hind feet together. The Skitter drives them
// in sequence. Animals which keep a supporting leg down only shift weight.
const GAITS: Partial<Record<UnitId, Gait>> = {
  wirehound: { groups: 1, lead: 0, lift: 0.125, pitch: 0.069, reach: 0.047 },
  skitter: { groups: 1, lead: 0, lift: 0.082, pitch: 0.047, reach: 0.039 },
  quillback: { groups: 2, lead: 0, lift: 0.049, pitch: 0.031, reach: 0.028 },
  breaker: { groups: 2, lead: 0, lift: 0.031, pitch: 0.024, reach: 0.021 },
  gullet: { groups: 2, lead: 0, lift: 0.021, pitch: 0.017, reach: 0.015 },
  matron: { groups: 2, lead: 0.04, lift: 0.025, pitch: 0.018, reach: 0.017 },
  gnaw: { groups: 1, lead: 0.32, lift: 0.027, pitch: 0.023, reach: 0.018 },
  harrow: { groups: 2, lead: 0, lift: 0.026, pitch: 0.016, reach: 0.016 },
  threshold: { groups: 2, lead: 0.08, lift: 0.022, pitch: 0.015, reach: 0.013 },
  huntmaster: { groups: 3, lead: 0, lift: 0.024, pitch: 0.014, reach: 0.011 },
}

type Runner = Pick<Figure, 'heading' | 'x' | 'y' | 'z' | 'frame' | 'spin' | 'shade' | 'order'>
type Motion = { speedX: number; speedZ: number; backing: boolean; turn: { lean: number } }

export function gallop(id: UnitId, f: Runner, motion: Motion, frames: number, stride: number, speed: number): void {
  const gait = GAITS[id]
  if (!gait || !frames || speed <= 0 || motion.backing) return
  const x = Math.cos(f.heading),
    z = Math.sin(f.heading)
  const forward = (motion.speedX * x + motion.speedZ * z) / speed
  const t = Math.min(1, (forward - 0.58) / 0.4)
  if (t <= 0) return
  const load = t * t * (3 - 2 * t) * (1 - Math.min(1, Math.abs(motion.turn.lean) * 1.5))
  const cycle = f.frame / frames
  const leg = (cycle - gait.lead) * gait.groups
  // Advance the actual leg poses through push-off. Move the root by the
  // same distance so the planted foot doesn't slide. The phase stays
  // monotone and footprints use the resulting frame.
  const shift = load * gait.reach * Math.sin(TAU * leg)
  const sample = cycle + shift
  f.frame = (sample - Math.floor(sample)) * frames
  f.x += x * shift * stride
  f.z += z * shift * stride
  f.order += z * shift * stride
  // Rear drive, brief suspension, then a short compression on contact.
  const beat = leg + shift * gait.groups
  const k = beat - Math.floor(beat)
  const air = Math.max(0, (k - 0.64) / 0.36)
  const arc = 4 * air * (1 - air)
  const compression = k < 0.3 ? Math.sin((k * Math.PI) / 0.3) : 0
  f.y += load * gait.lift * (arc * arc - 0.21 * compression * compression)
  f.spin += x * load * gait.pitch * (Math.sin(TAU * (k - 0.36)) - 0.32 * compression)
  f.shade *= 1 - 1.6 * load * gait.lift * arc
}
