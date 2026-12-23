import { bakeUnits, companyNames } from './bake/units'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { packCrate } from '@render/flat/crate'
import { preparePage } from '@render/flat/squeeze'
import type { Level, SheetInfo } from '@render/flat/types'

const [FROM, TO] = ['art/packed', 'public/art/sprites']
const SINGLE_THREAD = { ...process.env, MAGICK_THREAD_LIMIT: '1', OMP_NUM_THREADS: '1' }

const read = (path: string): Level => {
  const [width, height] = execFileSync('magick', ['identify', '-format', '%w %h', path], { env: SINGLE_THREAD }).toString().split(' ').map(Number) as [number, number]
  return { data: new Uint8Array(execFileSync('magick', [path, '-depth', '8', 'rgba:-'], { maxBuffer: 1 << 28, env: SINGLE_THREAD })), width, height }
}

const names = process.argv.slice(2)
mkdirSync(TO, { recursive: true })
for (const name of names.length ? names : readdirSync(FROM).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))) {
  if (companyNames.includes(name)) {
    bakeUnits(name)
    continue
  }
  const { pages } = JSON.parse(readFileSync(`${FROM}/${name}.json`, 'utf8')) as SheetInfo
  let bytes = 0
  for (let p = 0; p < pages; p++) {
    const crate = gzipSync(packCrate(preparePage(read(`${FROM}/${name}_${p}.webp`), read(`${FROM}/${name}_${p}_mask.webp`), true)), { level: 9 })
    writeFileSync(`${TO}/${name}_${p}.page`, crate)
    bytes += crate.length
  }
  const old = readdirSync(TO).filter((f) => f.endsWith('.page') && f.slice(0, f.lastIndexOf('_')) === name && Number(f.slice(f.lastIndexOf('_') + 1, -5)) >= pages)
  for (const f of old) unlinkSync(`${TO}/${f}`)
  copyFileSync(`${FROM}/${name}.json`, `${TO}/${name}.json`)
  console.log(name, pages, 'pages', (bytes / 1e6).toFixed(1), 'MB')
}
