import type { Level, PageData } from '@render/flat/types'

const LEVELS = 3
const BLOCK = 4

const halve = ({ data, width, height }: Level): Level => {
  const [w, h] = [width >> 1, height >> 1]
  const out = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = (y * 2 * width + x * 2) * 4
      const b = a + width * 4
      const o = (y * w + x) * 4
      for (let c = 0; c < 4; c++) out[o + c] = ((data[a + c] as number) + (data[a + 4 + c] as number) + (data[b + c] as number) + (data[b + 4 + c] as number) + 2) >> 2
    }
  }
  return { data: out, width: w, height: h }
}

const pack565 = (r: number, g: number, b: number): number => (Math.round((r * 31) / 255) << 11) | (Math.round((g * 63) / 255) << 5) | Math.round((b * 31) / 255)

const writeColour = (px: Uint8Array, out: Uint8Array, at: number): void => {
  let [r0, g0, b0, r1, g1, b1] = [255, 255, 255, 0, 0, 0]
  let [mr, mg, mb] = [0, 0, 0]
  for (let i = 0; i < 64; i += 4) {
    const [r, g, b] = [px[i] as number, px[i + 1] as number, px[i + 2] as number]
    mr += r
    mg += g
    mb += b
    if (r < r0) r0 = r
    if (g < g0) g0 = g
    if (b < b0) b0 = b
    if (r > r1) r1 = r
    if (g > g1) g1 = g
    if (b > b1) b1 = b
  }
  let [rg, bg] = [0, 0]
  for (let i = 0; i < 64; i += 4) {
    const g = (px[i + 1] as number) * 16 - mg
    rg += ((px[i] as number) * 16 - mr) * g
    bg += ((px[i + 2] as number) * 16 - mb) * g
  }
  if (rg < 0) [r0, r1] = [r1, r0]
  if (bg < 0) [b0, b1] = [b1, b0]
  const [ir, ig, ib] = [(r1 - r0) / 16, (g1 - g0) / 16, (b1 - b0) / 16]
  let hi = pack565(r1 - ir, g1 - ig, b1 - ib)
  let lo = pack565(r0 + ir, g0 + ig, b0 + ib)
  let [hr, hg, hb, lr, lg, lb] = [r1 - ir, g1 - ig, b1 - ib, r0 + ir, g0 + ig, b0 + ib]
  if (hi < lo) {
    ;[hi, lo] = [lo, hi]
    ;[hr, hg, hb, lr, lg, lb] = [lr, lg, lb, hr, hg, hb]
  }
  out[at] = hi & 255
  out[at + 1] = hi >> 8
  out[at + 2] = lo & 255
  out[at + 3] = lo >> 8
  const [dr, dg, db] = [hr - lr, hg - lg, hb - lb]
  const span = dr * dr + dg * dg + db * db
  if (hi === lo || span < 1) {
    out.fill(0, at + 4, at + 8)
    return
  }
  for (let y = 0; y < BLOCK; y++) {
    let bits = 0
    for (let x = 0; x < BLOCK; x++) {
      const i = (y * BLOCK + x) * 4
      const t = (((px[i] as number) - lr) * dr + ((px[i + 1] as number) - lg) * dg + ((px[i + 2] as number) - lb) * db) / span
      bits |= (t > 0.8333 ? 0 : t > 0.5 ? 2 : t > 0.1667 ? 3 : 1) << (x * 2)
    }
    out[at + 4 + y] = bits
  }
}

const writeAlpha = (px: Uint8Array, out: Uint8Array, at: number): void => {
  let [low, high] = [255, 0]
  for (let i = 3; i < 64; i += 4) {
    const a = px[i] as number
    if (a < low) low = a
    if (a > high) high = a
  }
  out[at] = high
  out[at + 1] = low
  out.fill(0, at + 2, at + 8)
  if (high === low) return
  for (let i = 0; i < 16; i++) {
    const step = Math.round((((px[i * 4 + 3] as number) - low) * 7) / (high - low))
    const code = step === 7 ? 0 : step === 0 ? 1 : 8 - step
    const bit = i * 3
    const byte = at + 2 + (bit >> 3)
    const wide = code << (bit & 7)
    out[byte] = (out[byte] as number) | (wide & 255)
    if (wide > 255) out[byte + 1] = (out[byte + 1] as number) | (wide >> 8)
  }
}

export const squeeze = ({ data, width, height }: Level, withAlpha: boolean): Level => {
  const stride = withAlpha ? 16 : 8
  const [across, down] = [width / BLOCK, height / BLOCK]
  const out = new Uint8Array(across * down * stride)
  const px = new Uint8Array(64)
  for (let by = 0; by < down; by++) {
    for (let bx = 0; bx < across; bx++) {
      let used = 0
      for (let y = 0; y < BLOCK; y++) {
        const from = ((by * BLOCK + y) * width + bx * BLOCK) * 4
        for (let k = 0; k < 16; k++) px[y * 16 + k] = data[from + k] as number
        used |= withAlpha ? (px[y * 16 + 3] as number) | (px[y * 16 + 7] as number) | (px[y * 16 + 11] as number) | (px[y * 16 + 15] as number) : 1
      }
      const at = (by * across + bx) * stride
      if (withAlpha && used) writeAlpha(px, out, at)
      writeColour(px, out, withAlpha ? at + 8 : at)
    }
  }
  return { data: out, width, height }
}

const spread = (v: number): readonly [number, number, number] => [((v >> 11) * 255) / 31, (((v >> 5) & 63) * 255) / 63, ((v & 31) * 255) / 31]

const readAlpha = (data: Uint8Array, at: number, i: number): number => {
  const [high, low] = [data[at] as number, data[at + 1] as number]
  const byte = at + 2 + ((i * 3) >> 3)
  const code = ((((data[byte] as number) | ((byte + 1 < at + 8 ? (data[byte + 1] as number) : 0) << 8)) >> ((i * 3) & 7)) & 7)
  return code === 0 ? high : code === 1 ? low : Math.round(((8 - code) * high + (code - 1) * low) / 7)
}

export const unsqueeze = ({ data, width, height }: Level, withAlpha: boolean): Level => {
  const stride = withAlpha ? 16 : 8
  const across = width / BLOCK
  const out = new Uint8Array(width * height * 4)
  for (let b = 0; b < data.length / stride; b++) {
    const block = b * stride
    const at = withAlpha ? block + 8 : block
    const [first, last] = [spread((data[at] as number) | ((data[at + 1] as number) << 8)), spread((data[at + 2] as number) | ((data[at + 3] as number) << 8))]
    for (let i = 0; i < 16; i++) {
      const k = [1, 0, 2 / 3, 1 / 3][((data[at + 4 + (i >> 2)] as number) >> ((i & 3) * 2)) & 3] as number
      const o = ((Math.floor(b / across) * BLOCK + (i >> 2)) * width + (b % across) * BLOCK + (i & 3)) * 4
      for (let c = 0; c < 3; c++) out[o + c] = Math.round((first[c] as number) * k + (last[c] as number) * (1 - k))
      out[o + 3] = withAlpha ? readAlpha(data, block, i) : 255
    }
  }
  return { data: out, width, height }
}

const ladder = (base: Level): Level[] => {
  const levels = [base]
  while (levels.length < LEVELS) levels.push(halve(levels.at(-1) as Level))
  return levels
}

export const preparePage = (colour: Level, mask: Level, squeezed: boolean): PageData => {
  const body = new Uint8Array(colour.data)
  const marks = new Uint8Array(mask.data)
  for (let i = 0; i < body.length; i += 4) {
    body[i + 3] = mask.data[i] as number
    marks[i] = mask.data[i + 1] as number
    marks[i + 1] = mask.data[i + 2] as number
    marks[i + 2] = 0
    marks[i + 3] = 255
  }
  const bodies = ladder({ ...colour, data: body })
  const signs = ladder(halve({ ...mask, data: marks }))
  return squeezed ? { colour: bodies.map((l) => squeeze(l, true)), marks: signs.map((l) => squeeze(l, false)) } : { colour: bodies, marks: signs }
}
