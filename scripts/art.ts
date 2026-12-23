import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { loadArt, type ArtSource } from '@render/art'
import type { ModelInfo } from '@render/models/types'

const BASE = 'public/art'
const SINGLE_THREAD = { ...process.env, MAGICK_THREAD_LIMIT: '1', OMP_NUM_THREADS: '1' }

const sizeOf = (path: string): [number, number] => execFileSync('magick', ['identify', '-format', '%w %h', path], { env: SINGLE_THREAD }).toString().split(' ').map(Number) as [number, number]

export const diskArt = (base = 'art/offline'): ArtSource => ({
  manifest: async () => JSON.parse(readFileSync(`${base}/models.json`, 'utf8')) as ModelInfo[],
  blob: async () => {
    const b = readFileSync(`${base}/models.bin`)
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
  },
  strip: async (name) => {
    const path = `${BASE}/${name}.webp`
    const [width, height] = sizeOf(path)
    const raw = execFileSync('magick', [path, '-depth', '8', 'rgba:-'], { maxBuffer: 1 << 28, env: SINGLE_THREAD })
    return { data: new Uint8Array(raw), size: width, layers: height / width }
  },
})

export const useDiskArt = (base?: string): Promise<void> => loadArt(diskArt(base))
