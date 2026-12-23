import type { GuideId } from '@guide/types'
import manifest from '@guide/frames.json'

export interface Frames {
  cell: number[]
  anchor: number[]
  tall: number
  muzzle: number[]
  size: number
  still: number[]
}

export interface Pose {
  x: number
  y: number
  height: number
  lift: number
  mirrored: boolean
  alpha: number
  swell: number
  tilt: number
  flash: number
}

export interface Point {
  x: number
  y: number
}

const COLUMNS = 4
const SHADE_SHRINK = 5
const sheets = manifest as Record<string, Frames>

export const framesOf = (id: GuideId | 'ore'): Frames => sheets[id] as Frames
export const stillUrl = (id: GuideId): string => `${import.meta.env.BASE_URL}guide/still/${id}.webp`

const loading = new Map<string, Promise<Sprite>>()

export const loadPicture = async (path: string): Promise<HTMLImageElement> => {
  const image = new Image()
  image.src = `${import.meta.env.BASE_URL}guide/${path}`
  await image.decode()
  return image
}

export const loadSprite = (id: GuideId | 'ore'): Promise<Sprite> => {
  const known = loading.get(id)
  if (known) return known
  const request = loadPicture(`act/${id}.webp`).then((sheet) => new Sprite(framesOf(id), sheet))
  loading.set(id, request)
  request.catch(() => loading.delete(id))
  return request
}

export class Sprite {
  private readonly shades = new Map<number, HTMLCanvasElement>()

  constructor(readonly frames: Frames, private readonly sheet: CanvasImageSource) {}

  scale(pose: Pose): number {
    return pose.height / this.frames.tall
  }

  muzzle(pose: Pose): Point {
    const s = this.scale(pose)
    const [mx = 0, my = 0] = this.frames.muzzle
    return { x: pose.x + mx * s * (pose.mirrored ? -1 : 1), y: pose.y - pose.lift + my * s }
  }

  draw(ctx: CanvasRenderingContext2D, frame: number, pose: Pose): void {
    if (pose.alpha <= 0) return
    const s = this.scale(pose) * pose.swell
    ctx.save()
    ctx.globalAlpha = pose.alpha
    ctx.translate(pose.x, pose.y - pose.lift)
    ctx.rotate(pose.tilt)
    ctx.scale(pose.mirrored ? -s : s, s)
    this.blit(ctx, frame)
    if (pose.flash > 0) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = pose.alpha * pose.flash
      this.blit(ctx, frame)
    }
    ctx.restore()
  }

  shadow(ctx: CanvasRenderingContext2D, frame: number, pose: Pose): void {
    const s = this.scale(pose) * pose.swell
    const [cw = 0, ch = 0] = this.frames.cell
    const [ax = 0, ay = 0] = this.frames.anchor
    ctx.save()
    ctx.globalAlpha = pose.alpha * (pose.lift > 0 ? 0.26 : 0.4)
    ctx.transform(pose.mirrored ? -s : s, 0, -0.55 * s, 0.34 * s, pose.x + pose.lift * 0.7, pose.y + pose.lift * 0.12)
    ctx.drawImage(this.shade(frame), -ax, -ay, cw, ch)
    ctx.restore()
  }

  private blit(ctx: CanvasRenderingContext2D, frame: number): void {
    const [cw = 0, ch = 0] = this.frames.cell
    const [ax = 0, ay = 0] = this.frames.anchor
    ctx.drawImage(this.sheet, (frame % COLUMNS) * cw, Math.floor(frame / COLUMNS) * ch, cw, ch, -ax, -ay, cw, ch)
  }

  private shade(frame: number): HTMLCanvasElement {
    const known = this.shades.get(frame)
    if (known) return known
    const [cw = 0, ch = 0] = this.frames.cell
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(cw / SHADE_SHRINK)
    canvas.height = Math.ceil(ch / SHADE_SHRINK)
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
    ctx.drawImage(this.sheet, (frame % COLUMNS) * cw, Math.floor(frame / COLUMNS) * ch, cw, ch, 0, 0, canvas.width, canvas.height)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = '#1c0f18'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    this.shades.set(frame, canvas)
    return canvas
  }
}
