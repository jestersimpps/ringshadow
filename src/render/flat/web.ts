import type { PageData, PageRequest, SheetInfo, SheetSource } from '@render/flat/types'
import * as THREE from 'three'
import { fieldTexture, LANDMARKS, type FieldArt } from '@render/flat/field'
import type { MapId } from '@sim/map'

interface Reply {
  page?: PageData
  error?: string
}

class Crew {
  private readonly idle: Worker[]
  private readonly waiting: ((w: Worker) => void)[] = []

  constructor(size: number) {
    this.idle = Array.from({ length: size }, () => new Worker(new URL('./page.worker.ts', import.meta.url), { type: 'module' }))
  }

  async run(request: PageRequest): Promise<PageData> {
    const worker = this.idle.pop() ?? (await new Promise<Worker>((resolve) => this.waiting.push(resolve)))
    const reply = await new Promise<Reply>((resolve) => {
      worker.onmessage = (e: MessageEvent<Reply>): void => resolve(e.data)
      worker.onerror = (e): void => resolve({ error: e.message })
      worker.postMessage(request)
    })
    const next = this.waiting.shift()
    if (next) next(worker)
    else this.idle.push(worker)
    if (!reply.page) throw new Error(reply.error ?? 'A sprite page failed to load')
    return reply.page
  }
}

export const webSheets = (base: string): SheetSource => {
  const crew = new Crew(Math.max(2, Math.min(4, navigator.hardwareConcurrency - 2)))
  const address = (file: string): string => new URL(`${base}${file}`, window.location.href).href
  return {
    info: async (name) => {
      const response = await fetch(address(`${name}.json`))
      if (!response.ok) throw new Error(`Could not load ${name} (${response.status})`)
      return response.json() as Promise<SheetInfo>
    },
    page: (name, page, squeezed, mip = 0) => crew.run({ mip, url: address(`${name}_${page}.page`), squeezed }),
  }
}

export const webField = async (base: string, id: MapId): Promise<FieldArt> => {
  const read = async (file: string): Promise<THREE.Texture> => {
    const response = await fetch(`${base}fields/${file}`)
    if (!response.ok) throw new Error(`Could not load ${file} (${response.status})`)
    const bitmap = await createImageBitmap(await response.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
    return fieldTexture(new THREE.Texture(bitmap))
  }
  const [landmark, ...tiles] = await Promise.all([read(LANDMARKS[id].name + '.png'), ...[0, 1, 2, 3].map((i) => read(`${id}-${i}.webp`))])
  return { tiles, landmark }
}
