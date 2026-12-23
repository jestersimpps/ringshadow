type Child = Node | string | null

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Child[]): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag)
  if (className) node.className = className
  for (const c of children) if (c !== null) node.append(c)
  return node
}

export const setText = (node: HTMLElement, text: string): void => {
  if (node.textContent !== text) node.textContent = text
}

export const clock = (seconds: number): string => {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const ICONS = {
  move: 'M12 3v18M12 3l-5 5M12 3l5 5',
  attack: 'M4 20 17 7M14 4h6v6M4 14l6 6',
  stop: 'M6 6h12v12H6z',
  hold: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  patrol: 'M4 8h13l-4-4M20 16H7l4 4',
  build: 'M4 20l9-9M11 5l8 8M14 2l8 8-3 3-8-8z',
  cancel: 'M5 5l14 14M19 5 5 19',
  rally: 'M6 21V4M6 4l12 4-12 5',
  fullBeam: 'M4 9h5v6H4zM9 10l12-6M9 14l12 6M11 12h10M6 9V6M6 18v-3',
  flare: 'M12 2v6M12 16v6M2 12h6M16 12h6M5 5l4 4M15 15l4 4M19 5l-4 4M9 15l-4 4',
  shroud: 'M4 15a5 5 0 0 1 3-9 6 6 0 0 1 11 2 4 4 0 0 1 1 8H7M8 20h9',
  snare: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3v18M6 6l12 12M18 6 6 18',
  skippingSlug: 'M2 17c2-7 5-7 7 0 1.5-5 4-5 5.5 0 1-3 2.5-3 3.5 0M18 17l4 0M20 14l2 3-2 3',
  blackout: 'M12 3v8M7 6a8 8 0 1 0 10 0M3 3l18 18',
  openWide: 'M9 5h6v14H9zM2 7l5-2v14l-5-2zM22 7l-5-2v14l5-2z',
  undertow: 'M2 9c4-4 7 4 10 0s6 4 10 0M5 14l3 6 2-4 2 4 2-4 2 4 3-6',
  nest: 'M3 13c2 8 16 8 18 0M8 12a2.5 3.5 0 0 1 5 0M12 11a2.5 3.5 0 0 1 5 0M5 16l14 3M19 16 5 19',
  carryOff: 'M3 7c5-5 13-5 18 0l-5 2-4-2-4 2zM9 10v4M15 10v4M12 13a2 2 0 1 0 0 4 2 2 0 0 0 0-4M9 21c0-4 6-4 6 0',
  namePrey: 'M12 3v5M12 16v5M3 12h5M16 12h5M12 9l3 3-3 3-3-3z',
  divide: 'M12 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M8 20c0-9 8-9 8 0M4 8v10M20 8v10',
  dome: 'M3 19a9 9 0 0 1 18 0zM12 10v9M7 12l2 7M17 12l-2 7',
  openDoor: 'M6 21V8a6 6 0 0 1 12 0v13M3 21h18M9 14h7M13 11l3 3-3 3',
  charge: 'M3 12h12M11 6l7 6-7 6M20 5v14',
  arms: 'M4 20 18 6M15 4h5v5M5 13l6 6',
  plate: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  special: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z',
  idle: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 3',
  army: 'M4 10l8-6 8 6M4 15l8-6 8 6M4 20l8-6 8 6',
  iron: 'M3 15l3-8 6-4 7 4 2 8-7 6H8zM6 7l6 5 7-5M12 12l2 9M12 12l-9 3',
  phosphor: 'M4 12a8 8 0 0 1 16 0zM10 12v8M14 12v8M7 20h10M9 8h.1M14 7h.1',
  roster: 'M12 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9M4 21c0-5 3.5-7 8-7s8 2 8 7',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  menu: 'M4 7h16M4 12h16M4 17h16',
  alert: 'M12 3l10 18H2zM12 10v5M12 18v.2',
} as const

export type IconName = keyof typeof ICONS

export const icon = (name: IconName): SVGSVGElement => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', ICONS[name])
  svg.append(path)
  return svg
}
