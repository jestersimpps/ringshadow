import { openCrate } from '@render/flat/crate'
import type { PageRequest } from '@render/flat/types'

interface Port {
  onmessage: ((e: MessageEvent<PageRequest>) => void) | null
  postMessage: (message: unknown, transfer?: Transferable[]) => void
}

const port = globalThis as unknown as Port

const read = async (url: string): Promise<Uint8Array> => {
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error(`Could not load ${url} (${response.status})`)
  return new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
}

port.onmessage = async ({ data }): Promise<void> => {
  try {
    const page = openCrate(await read(data.url), data.squeezed, data.mip)
    port.postMessage({ page }, [...page.colour, ...page.marks].map((l) => l.data.buffer as ArrayBuffer))
  } catch (error) {
    port.postMessage({ error: error instanceof Error ? error.message : String(error) })
  }
}
