import type { MatchConfig } from '@app/session'
import type { Settings } from '@app/settings'
import { AUDIO_ENABLED } from '@audio/sound'
import { FACTION_CSS, playerCss } from '@render/palette'
import { DIFFICULTIES, type Difficulty } from '@sim/ai'
import { FACTION_IDS, FACTIONS } from '@sim/factions'
import { MAP_INFO, type MapId } from '@sim/map'
import type { FactionId, PlayerId } from '@sim/types'
import type { World } from '@sim/world'
import { clock, el } from '@ui/dom'
import type { PortraitSet } from '@ui/portraits'

export interface MenuHooks {
  start: (config: MatchConfig) => void
  settings: (s: Settings) => void
  click: () => void
}

interface Option<T extends string> {
  value: T
  label: string
  detail?: string
}

const choice = <T extends string>(legend: string, options: Array<Option<T>>, current: () => T, pick: (v: T) => void): HTMLFieldSetElement => {
  const field = el('fieldset', 'choice', el('legend', '', legend))
  const nodes = options.map((o) => {
    const b = el('button', 'pill', el('strong', '', o.label), ...(o.detail ? [el('span', '', o.detail)] : []))
    b.type = 'button'
    b.onclick = (): void => {
      pick(o.value)
      paint()
    }
    return [o.value, b] as const
  })
  const paint = (): void => {
    for (const [value, b] of nodes) b.setAttribute('aria-pressed', String(value === current()))
  }
  field.append(el('div', 'pills', ...nodes.map(([, b]) => b)))
  paint()
  return field
}

export const settingsPanel = (settings: Settings, change: (s: Settings) => void): HTMLElement => {
  const slider = (label: string, key: 'sfx' | 'music'): HTMLElement => {
    const input = el('input')
    input.type = 'range'
    input.min = '0'
    input.max = '1'
    input.step = '0.05'
    input.value = String(settings[key])
    input.oninput = (): void => {
      settings[key] = Number(input.value)
      change(settings)
    }
    return el('label', 'row', el('span', '', label), input)
  }
  const toggle = (label: string, read: () => boolean, write: (v: boolean) => void): HTMLElement => {
    const input = el('input')
    input.type = 'checkbox'
    input.checked = read()
    input.onchange = (): void => {
      write(input.checked)
      change(settings)
    }
    return el('label', 'row', el('span', '', label), input)
  }
  const speed = el('select')
  for (const v of [0.75, 1, 1.25, 1.5, 2]) {
    const o = el('option', '', `${v}×`)
    o.value = String(v)
    o.selected = v === settings.speed
    speed.append(o)
  }
  speed.onchange = (): void => {
    settings.speed = Number(speed.value)
    change(settings)
  }
  return el(
    'div', 'settings',
    AUDIO_ENABLED ? slider('Effects', 'sfx') : null,
    AUDIO_ENABLED ? slider('Music', 'music') : null,
    el('label', 'row', el('span', '', 'Game speed'), speed),
    toggle('Scroll at screen edges', () => settings.edgePan, (v) => (settings.edgePan = v)),
    toggle('Show field orders', () => settings.guide, (v) => (settings.guide = v)),
    toggle('High quality graphics (next match)', () => settings.quality === 'high', (v) => (settings.quality = v ? 'high' : 'low')),
  )
}

const CONTROLS: Array<[string, string]> = [
  ['Left click / drag', 'Select one / select many'],
  ['Right click', 'Move, attack, dig, repair or set rally'],
  ['A then click', 'Attack-move'],
  ['Shift', 'Queue orders'],
  ['Q W E R / A S D F / Z X C V', 'Command card, by position'],
  ['Arrows, screen edge, middle drag', 'Move camera'],
  ['Wheel', 'Zoom'],
  ['Ctrl or Alt + number', 'Set control group'],
  ['Number, twice to centre', 'Recall control group'],
  ['Tab', 'Next unit type in selection'],
  ['` ', 'Next idle worker'],
  ['Space', 'Jump to last alert'],
  ['Hold Alt', 'Show all health bars'],
]

const guideLink = (): HTMLAnchorElement => {
  const link = el('a', 'guide-link', 'Field guide: all units')
  link.href = './guide.html'
  return link
}

export const controlsPanel = (): HTMLElement => el('dl', 'controls', ...CONTROLS.flatMap(([k, v]) => [el('dt', '', k), el('dd', '', v)]))

export const mainMenu = (portraits: PortraitSet, settings: Settings, hooks: MenuHooks): HTMLElement => {
  let faction: FactionId = 'lamplighter'
  let mode: 'duel' | 'hunt' | 'watch' = 'duel'
  let rival: FactionId | 'random' = 'random'
  const requested = new URLSearchParams(location.search).get('map')
  let map: MapId = Object.values(MAP_INFO).find((m) => m.id === requested && m.players === 2)?.id ?? 'longshadow'
  let difficulty: Difficulty = 'recruit'

  const cards = FACTION_IDS.map((id) => {
    const f = FACTIONS[id]
    const art = el('div', 'faction-art', ...(['line', 'shock', 'siege', 'air', 'capital'] as const).map((role) => {
      const img = el('img')
      img.src = portraits.get(f.units[role]) ?? ''
      img.alt = ''
      return img
    }))
    art.style.backgroundImage = `url(${import.meta.env.BASE_URL}art/key_${id}.webp)`
    const card = el('button', 'faction', art, el('h2', '', f.name), el('p', 'archetype', f.archetype), el('ul', '', ...f.traits.map((t) => el('li', '', t))))
    card.type = 'button'
    card.style.setProperty('--faction', FACTION_CSS[id])
    card.onclick = (): void => {
      faction = id
      hooks.click()
      paint()
    }
    return [id, card] as const
  })

  const setup = el('div', 'setup')
  const paintSetup = (): void => {
    const maps = Object.values(MAP_INFO).filter((m) => (mode === 'hunt' ? m.players === 3 : mode === 'duel' ? m.players === 2 : true))
    if (!maps.some((m) => m.id === map)) map = (maps[0] as (typeof maps)[number]).id
    setup.replaceChildren(
      choice('Match', [
        { value: 'duel', label: 'Duel', detail: 'One against one' },
        { value: 'hunt', label: 'Three-way hunt', detail: 'All three, no allies' },
        { value: 'watch', label: 'Watch', detail: 'Let them fight it out' },
      ], () => mode, (v) => {
        mode = v
        hooks.click()
        paintSetup()
      }),
      ...(mode === 'duel'
        ? [choice<FactionId | 'random'>('Against', [{ value: 'random', label: 'Random' }, ...FACTION_IDS.map((id) => ({ value: id, label: FACTIONS[id].short }))], () => rival, (v) => {
            rival = v
            hooks.click()
          })]
        : []),
      choice('Battlefield', maps.map((m) => ({ value: m.id, label: m.name, detail: m.blurb })), () => map, (v) => {
        map = v
        hooks.click()
      }),
      choice('Enemy command', (Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => ({ value: d, label: DIFFICULTIES[d].name, detail: DIFFICULTIES[d].blurb })), () => difficulty, (v) => {
        difficulty = v
        hooks.click()
      }),
    )
  }
  const paint = (): void => {
    for (const [id, card] of cards) card.setAttribute('aria-pressed', String(id === faction))
  }
  const start = el('button', 'start', 'Begin')
  start.type = 'button'
  start.onclick = (): void => hooks.start(configure(mode, faction, rival, map, difficulty))
  const extras = el(
    'div', 'extras',
    el('details', '', el('summary', '', 'Controls'), controlsPanel()),
    el('details', '', el('summary', '', 'Settings'), settingsPanel(settings, hooks.settings)),
    guideLink(),
  )
  paint()
  paintSetup()
  const title = el('h1', 'title')
  title.append('Ringshadow')
  return el(
    'main', 'menu',
    el('div', 'ring'),
    el('header', 'masthead', title, el('p', '', 'Skyiron falls from the rings of Orison. Three peoples have come to take all of it.')),
    el('section', 'factions', ...cards.map(([, c]) => c)),
    el('section', 'launch', setup, start),
    extras,
  )
}

const configure = (mode: 'duel' | 'hunt' | 'watch', faction: FactionId, rival: FactionId | 'random', map: MapId, difficulty: Difficulty): MatchConfig => {
  const others = FACTION_IDS.filter((f) => f !== faction)
  const seats = MAP_INFO[map].players
  if (seats === 3) {
    const pair = Math.random() < 0.5 ? others : [...others].reverse()
    return { map, difficulty, factions: [faction, ...pair], viewer: mode === 'watch' ? null : 0 }
  }
  const foe = rival === 'random' ? (others[Math.floor(Math.random() * others.length)] as FactionId) : rival
  return { map, difficulty, factions: [faction, foe], viewer: mode === 'watch' ? null : 0 }
}

export const pauseMenu = (settings: Settings, spectating: boolean, hooks: { resume: () => void; surrender: () => void; quit: () => void; settings: (s: Settings) => void }): HTMLElement => {
  const action = (label: string, run: () => void, className = 'plain'): HTMLButtonElement => {
    const b = el('button', className, label)
    b.onclick = run
    return b
  }
  return el(
    'div', 'modal',
    el(
      'div', 'sheet',
      el('h2', '', 'Paused'),
      settingsPanel(settings, hooks.settings),
      el('details', '', el('summary', '', 'Controls'), controlsPanel()),
      el('div', 'actions', action('Resume', hooks.resume, 'start'), ...(spectating ? [] : [action('Surrender', hooks.surrender)]), action('Leave match', hooks.quit)),
    ),
  )
}

const graph = (world: World): SVGSVGElement => {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 600 150')
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', 'Army value over time for each side')
  const longest = Math.max(2, ...world.players.map((p) => p.stats.history.length))
  const peak = Math.max(100, ...world.players.flatMap((p) => p.stats.history))
  for (const p of world.players) {
    const line = document.createElementNS(ns, 'polyline')
    line.setAttribute('points', p.stats.history.map((v, i) => `${(i / (longest - 1)) * 600},${145 - (v / peak) * 138}`).join(' '))
    line.setAttribute('stroke', playerCss(p.id))
    svg.append(line)
  }
  return svg
}

export const endScreen = (world: World, viewer: PlayerId | null, hooks: { again: () => void; stay: () => void; quit: () => void }): HTMLElement => {
  const winner = world.winner === null ? null : world.player(world.winner)
  const won = viewer !== null && world.winner === viewer
  const title = viewer === null ? `${winner ? FACTIONS[winner.faction].name : 'Nobody'} wins` : won ? 'The field is yours' : 'The field is theirs'
  const columns: Array<[string, (p: World['players'][number]) => string]> = [
    ['Skyiron dug', (p) => String(Math.round(p.stats.ironMined))],
    ['Phosphor', (p) => String(Math.round(p.stats.phosphorMined))],
    ['Units raised', (p) => String(p.stats.unitsBuilt)],
    ['Kills', (p) => String(p.stats.unitsKilled)],
    ['Losses', (p) => String(p.stats.unitsLost)],
    ['Structures razed', (p) => String(p.stats.buildingsRazed)],
  ]
  const head = el('tr', '', el('th', '', ''), ...columns.map(([label]) => el('th', '', label)))
  const rows = world.players.map((p) => {
    const row = el('tr', '', el('th', '', FACTIONS[p.faction].name), ...columns.map(([, read]) => el('td', '', read(p))))
    row.style.setProperty('--team', playerCss(p.id))
    return row
  })
  const action = (label: string, run: () => void, className = 'plain'): HTMLButtonElement => {
    const b = el('button', className, label)
    b.onclick = run
    return b
  }
  return el(
    'div', `modal end ${won ? 'won' : ''}`,
    el(
      'div', 'sheet wide',
      el('h2', '', title),
      el('p', 'length', `Fought for ${clock(world.time)} on ${world.map.name}`),
      el('figure', 'graph', graph(world), el('figcaption', '', 'Army value over the match')),
      el('div', 'table-wrap', el('table', '', el('thead', '', head), el('tbody', '', ...rows))),
      el('div', 'actions', action('Play again', hooks.again, 'start'), action('Keep watching', hooks.stay), action('Main menu', hooks.quit)),
    ),
  )
}
