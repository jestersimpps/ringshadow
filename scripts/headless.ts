import { writeFileSync } from 'node:fs'
import createGL from 'gl'
import { PNG } from 'pngjs'
import * as THREE from 'three'

export interface Headless {
  renderer: THREE.WebGLRenderer
  save: (path: string) => void
}

export const createHeadless = (width: number, height: number): Headless => {
  const gl = createGL(width, height, { antialias: true, preserveDrawingBuffer: true }, { contextType: 'webgl2' }) as unknown as WebGL2RenderingContext
  const noop = (): void => undefined
  const canvas = { width, height, style: {}, addEventListener: noop, removeEventListener: noop, getContext: () => gl } as unknown as HTMLCanvasElement
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true })
  renderer.setSize(width, height, false)
  renderer.debug.onShaderError = (g, program, vertex, fragment): void => {
    console.error('SHADER', g.getProgramInfoLog(program), g.getShaderInfoLog(vertex), g.getShaderInfoLog(fragment))
    process.exitCode = 1
  }
  const save = (path: string): void => {
    const px = new Uint8Array(width * height * 4)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, px)
    const png = new PNG({ width, height })
    for (let y = 0; y < height; y++) png.data.set(px.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4)
    for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255
    writeFileSync(path, PNG.sync.write(png))
  }
  return { renderer, save }
}
