import { link, still, status, unitHref } from '@guide/parts'
import { duelScore, GUIDE_ONLY, neighbours, unitOf } from '@guide/roster'
import { Player } from '@guide/stage/player'
import type { ActionId, GuideUnit, Matchup } from '@guide/types'
import { GUIDE_FACTIONS } from '@guide/world'
import { ABILITIES, UNITS } from '@sim/factions'
import type { UnitDef } from '@sim/types'
import { el, setText } from '@ui/dom'
import { rangeText } from '@ui/hud/facts'

const KINDS: Record<ActionId, string> = { move: 'Move', attack: 'Main action', special: 'Special', fall: 'Destroyed' }
const ACTIONS: ActionId[] = ['move', 'attack', 'special', 'fall']

export interface UnitPage {
  root: HTMLElement
  destroy: () => void
}

const stage = (unit: GuideUnit): { root: HTMLElement; player: Player } => {
  const caption = el('p', 'caption')
  caption.setAttribute('aria-live', 'off')
  const buttons = new Map(ACTIONS.map((id) => {
    const button = el('button', 'action', el('strong', '', unit.actions[id].name), el('span', '', KINDS[id]))
    button.type = 'button'
    return [id, button] as const
  }))
  const pause = el('button', 'stage-button')
  const all = el('button', 'stage-button', 'Play all four')
  pause.type = all.type = 'button'
  const player = new Player(unit, {
    onAction: (action) => {
      for (const [id, button] of buttons) button.setAttribute('aria-pressed', String(id === action))
      all.setAttribute('aria-pressed', String(!player.repeat))
      setText(caption, unit.actions[action].text)
    },
    onPlaying: (playing) => setText(pause, playing ? 'Pause' : 'Play'),
  })
  setText(pause, player.playing ? 'Pause' : 'Play')
  for (const [id, button] of buttons) button.onclick = (): void => player.choose(id)
  pause.onclick = (): void => player.setPlaying(!player.playing)
  all.onclick = (): void => player.playAll()
  const frame = el('div', 'stage', player.canvas)
  player.load().catch(() => frame.replaceChildren(el('p', 'stage-error', 'The animation could not load. Reload the page to try again.')))
  return { player, root: el('section', 'theatre', frame, el('div', 'action-bar', el('div', 'action-list', ...buttons.values()), el('div', 'stage-buttons', pause, all)), caption) }
}

const result = (unit: GuideUnit, foe: GuideUnit): HTMLElement | null => {
  const score = duelScore(unit.id, foe.id)
  if (score === null) return null
  return el('span', 'result', score > 0 ? `Won the test fight with ${score}% health left` : `Lost the test fight, enemy kept ${-score}%`)
}

const matchup = (unit: GuideUnit, match: Matchup): HTMLElement => {
  const foe = unitOf(match.id)
  return el('li', '', link(`versus ${foe.faction}`, unitHref(foe), el('span', 'versus-art', still(foe, 64)), el('span', 'versus-text', el('strong', '', foe.name), el('span', '', match.why), result(unit, foe))))
}

const matchups = (unit: GuideUnit, title: string, list: Matchup[], empty: string): HTMLElement =>
  el('section', 'versus-list', el('h2', '', title), list.length ? el('ul', '', ...list.map((m) => matchup(unit, m))) : el('p', 'nothing', empty))

const numbers = (def: UnitDef): [string, string][] => {
  const { weapon } = def
  const rows: [string, string][] = [['Cost', `${def.cost.iron} skyiron${def.cost.phosphor ? `, ${def.cost.phosphor} phosphor` : ''}${def.batch > 1 ? ` for ${def.batch}` : ''}`], ['Health', String(def.hp)], ['Armour', `${def.armor}, ${def.armorClass}`], ['Speed', String(def.speed)], ['Sight', String(def.sight)]]
  if (weapon) {
    rows.push(['Damage', `${weapon.damage} every ${weapon.cooldown} s`], ['Range', rangeText(weapon.range)])
    rows.push(['Hits', weapon.hitsAir && weapon.hitsGround ? 'Ground and air' : weapon.hitsAir ? 'Air only' : 'Ground only'])
  }
  if (def.heal) rows.push(['Heals', `${def.heal} health a second`])
  if (def.detect) rows.push(['Finds hidden units', `Within ${def.detect}`])
  if (def.ability) rows.push(['Ability', ABILITIES[def.ability].name])
  return rows
}

const facts = (unit: GuideUnit): HTMLElement =>
  el('aside', 'numbers', el('h2', '', 'Numbers'), el('dl', '', ...numbers(UNITS[unit.id]).flatMap(([k, v]) => [el('dt', '', k), el('dd', '', v)])))

export const unitPage = (unit: GuideUnit): UnitPage => {
  const { root, player } = stage(unit)
  const [previous, next] = neighbours(unit)
  const rival = unit.beats[0] ?? unit.losesTo[0]
  return {
    destroy: () => player.destroy(),
    root: el(
      'article', `unit ${unit.faction}`,
      el('header', 'unit-head',
        el('h1', '', unit.name),
        el('p', 'unit-job', `${unit.job}, ${GUIDE_FACTIONS[unit.faction].name}`, status(unit)),
        el('p', 'unit-summary', unit.summary)),
      root,
      el('div', 'reading',
        el('div', 'prose', el('h2', '', 'Why it exists'), el('p', '', unit.purpose), el('h2', '', 'Backstory'), el('p', '', unit.story)),
        facts(unit)),
      el('div', 'versus-columns',
        matchups(unit, 'Strong against', unit.beats, 'Nothing. It is a worker, so keep it out of fights.'),
        matchups(unit, 'Weak against', unit.losesTo, '')),
      el('p', 'more-links', link('more', '#/matchups', 'See every test fight'), rival && !GUIDE_ONLY ? link('more', `./proving.html?fight=${unit.id},${rival.id}`, `Watch it fight the ${unitOf(rival.id).name}`) : null),
      el('nav', 'turn', link('', unitHref(previous), `Previous: ${previous.name}`), link('', unitHref(next), `Next: ${next.name}`)),
    ),
  }
}
