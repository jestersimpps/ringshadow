import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { isFlesh, ROLES } from '@render/flat/acting'
import { LANDMARKS } from '@render/flat/field'
import { FLAT } from '@render/flat/places'
import { behindScenery, fitsObstacle, scatter } from '@render/flat/scenery'
import type { BookInfo, SheetInfo } from '@render/flat/types'
import { BUILDINGS } from '@sim/factions'
import { loadMap, MAP_INFO } from '@sim/map'
import { spritePortraits } from '@ui/portraits'

const dir = 'public/art/sprites'
const book = (id: string): BookInfo => JSON.parse(readFileSync(`${dir}/${id}.json`, 'utf8'))
const company = book('company')
const scenery = book('scenery')
const places = book('places')
const sites = book('sites')

describe('match sprite coverage', () => {
  it('fits all broken poses on the one scenery page', () => {
    expect(scenery.pages).toBe(1)
    for (const [id, role] of Object.entries(ROLES)) {
      const sheet = scenery.sheets['remains_' + id]
      if (!isFlesh(role)) {
        expect(sheet).toBeUndefined()
        continue
      }
      expect(sheet?.ways, id).toBe(4)
      expect(sheet.figures).toHaveLength(28)
      for (let i = 0; i < sheet.figures.length; i += 7) {
        const [page, x, y, w, h] = sheet.figures.slice(i)
        expect(page).toBe(0)
        expect(x + w).toBeLessThanOrEqual(2048)
        expect(y + h).toBeLessThanOrEqual(2048)
      }
    }
  })
  it('occludes troops behind a crown but leaves the foreground and nearby lanes clear', () => {
    expect(behindScenery(0, -1, 0, 0.4, 3)).toBe(true)
    expect(behindScenery(0, 1, 0, 0.4, 3)).toBe(false)
    expect(behindScenery(3, -1, 0, 0.4, 3)).toBe(false)
    expect(behindScenery(0, -6, 0, 0.4, 3)).toBe(false)
  })

  it('ships every page, building and portrait used by a match', () => {
    for (const [name, data] of Object.entries({ company, scenery, places, sites })) {
      for (let i = 0; i < data.pages; i++) expect(existsSync(`${dir}/${name}_${i}.page`)).toBe(true)
      for (const sheet of Object.values(data.sheets)) {
        for (const rows of [sheet.figures, sheet.shades]) {
          expect(rows.every((n, i) => Number.isFinite(n) && (i % 7 !== 0 || (n >= 0 && n < data.pages)))).toBe(true)
        }
      }
    }
    const portraits = spritePortraits('public/')
    for (const def of Object.values(BUILDINGS)) {
      expect(scenery.sheets[def.id]).toBeUndefined()
      expect(sites.sheets[def.id]?.ways).toBe(1)
      expect(sites.sheets[def.id + '_top']?.ways).toBe(def.weapon ? 8 : undefined)
      expect(portraits.has(def.id)).toBe(true)
    }
    for (const path of portraits.values()) expect(existsSync(path), path).toBe(true)
    for (const id of ['beam', 'warning', 'puddle', 'drop', 'fragment']) expect(scenery.sheets[id], id).toBeDefined()
    for (const id of ['iron', 'vent']) expect(places.sheets[id], id).toBeDefined()
  })

  it('keeps every moving view within the match texture budget', () => {
    expect(company.pages).toBeLessThanOrEqual(37)
    for (const [id, sheet] of Object.entries(company.sheets)) {
      const run = sheet.clips.run
      for (let frame = run.start; frame < run.start + run.frames; frame++) {
        const views = new Set<string>()
        for (let way = 0; way < sheet.ways; way++) {
          const i = (frame * sheet.ways + way) * 7
          views.add(sheet.figures.slice(i, i + 3).join('/'))
        }
        expect(views.size, id).toBe(24)
      }
    }
  })

  it('retains the animation clips from every full-size sheet', () => {
    for (const id of [...Object.keys(ROLES), 'lighthouse_top']) {
      const original: SheetInfo = JSON.parse(readFileSync(`${dir}/${id}.json`, 'utf8'))
      const sheet = company.sheets[id]!
      expect(sheet.clips, id).toEqual(original.clips)
      if (id === 'sapper') expect(sheet.clips.work.frames).toBe(16)
      expect(sheet.ways).toBe(original.ways)
      expect(sheet.runShadeWays).toBe(12)
      for (const key of ['figures', 'shades'] as const) {
        expect(sheet[key].length / sheet.ways, id).toBe(original[key].length / original.ways)
      }
    }
  })

  for (const { id } of Object.values(MAP_INFO)) {
    it(`keeps ${id} scenery off paths and out of resource footprints`, () => {
      expect(existsSync(`public/art/fields/${LANDMARKS[id].name}.png`)).toBe(true)
      for (let i = 0; i < 4; i++) expect(existsSync(`public/art/fields/${id}-${i}.webp`)).toBe(true)
      const map = loadMap(id)
      const props = scatter(map)
      expect(props).toEqual(scatter(map))
      expect(props.some((p) => p.scale > 2)).toBe(true)
      expect(props.every((p) => scenery.sheets[p.id] || places.sheets[p.id])).toBe(true)
      expect(props.every((p) => (p.radius ? fitsObstacle(map, p.x, p.z, p.radius) : FLAT.has(p.id)))).toBe(true)
      expect(props.every((p) => map.nodes.every((n) => Math.hypot(n.x - p.x, n.y - p.z) >= 1.6))).toBe(true)
    })
  }
})
