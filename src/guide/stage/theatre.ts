import type { Clip } from '@guide/types'
import { el, setText } from '@ui/dom'

const TELLING_MOMENT = 0.42

export interface Theatre {
  root: HTMLElement
  destroy: () => void
}

export const theatre = (name: string, clips: readonly Clip[]): Theatre => {
  const video = el('video', 'field')
  const caption = el('p', 'caption')
  const pause = el('button', 'stage-button')
  const all = el('button', 'stage-button', 'Play all')
  const frame = el('div', 'stage', video)
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
  let shown = 0

  Object.assign(video, { muted: true, playsInline: true, preload: 'auto' })
  video.setAttribute('role', 'img')
  pause.type = all.type = 'button'

  const label = (): void => setText(pause, playing ? 'Pause' : 'Play')
  const run = (): void => {
    label()
    if (playing) video.play().catch(() => { playing = false; label() })
    else video.pause()
  }
  const show = (index: number, repeat: boolean): void => {
    const clip = clips[index] as Clip
    shown = index
    video.loop = repeat
    video.poster = clip.poster
    video.src = clip.source
    video.setAttribute('aria-label', `${name}: ${clip.name}. ${clip.text}`)
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)))
    all.setAttribute('aria-pressed', String(!repeat))
    setText(caption, clip.text)
    run()
  }
  const buttons = clips.map((clip, i) => {
    const button = el('button', 'action', el('strong', '', clip.name), el('span', '', clip.kind))
    button.type = 'button'
    button.onclick = (): void => show(i, true)
    return button
  })

  video.onended = (): void => show((shown + 1) % clips.length, false)
  video.onloadedmetadata = (): void => { if (!playing) video.currentTime = video.duration * TELLING_MOMENT }
  video.onerror = (): void => frame.replaceChildren(el('p', 'stage-error', 'The clip could not load. Reload the page to try again.'))
  pause.onclick = (): void => { playing = !playing; run() }
  all.onclick = (): void => { playing = true; show(0, false) }
  show(0, false)

  return {
    root: el('section', 'theatre', frame, el('div', 'action-bar', el('div', 'action-list', ...buttons), el('div', 'stage-buttons', pause, all)), caption),
    destroy: () => {
      video.onerror = video.onended = null
      video.pause()
      video.removeAttribute('src')
      video.load()
    },
  }
}
