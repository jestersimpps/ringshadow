// Fixed art for the river, roads and generating station. Everything here runs
// during the field bake. The match loads the same four tiles and one decal.
import { writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { SIN } from '@render/flat/field'
import { valueNoise as noise } from '@sim/rng'

const sat = (v: number) => Math.min(1, Math.max(0, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * sat(t)
const line = (d: number, width: number) => sat((width - Math.abs(d)) * 30 + 0.5)
const repeat = (v: number, period: number) => v - Math.round(v / period) * period

// A broken service loop connects the high road and both fords. Keep the
// scars of the two rails visible where the vegetation has swallowed the bed.
const roads = [
  [29, 68, 39, 68],
  [39, 68, 50, 60],
  [39, 68, 34, 88],
  [34, 88, 45, 100],
  [45, 100, 60, 100],
  [18, 32, 40, 32],
  [40, 32, 43, 59],
  [40, 32, 47, 20],
  [47, 20, 60, 20],
] as const
const distance = (x: number, z: number) => {
  let best = 30
  for (const [a, b, c, d] of roads) {
    const dx = c - a,
      dz = d - b
    const t = sat(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz))
    best = Math.min(best, (x - a - t * dx) ** 2 + (z - b - t * dz) ** 2)
  }
  return Math.sqrt(best)
}

export function paintSpillway(rgba: Buffer, i: number, x: number, z: number, h: number, light: number, plate: number) {
  const u = x - 60,
    v = z - 60
  const side = Math.abs(u),
    along = Math.abs(v)
  const texture = rgba[i + 1]!
  if (h < 1.1) {
    const swell = noise(x * 0.68, z * 0.33, 25)
    const eddy = noise(x * 1.6 + swell, z * 0.91, 94)
    const chop = noise(x * 4 + eddy * 2, z * 13 + swell * 8, 41)
    const surf = sat(h * 2.7 + (eddy - 0.48) * 0.45)
    const falls = sat(1 - Math.abs(along - 9.4) * 0.31) * sat((9 - side) * 0.8)
    const foam = sat((chop * 0.41 + eddy * 0.3 + falls * 0.43 + surf * 0.36 - 0.69) * 5)
    const caustic = line(eddy + chop * 0.13 - 0.53, 0.012) * swell
    const lit = (0.63 + light * 0.5) * (swell * 31 + eddy * 20 + chop * 19 + caustic * 32 + surf * 48 + falls * 40)
    const wet = sat((1.1 - h) * 2.1)
    rgba[i] = mix(rgba[i]!, 4 + lit * 0.16 + foam * 116, wet)
    rgba[i + 1] = mix(texture, 28 + lit + foam * 78, wet)
    rgba[i + 2] = mix(rgba[i + 2]!, 45 + lit * 0.93 + foam * 66, wet)
    return
  }
  if (side < 23 && along < 8 && h < 4.1) {
    const lip = sat(1 - Math.abs(along - 6.8) * 1.8)
    const sheen = plate * (0.53 + light * 0.51)
    const stripes = lip * sat(Math.sin((x + along) * 5) * 5) * 55
    const blend = sat((23 - side) * 0.6) * sat((8 - along) * 1.2)
    const steel = sheen + stripes - 16 * line(along - 4.9, 0.12)
    rgba[i] = mix(rgba[i]!, steel * 1.05 + 9, blend)
    rgba[i + 1] = mix(texture, steel * 0.88 + 8, blend)
    rgba[i + 2] = mix(rgba[i + 2]!, sheen * 0.82 + 13, blend)
    return
  }
  if (h > 4 || side > 46) return
  const d = Math.min(distance(x, z), distance(120 - x, 120 - z))
  if (d > 3.3) return
  const wear = noise(x * 0.8, z * 0.8, 12)
  const ford = sat((15 - side) * 0.46) * sat(6 - Math.abs(along - 40))
  const path = sat(2.4 + wear * 1.2 - d) * (0.18 + wear * 0.48 + ford * 0.3)
  const grit = (plate * 0.55 + texture * 0.54 + 10) * (0.76 + light * 0.38)
  const rail = line(d - 1.17, 0.089) * sat(wear * 3 - 0.7)
  const rock = grit + rail * (d < 1.17 ? -35 : 42)
  rgba[i] = mix(rgba[i]!, rock * 1.2, path)
  rgba[i + 1] = mix(texture, rock * 0.99, path)
  rgba[i + 2] = mix(rgba[i + 2]!, rock * 0.83, path)
}

// A flush bronze runner beneath a radial iron grille. Its twelve vanes
// spiral into a flooded hub. Chamfers catch a warm light from the west.
export function bakeTurbine() {
  const width = 1150,
    height = Math.round(10 * SIN * 50)
  const image = new PNG({ width, height })
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const x = (i - width / 2) / 50,
        y = (j - height / 2) / (50 * SIN)
      const a = Math.atan2(y, x),
        r = Math.hypot(x, y)
      const rust = noise(x * 1.1, y * 1.2, 1) * noise(x * 5, y * 5, 9)
      const grain = noise(x * 39, y * 39, 19)
      const weather = 0.56 + grain * 0.39 + 0.3 * rust
      const sun = Math.cos(a + 2.2)
      const ring = Math.abs(repeat(r - 0.2, 0.61))
      const spoke = Math.abs(repeat(a, Math.PI / 12)) * r
      const rivet = Math.hypot(r - 3.54, spoke)
      const seam = Math.min(Math.abs(repeat(x, 2)), Math.abs(repeat(y, 1.9)))
      let metal = 62 + 20 * rust + 12 * Math.sin(x * 11 + y) * rust - 36 * line(seam, 0.038) + 16 * line(seam - 0.068, 0.017)
      let brass = 0.12,
        aqua = 0,
        lamp = 0
      if (r < 3.96) {
        const blade = repeat(a + 0.29 * r, Math.PI / 6)
        const raised = r < 0.92 || r > 3.18 || spoke < 0.055 || ring < 0.045
        brass = raised ? 0.81 : 0
        metal = raised ? 89 + sun * 34 : 24 + blade * 36
        aqua = raised ? 0 : (0.55 + 0.36 * Math.cos(blade * 12 + 0.8)) * sat((r - 0.75) * 2)
        if (r < 0.58) aqua = 1.3 - r
        if (rivet < 0.12) metal = 115 + sun * 54 - rivet * 420
        if (r > 3.8 || Math.abs(r - 3.22) < 0.06 || ring < 0.015) metal *= 0.32
      } else {
        const dx = Math.abs(x) - 7
        const cable = Math.abs(repeat(y, 0.44))
        if (Math.abs(y) < 1.17) metal += cable < 0.05 ? -37 : 19
        if (Math.abs(y) > 3.2 && repeat(x + Math.abs(y), 1.25) > 0) {
          brass = 0.9
          metal += 36
        }
        if (Math.abs(dx) < 0.64 && Math.abs(y) < 1.54) metal = line(dx, 0.49) * 33 + 15
        lamp = Math.exp(-dx * dx * 6 - y * y * 0.8) + line(dx, 0.22) * line(y, 1.04) * line(cable, 0.12)
      }
      const l = Math.max(6, metal * weather),
        k = (j * width + i) * 4
      image.data[k] = Math.min(255, l * (1 + brass * 0.5) + lamp * 170)
      image.data[k + 1] = Math.min(255, l * (0.96 - brass * 0.12) + aqua * 92 + lamp * 87)
      image.data[k + 2] = Math.min(255, l * (0.97 - brass * 0.45) + aqua * 115 + lamp * 21)
      image.data[k + 3] = 255
    }
  writeFileSync('public/art/fields/turbine.png', PNG.sync.write(image))
}
