export interface ClipSpan {
  start: number
  frames: number
}

export interface SheetInfo {
  ways: number
  scale: number
  shadeScale: number
  runShadeWays?: number
  pages: number
  clips: Record<string, ClipSpan>
  figures: number[]
  shades: number[]
}

export interface Level {
  data: Uint8Array
  width: number
  height: number
}

export interface PageData {
  colour: Level[]
  marks: Level[]
}

export interface PageRequest {
  url: string
  mip?: number
  squeezed: boolean
}

export interface BookInfo {
  pages: number
  sheets: Record<string, SheetInfo>
}

export interface SheetSource {
  info: (name: string) => Promise<SheetInfo | BookInfo>
  page: (name: string, page: number, squeezed: boolean, mip?: number) => Promise<PageData>
}
