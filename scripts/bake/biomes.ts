import { LAMP } from '@sim/lamp'
import type { Book } from './book'

// Both cone sprites face east. Their origin is the centre of the left edge.
export function addBeams(book: Book) {
  const size = 256
  for (const name of ['beam', 'warning']) {
    const lit = name === 'beam'
    const half = lit ? LAMP.half : LAMP.half + LAMP.swing
    const figures = book.put(size, size * 2, 0, -1, (x, y, c, m, i) => {
      const r = Math.hypot(x, y - size) / size
      const side = Math.abs(Math.atan2(y - size, x)) / half
      if (r >= 1 || side >= 1) return
      const light = (0.66 - 0.3 * r) * (1 - 0.45 * side) * Math.min(1, (1 - side) * 4, (1 - r) * 5)
      const warning = side > 0.983 || r > 0.987 ? 0.94 : 0.11
      c[i] = 255
      c[i + 1] = lit ? 184 : 140
      c[i + 2] = lit ? 86 : 41
      m[i] = 255 * (lit ? light : warning)
    })
    book.sheets[name] = { figures, shades: [], ways: 1, scale: size, shadeScale: size, pages: 0, clips: { idle: { start: 0, frames: 1 } } }
  }
}
