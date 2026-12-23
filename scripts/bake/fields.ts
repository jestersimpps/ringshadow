// Paint the fixed battlefields offline. A column sweep preserves the
// front face of each ridge. Alpha records elevation for fog and occlusion.
import { bakeTurbine, paintSpillway } from './spillway'
import { PNG } from 'pngjs'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { Ground } from '@render/terrain'
import { BLEED, BORDER, COS, extent, FIELD_EDGE, HEIGHT_RANGE, SIN } from '@render/flat/field'
import { MAP_THEMES } from '@render/palette'
import { MAP_INFO, loadMap, type MapId } from '@sim/map'
import { valueNoise } from '@sim/rng'

const edge = FIELD_EDGE - BLEED * 2
const N = edge * 2
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const linear = Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2)
const rgb = (x: number) => Math.min(255, Math.round(255 * Math.pow(x / (1 + x), 1 / 2.2)))
const read = (file: string) => execFileSync('magick', [file, '-depth', '8', 'rgb:-'], { maxBuffer: 1 << 25 })
const uv = (x: number, y: number, layer: number) => (((Math.floor(y * 1024) & 1023) + layer * 1024) * 1024 + (Math.floor(x * 1024) & 1023)) * 3

// Mirror inside the padded quadrants to prevent visible tile edges. A second
// rotated scale breaks up repeated leaf clusters and luminous root patterns.
interface Atlas4 {
  readonly data: Uint8Array
  readonly width: number
}
interface Material {
  readonly from: Atlas4
  readonly tile: 0 | 1 | 2 | 3
  readonly span: number
}
interface Look {
  readonly main: Material
  readonly alt: Material
  readonly patch: Material
  readonly cliff: Material
  readonly tint: readonly [number, number, number]
  readonly built: boolean
  readonly sparks: number
}

const atlas4 = (path: string): Atlas4 => PNG.sync.read(readFileSync(path))
const surfaces = atlas4('art/biomes/surfaces.png')
const wild = atlas4('art/biomes/places/wild.png')
const port = atlas4('art/biomes/places/port.png')
const cliffs = atlas4('art/biomes/places/cliffs.png')
const LOOKS: Record<MapId, Look> = {
  glasscanyon: { main: { from: surfaces, tile: 0, span: 16 }, alt: { from: surfaces, tile: 0, span: 11 }, patch: { from: wild, tile: 0, span: 13 }, cliff: { from: cliffs, tile: 0, span: 9 }, tint: [1, 1.12, 1], built: false, sparks: 0 },
  longshadow: { main: { from: surfaces, tile: 1, span: 16 }, alt: { from: surfaces, tile: 1, span: 11 }, patch: { from: wild, tile: 1, span: 13 }, cliff: { from: cliffs, tile: 1, span: 9 }, tint: [0.95, 1.07, 1.18], built: false, sparks: 0.52 },
  trivium: { main: { from: surfaces, tile: 2, span: 10 }, alt: { from: surfaces, tile: 3, span: 7 }, patch: { from: wild, tile: 2, span: 12 }, cliff: { from: cliffs, tile: 2, span: 8 }, tint: [1.08, 0.94, 0.94], built: true, sparks: 0 },
  spillway: { main: { from: surfaces, tile: 0, span: 16 }, alt: { from: wild, tile: 0, span: 10 }, patch: { from: surfaces, tile: 2, span: 12 }, cliff: { from: cliffs, tile: 0, span: 9 }, tint: [0.94, 1.13, 1.05], built: false, sparks: 0 },
  lowwater: { main: { from: port, tile: 0, span: 6.5 }, alt: { from: port, tile: 3, span: 7 }, patch: { from: port, tile: 1, span: 6 }, cliff: { from: cliffs, tile: 3, span: 6 }, tint: [0.8, 0.82, 0.86], built: true, sparks: 0 },
}
const SILT: Material = { from: port, tile: 2, span: 9 }

// Low Water's ground follows its plan: squares are tiled, the quay is plated, rails run down Main Street.
const RAILS = [
  [42, 83.1, 100, 83.1],
  [42, 84.9, 100, 84.9],
] as const
const railAt = (size: number, x: number, z: number): number => {
  let near = 9
  for (const [x0, z0, x1] of RAILS)
    for (const [px, pz] of [[x, z], [size - x, size - z]] as const) if (px > x0 && px < x1) for (const gauge of [-0.36, 0.36]) near = Math.min(near, Math.abs(pz - z0 - gauge))
  return near
}

const reflect = (t: number, middle: number) => 6 + Math.floor(Math.abs(t - 2 * Math.floor(t / 2) - 1) * (middle - 13))
const texel = ({ from, tile, span }: Material, u: number, v: number): number => {
  const middle = from.width / 2
  return ((reflect(v / span, middle) + (tile >> 1) * middle) * from.width + reflect(u / span, middle) + (tile % 2) * middle) * 4
}
const grate: Material = { from: surfaces, tile: 3, span: 9 }
function paint(id: MapId) {
  if (id === 'spillway') bakeTurbine()
  const look = LOOKS[id]
  const city = look.built
  const port = id === 'lowwater'
  const map = loadMap(id),
    ground = new Ground(map)
  const { width, height } = extent(map)
  const name = MAP_THEMES[map.hue]!.ground
  const tex = read('public/art/' + name + '.webp'),
    bump = read('public/art/' + name + '_relief.webp')
  const scale = 6,
    margin = 24,
    stride = (map.size + 2 * margin) * scale
  const heights = new Float32Array(stride * stride)
  const shade = new Float32Array(stride * stride)
  for (let i = 0; i < heights.length; i++)
    heights[i] = ground.visualHeight((i % stride) / scale - margin, Math.floor(i / stride) / scale - margin)
  for (let i = 0; i < heights.length; i++) {
    let ridge = -1
    for (let d = 2; d <= 65; d += 2)
      ridge = Math.max(ridge, (((heights[i - d + Math.round(d * 0.647) * stride] ?? 0) - heights[i]!) * scale) / d)
    shade[i] = 1 - smooth((ridge - 0.65) / 0.42)
  }
  function field(a: Float32Array, x: number, z: number) {
    const u = (x + margin) * scale,
      v = (z + margin) * scale,
      i = Math.floor(u) + Math.floor(v) * stride
    const f = u % 1,
      g = v % 1
    return (a[i]! * (1 - f) + a[i + 1]! * f) * (1 - g) + (a[i + stride]! * (1 - f) + a[i + stride + 1]! * f) * g
  }
  const pixels = Buffer.alloc(N * N * 4)
  for (let ix = 0; ix < N; ix++) {
    const x = ((ix + 0.5) * width) / N - BORDER
    let prev = -1
    // Interpolate visible samples between scanlines, overwriting hidden slopes.
    for (let iz = -20 * scale; iz <= (map.size + 20) * scale; iz++) {
      const end = iz / scale
      const top = field(heights, x, end)
      const row = Math.min(N - 1, Math.floor(((end * SIN - top * COS + BORDER) * N) / height))
      const start = Math.max(0, prev + 1)
      for (let j = start; j <= row; j++) {
        const z = end - (row - j) / ((row - prev) * scale)
        const h = field(heights, x, z),
          dx = (field(heights, x + 0.1, z) - field(heights, x - 0.1, z)) * 5
        const dz = (field(heights, x, z + 0.1) - field(heights, x, z - 0.1)) * 5
        const stone = Math.max(smooth((Math.hypot(dx, dz) - 0.52) / 0.65), smooth((h - 3.74) / 0.7))
        const rough = smooth((valueNoise(x * 0.15, z * 0.15, 9) - 0.48) * 4)
        const a = uv(x * 0.115, z * 0.115, 0),
          b = uv((x * 0.8 + z * 0.6) * 0.15, (z * 0.8 - x * 0.6) * 0.15, 1)
        const rock = uv((x + 0.4 * z) * 0.17, (z * 0.75 - h) * 0.17, 2)
        const r = stone > 0.5 ? rock : rough > 0.5 ? b : a
        const nx = dx - (bump[r]! / 127.5 - 1) * 0.52,
          nz = dz - (bump[r + 1]! / 127.5 - 1) * 0.52
        const light = clamp((0.69 * nx + 0.59 - 0.45 * nz) / Math.hypot(nx, nz, 1)) * field(shade, x, z)
        const dust = valueNoise(x * 0.065, z * 0.065, 44)
        const v = h * COS - z * SIN
        const drift = Math.sin(x * 0.34 + v * 0.17) + 0.45 * Math.sin(x * 0.73 - v * 0.35)
        const band = smooth((Math.sin(x * 0.19 - v * 0.39 + drift * 0.68) + 0.55 * Math.sin(x * 0.08 + v * 0.29 + drift * 0.42) + 0.85) / 2.35)
        const pos = (j * N + ix) * 4
        const channel = (k: number, ambient: number, key: number) => {
          const flat = linear[tex[a + k]!]! * (1 - rough) + linear[tex[b + k]!]! * rough
          return (
            ((1 - stone) * flat + stone * linear[tex[rock + k]!]!) * (0.72 + dust * 0.48) * (0.91 + 0.1 * clamp(h / 2)) * (ambient + key * light)
          )
        }
        const red = channel(0, 0.093, 0.84),
          green = channel(1, 0.126, 0.66),
          blue = channel(2, 0.208, 0.44)
        const l = 0.25 * red + 0.65 * green + 0.1 * blue
        const sun = band * smooth((l - 0.025) / 0.165)
        const grade = (c: number, cold: number, warm: number, base: number) =>
          rgb((l * 0.82 + c * 0.18) * cold * (1 - sun) + (l * 0.45 + c * 0.55) * warm * sun + base)
        const patch = valueNoise(x * 0.11, z * 0.11, 21)
        const canopy = smooth((dust + patch * 0.65 - 0.5) * 1.6)
        // A house block stands on its own kerbed foundation, stained dark where walls meet it.
        const yard = map.blocks.reduce((near, b) => Math.min(near, Math.max(Math.abs(x - b.x) - b.wide / 2, Math.abs(z - b.y) - b.deep / 2)), 9)
        const kerb = yard < 0.62 ? (yard > 0.42 ? 1.38 : yard > 0.3 ? 0.42 : 0.62) : 1 - 0.4 * smooth((1.9 - yard) / 1.3)
        // Quarter turns between broad zones hide the repeat of a single painting.
        const zone = Math.floor(valueNoise(x * 0.045, z * 0.045, 71) * 6) & 3
        const [tu, tv] = city ? [x + zone * 17, z + zone * 9] : zone === 0 ? [x, z] : zone === 1 ? [z + 31, -x] : zone === 2 ? [-x + 13, -z + 7] : [-z, x + 23]
        const bed = port && h < 0.5 ? SILT : look.main
        const main = texel(bed, tu + patch, tv + dust)
        const alt = city ? texel(look.alt, x, z) : texel(look.alt, x * 0.8 + z * 0.6, z * 0.8 - x * 0.6)
        const spot = texel(look.patch, x + dust * 2, z - patch * 2)
        const face = texel(look.cliff, x + 0.35 * z, -h * 1.25 + z * 0.3)
        const square = port ? map.bases.reduce((near, b) => Math.min(near, h > 0.5 ? Math.hypot(x - b.x, z - b.y) : 99), 99) : 99
        const inlay = port ? smooth((8.6 - square) / 0.4) : smooth((valueNoise(x * 0.085, z * 0.085, 33) + (rough - 0.5) * 0.08 - 0.56) * (city ? 14 : 7))
        const quay = port && h > 0.5 && stone < 0.5 ? smooth((0.6 - Math.min(field(heights, x, z + 3.4), field(heights, x, z - 3.4), field(heights, x + 3.4, z), field(heights, x - 3.4, z))) * 4) : 0
        const rail = port ? railAt(map.size, x, z) : 9
        const track = rail < 0.045 ? 1.55 : rail < 0.11 ? 0.38 : 1
        const mix = port ? quay : city ? smooth((patch - 0.55) * 6) : 0.42 * rough
        const power = Math.max(port ? 0.9 : city ? 0.55 + canopy * 0.27 : 0.42 + canopy * 0.5, stone * 0.94)
        const luminance = (0.58 + 0.59 * light) * (0.88 + band * 0.2) * kerb * track
        const paintChannel = (k: number, c: number) => {
          const paved = bed.from.data[main + k]! * (1 - mix) + look.alt.from.data[alt + k]! * mix
          const floor = paved * (1 - inlay) + look.patch.from.data[spot + k]! * inlay
          const material = floor * (1 - stone) + look.cliff.from.data[face + k]! * stone
          const tint = look.tint[k]!
          const lightPoint = k > 0 ? Math.max(0, material - 103) * look.sparks * (1 - stone * 0.5) : 0
          return Math.min(255, Math.round(c * (1 - power) + (material * luminance * tint + lightPoint) * power))
        }
        pixels[pos] = paintChannel(0, grade(red, 0.25, 0.92, 0.003))
        pixels[pos + 1] = paintChannel(1, grade(green, 0.34, 0.62, 0.004))
        pixels[pos + 2] = paintChannel(2, grade(blue, 0.54, 0.42, 0.008))
        if (id === 'spillway') paintSpillway(pixels, pos, x, z, h, light, surfaces.data[texel(grate, x, z)]!)
        pixels[pos + 3] = Math.max(1, Math.round(clamp(h / HEIGHT_RANGE) * 255))
      }
      prev = row
    }
  }
  for (let tile = 0; tile < 4; tile++) {
    const buf = Buffer.alloc(FIELD_EDGE * FIELD_EDGE * 4)
    for (let y = 0; y < FIELD_EDGE; y++) {
      const row = Math.min(N - 1, Math.max(0, (tile >> 1) * edge + y - BLEED)) * N
      for (let x = 0; x < FIELD_EDGE; x++) {
        const i = row + Math.min(N - 1, Math.max(0, (tile % 2) * edge + x - BLEED))
        buf.writeUInt32LE(pixels.readUInt32LE(i * 4), (y * FIELD_EDGE + x) * 4)
      }
    }
    execFileSync(
      'magick',
      [
        '-size',
        FIELD_EDGE + 'x' + FIELD_EDGE,
        '-depth',
        '8',
        'rgba:-',
        '-quality',
        '94',
        '-define',
        'webp:exact=true',
        'public/art/fields/' + id + '-' + tile + '.webp',
      ],
      { input: buf },
    )
  }
  console.log(id)
}
mkdirSync('public/art/fields', { recursive: true })
const chosen = process.argv.slice(2) as MapId[]
for (const id of chosen.length ? chosen : (Object.keys(MAP_INFO) as MapId[])) paint(id)
