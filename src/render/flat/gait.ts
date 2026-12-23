import { difference } from '@render/flat/turn'

export interface Feet {
  x: number
  z: number
  fromX: number
  fromZ: number
  left: number
  span: number
  still: number
  heading: number
}

export interface Planted {
  lift: number
  dragged: number
  stepped: boolean
}

export interface Travel {
  dx: number
  dz: number
  facing: number
  marching: boolean
}

const STRETCH = 0.11
const MOST_STRETCH = 0.2
const TELEPORTED = 1.4
const SETTLED = 0.025
const REST_SECONDS = 0.3
const TURN_PER_STEP = 0.5
const STEP = { quickest: 0.11, perRadius: 0.07, high: 0.045 }
const ASTRIDE = 0.35
const CREEP = 0.012
const SHOVED = 0.05

export const standing = (x: number, z: number, heading: number): Feet => ({ x, z, fromX: x, fromZ: z, left: 0, span: 1, still: 0, heading })

const ease = (k: number): number => k * k * (3 - 2 * k)

/** Signed distance the legs walk: none when the body is pushed sideways, negative when it backs away. */
export const paces = ({ dx, dz, facing, marching }: Travel): number => {
  const far = Math.hypot(dx, dz)
  if (far < (marching ? CREEP : SHOVED)) return 0
  const along = (dx * Math.cos(facing) + dz * Math.sin(facing)) / far
  return Math.abs(along) < ASTRIDE ? 0 : Math.sign(along) * far
}

export const carry = (f: Feet, x: number, z: number, heading: number): void => {
  f.x = x
  f.z = z
  f.left = f.still = 0
  f.heading = heading
}

export const plant = (f: Feet, x: number, z: number, heading: number, radius: number, dt: number, out: Planted): void => {
  out.lift = out.dragged = 0
  out.stepped = false
  const off = Math.hypot(x - f.x, z - f.z)
  if (off > TELEPORTED) return carry(f, x, z, heading)
  if (f.left > 0) {
    f.left = Math.max(0, f.left - dt)
    const k = ease(1 - f.left / f.span)
    f.x = f.fromX + (x - f.fromX) * k
    f.z = f.fromZ + (z - f.fromZ) * k
    out.lift = Math.sin(k * Math.PI) * STEP.high
    out.stepped = f.left === 0
    return
  }
  f.still += dt
  if (off > MOST_STRETCH) {
    out.dragged = off - MOST_STRETCH
    f.x = x - ((x - f.x) / off) * MOST_STRETCH
    f.z = z - ((z - f.z) / off) * MOST_STRETCH
  }
  const turned = Math.abs(difference(heading, f.heading)) > (radius >= 0.7 ? TURN_PER_STEP / 2 : TURN_PER_STEP)
  if (off <= STRETCH && !turned && !(off > SETTLED && f.still > REST_SECONDS)) return
  f.span = STEP.quickest + STEP.perRadius * radius
  f.fromX = f.x
  f.fromZ = f.z
  f.left = f.span
  f.still = 0
  f.heading = heading
}

/** How far the body has already moved past the picture's pose, so the planted foot can stay where that pose put it. */
export const overrun = (frame: number, frames: number, stride: number): number => ((frame - Math.floor(frame)) * stride) / frames
