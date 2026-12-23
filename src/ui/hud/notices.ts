import { el, icon } from '@ui/dom'

interface Alert {
  root: HTMLButtonElement
  timer: number
  x: number
  y: number
}

const TOAST_MS = 3200
const ALERT_MS = 7000
const BANNER_MS = 4200

export class Notices {
  readonly toasts = el('div', 'toasts')
  readonly alerts = el('div', 'alerts')
  readonly banner = el('div', 'banner')
  private readonly live = new Map<string, Alert>()
  private bannerTimer = 0

  constructor(private readonly go: (x: number, y: number) => void) {
    this.toasts.setAttribute('role', 'status')
    this.alerts.setAttribute('role', 'alert')
  }

  toast(text: string, tone: 'warn' | 'info' = 'info'): void {
    if ([...this.toasts.children].some((c) => c.textContent === text)) return
    const node = el('p', `toast ${tone}`, text)
    this.toasts.append(node)
    window.setTimeout(() => node.remove(), TOAST_MS)
    while (this.toasts.children.length > 3) this.toasts.firstElementChild?.remove()
  }

  alert(text: string, x: number, y: number): void {
    const alert = this.live.get(text) ?? this.create(text)
    alert.x = x
    alert.y = y
    window.clearTimeout(alert.timer)
    alert.timer = window.setTimeout(() => {
      alert.root.remove()
      this.live.delete(text)
    }, ALERT_MS)
  }

  announce(title: string, detail: string): void {
    this.banner.className = 'banner show'
    this.banner.replaceChildren(el('strong', '', title), el('span', '', detail))
    window.clearTimeout(this.bannerTimer)
    this.bannerTimer = window.setTimeout(() => this.banner.classList.remove('show'), BANNER_MS)
  }

  private create(text: string): Alert {
    const root = el('button', 'alert', icon('alert'), el('span', '', text), el('kbd', '', 'Space'))
    const alert: Alert = { root, timer: 0, x: 0, y: 0 }
    root.title = 'Go there'
    root.onclick = (): void => this.go(alert.x, alert.y)
    this.live.set(text, alert)
    this.alerts.append(root)
    return alert
  }
}
