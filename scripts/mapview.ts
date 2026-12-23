import { writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { loadMap, MAP_INFO, type MapId } from '@sim/map'

const out = process.argv[2] ?? '.'
const ids = Object.keys(MAP_INFO) as MapId[]
const scale = 4
const width = ids.reduce((sum, id) => sum + MAP_INFO[id].size * scale + 8, 0)
const height = Math.max(...ids.map((id) => MAP_INFO[id].size)) * scale
const png = new PNG({ width, height })
let offset = 0

const put = (px: number, py: number, rgb: [number, number, number]): void => {
  const i = (py * width + px) * 4
  png.data.set([...rgb, 255], i)
}

for (const id of ids) {
  const map = loadMap(id)
  for (let y = 0; y < map.size * scale; y++) {
    for (let x = 0; x < map.size * scale; x++) {
      const i = Math.floor(y / scale) * map.size + Math.floor(x / scale)
      const h = map.heights[i] as number
      const v = 50 + h * 60
      put(offset + x, y, map.blocked[i] ? [30, 20, 30] : map.buildable[i] ? [v, v * 0.9, v * 0.7] : [v, v * 0.7, v * 0.5])
    }
  }
  const dot = (cx: number, cy: number, r: number, rgb: [number, number, number]): void => {
    for (let y = Math.floor((cy - r) * scale); y < (cy + r) * scale; y++) {
      for (let x = Math.floor((cx - r) * scale); x < (cx + r) * scale; x++) {
        if (x >= 0 && y >= 0 && x < map.size * scale && y < map.size * scale) put(offset + x, y, rgb)
      }
    }
  }
  map.nodes.forEach((n) => dot(n.x, n.y, 0.5, [80, 160, 255]))
  map.vents.forEach((n) => dot(n.x, n.y, 1.5, [60, 255, 140]))
  map.bases.forEach((n) => dot(n.x, n.y, 1.2, n.start >= 0 ? [255, 60, 60] : [255, 200, 40]))
  offset += map.size * scale + 8
}
writeFileSync(`${out}/maps.png`, PNG.sync.write(png))
