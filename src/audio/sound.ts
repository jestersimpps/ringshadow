import { CRUNCH, MOVES, type Style } from '@render/clash/contact'
import type { AbilityId, FactionId, ProjectileKind, SimEvent } from '@sim/types'
import { BUILDINGS, isBuildingId, UNITS } from '@sim/factions'

type Voice = (t: number, gain: number, pan: number) => void

export type UiSound = 'click' | 'hover' | 'select' | 'order' | 'attack' | 'deny' | 'alert' | 'complete' | 'research' | 'victory' | 'defeat' | 'place'

interface ToneSpec {
  type: OscillatorType
  from: number
  to: number
  attack: number
  decay: number
  level: number
  delay?: number
  cutoff?: number
}

interface NoiseSpec {
  filter: BiquadFilterType
  from: number
  to: number
  q: number
  attack: number
  decay: number
  level: number
  delay?: number
}

const GAP: Record<string, number> = { slug: 0.045, flame: 0.09, mined: 0.12, melee: 0.05 }

// Keep the temporary synth silent until the replacement sounds are ready.
export const AUDIO_ENABLED = false

export class SoundSystem {
  private ctx: AudioContext | null = null
  private sfx: GainNode | null = null
  private music: GainNode | null = null
  private noise: AudioBuffer | null = null
  private readonly last = new Map<string, number>()
  private musicTimer = 0
  private nextBar = 0
  private bar = 0
  private tension = 0
  sfxVolume = 0.7
  musicVolume = 0.45
  faction: FactionId = 'lamplighter'

  unlock(): void {
    if (!AUDIO_ENABLED) return
    if (this.ctx) {
      void this.ctx.resume()
      return
    }
    const ctx = new AudioContext()
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -14
    limiter.ratio.value = 6
    limiter.connect(ctx.destination)
    this.sfx = ctx.createGain()
    this.music = ctx.createGain()
    this.sfx.connect(limiter)
    this.music.connect(limiter)
    const length = ctx.sampleRate * 2
    this.noise = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
    this.ctx = ctx
    this.setVolumes(this.sfxVolume, this.musicVolume)
    this.nextBar = ctx.currentTime + 0.3
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 400)
  }

  setVolumes(sfx: number, music: number): void {
    this.sfxVolume = sfx
    this.musicVolume = music
    if (!this.ctx) return
    this.sfx?.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.05)
    this.music?.gain.setTargetAtTime(music * 0.6, this.ctx.currentTime, 0.2)
  }

  mood(tension: number): void {
    this.tension += (tension - this.tension) * 0.04
  }

  dispose(): void {
    window.clearInterval(this.musicTimer)
    void this.ctx?.close()
    this.ctx = null
  }

  ui(name: UiSound): void {
    if (!this.ctx) return
    this.play(name, UI_VOICES[name](this), 1, 0)
  }

  event(e: SimEvent, volume: number, pan: number, speed = 1): void {
    if (!this.ctx || volume < 0.03) return
    switch (e.kind) {
      case 'fire':
        if (e.projectile) this.play(e.projectile, SHOT_VOICES[e.projectile](this), volume * (e.heavy ? 1 : 0.7), pan)
        return
      case 'impact':
        if (!e.projectile && !isBuildingId(e.by)) this.play('melee', this.meleeVoice(MOVES[e.by]?.style), volume * 0.55, pan)
        if (e.projectile === 'shell' || e.projectile === 'barrel') this.play('boom', this.boomVoice(0.7), volume, pan)
        if (e.projectile === 'lob') this.play('splat', this.squelch(0.9), volume, pan)
        return
      case 'death': {
        const faction = isBuildingId(e.defId) ? BUILDINGS[e.defId].faction : UNITS[e.defId].faction
        this.play(`death-${faction}`, e.isBuilding || e.size > 1 ? this.boomVoice(1.5) : this.deathVoice(faction), volume * 0.8, pan)
        return
      }
      case 'cast':
        this.play(e.ability, this.castVoice(e.ability), volume, pan)
        return
      case 'lands':
        if (LANDINGS[e.ability]) this.play(`lands-${e.ability}`, (LANDINGS[e.ability] as (s: SoundSystem) => Voice)(this), volume, pan)
        return
      case 'burst':
        this.play('burst', e.fire ? this.boomVoice(0.8) : this.squelch(1.3), volume, pan)
        return
      case 'ping':
        this.play('ping', (t, g, p) => this.ping({ type: 'sine', from: 1480, to: 1390, attack: 0.004, decay: 0.7, level: 0.09 }, t, g, p), volume, pan)
        return
      case 'swallowed':
        this.play('swallowed', (t, g, p) => {
          const snap = t + CRUNCH / Math.max(0.25, speed)
          this.hiss({ filter: 'bandpass', from: 3200, to: 750, q: 1.8, attack: 0.001, decay: 0.06, level: 0.46 }, snap, g, p)
          this.squelch(0.88)(snap, g, p)
        }, volume, pan)
        return
      case 'passed':
        this.play('passed', (t, g, p) => this.ping({ type: 'triangle', from: 240, to: 980, attack: 0.05, decay: 0.3, level: 0.2 }, t, g, p), volume, pan)
        return
      case 'vanished':
      case 'domeBroken':
        this.play('shatter', this.glassVoice(e.kind === 'domeBroken' ? 1 : 0.45), volume, pan)
        return
      case 'mined':
        this.play('mined', (t, g, p) => this.ping({ type: 'triangle', from: 1500 + Math.random() * 700, to: 900, attack: 0.001, decay: 0.05, level: 0.06 }, t, g, p), volume, pan)
        return
      case 'litter':
        this.play('litter', this.deathVoice('gloam'), volume * 0.5, pan)
        return
      default:
    }
  }

  ping(s: ToneSpec, t: number, gain: number, pan: number): void {
    const { ctx, sfx } = this
    if (!ctx || !sfx) return
    this.tone(s, t, gain, pan, sfx)
  }

  hiss(s: NoiseSpec, t: number, gain: number, pan: number): void {
    const { ctx, sfx, noise } = this
    if (!ctx || !sfx || !noise) return
    const at = t + (s.delay ?? 0)
    const src = ctx.createBufferSource()
    src.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = s.filter
    filter.Q.value = s.q
    filter.frequency.setValueAtTime(s.from, at)
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, s.to), at + s.attack + s.decay)
    const amp = this.envelope(at, s.attack, s.decay, s.level * gain)
    src.connect(filter).connect(amp).connect(this.panner(pan)).connect(sfx)
    src.start(at, Math.random() * 1.2)
    src.stop(at + s.attack + s.decay + 0.05)
  }

  private play(key: string, voice: Voice, volume: number, pan: number): void {
    const { ctx } = this
    if (!ctx || ctx.state !== 'running') return
    const now = ctx.currentTime
    if (now - (this.last.get(key) ?? -1) < (GAP[key] ?? 0.06)) return
    this.last.set(key, now)
    voice(now, volume, pan)
  }

  private tone(s: ToneSpec, t: number, gain: number, pan: number, out: AudioNode): void {
    const ctx = this.ctx as AudioContext
    const at = t + (s.delay ?? 0)
    const osc = ctx.createOscillator()
    osc.type = s.type
    osc.frequency.setValueAtTime(s.from, at)
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, s.to), at + s.attack + s.decay)
    const amp = this.envelope(at, s.attack, s.decay, s.level * gain)
    let node: AudioNode = osc
    if (s.cutoff) {
      const f = ctx.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = s.cutoff
      node = osc.connect(f)
    }
    node.connect(amp).connect(this.panner(pan)).connect(out)
    osc.start(at)
    osc.stop(at + s.attack + s.decay + 0.05)
  }

  private envelope(t: number, attack: number, decay: number, level: number): GainNode {
    const g = (this.ctx as AudioContext).createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(Math.max(0.0002, level), t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
    return g
  }

  private panner(pan: number): StereoPannerNode {
    const p = (this.ctx as AudioContext).createStereoPanner()
    p.pan.value = Math.max(-0.8, Math.min(0.8, pan))
    return p
  }

  private meleeVoice(style: Style = 'drive'): Voice {
    return (t, g, p) => {
      const blade = style === 'cut'
      const heavy = style === 'slam'
      const bite = style === 'bite' || style === 'hook'
      this.hiss({ filter: 'bandpass', from: blade ? 5800 : bite ? 1650 : 2600, to: blade ? 1600 : 480,
        q: bite ? 3 : 1.4, attack: 0.003, decay: heavy ? 0.19 : 0.09, level: 0.4 }, t, g, p)
      this.ping({ type: blade ? 'triangle' : heavy || bite ? 'sine' : 'square', from: blade ? 1550 : bite ? 340 : 190,
        to: blade ? 820 : heavy ? 36 : 70, attack: 0.002, decay: heavy ? 0.27 : bite ? 0.15 : 0.08,
        level: heavy ? 0.62 : bite ? 0.32 : 0.12, cutoff: blade ? 2100 : 900 }, t, g, p)
    }
  }

  boomVoice(size: number): Voice {
    return (t, g, p) => {
      this.ping({ type: 'sine', from: 130 / size ** 0.4, to: 30, attack: 0.004, decay: 0.45 * size, level: 0.7 }, t, g, p)
      this.hiss({ filter: 'lowpass', from: 2400, to: 90, q: 0.5, attack: 0.004, decay: 0.5 * size, level: 0.55 }, t, g, p)
    }
  }

  squelch(size: number): Voice {
    return (t, g, p) => {
      this.hiss({ filter: 'lowpass', from: 1500, to: 130, q: 3, attack: 0.004, decay: 0.34 * size, level: 0.6 }, t, g, p)
      this.ping({ type: 'sine', from: 210, to: 46, attack: 0.004, decay: 0.3 * size, level: 0.5 }, t, g, p)
      for (let i = 0; i < 3; i++) this.ping({ type: 'sine', from: 420 - i * 70, to: 150, attack: 0.004, decay: 0.07, level: 0.18, delay: 0.09 + i * 0.07 }, t, g, p)
    }
  }

  glassVoice(size: number): Voice {
    return (t, g, p) => {
      for (let i = 0; i < 6; i++) this.ping({ type: 'triangle', from: 1900 + i * 430, to: 1200 + i * 300, attack: 0.002, decay: 0.2 + i * 0.05, level: 0.09 * size, delay: i * 0.028 }, t, g, p)
      this.hiss({ filter: 'highpass', from: 5200, to: 2400, q: 0.8, attack: 0.002, decay: 0.3, level: 0.3 * size }, t, g, p)
    }
  }

  private deathVoice(faction: FactionId): Voice {
    if (faction === 'gloam') {
      return (t, g, p) => {
        this.ping({ type: 'sawtooth', from: 420 + Math.random() * 120, to: 60, attack: 0.01, decay: 0.32, level: 0.2, cutoff: 1300 }, t, g, p)
        this.hiss({ filter: 'bandpass', from: 1400, to: 260, q: 3, attack: 0.01, decay: 0.25, level: 0.35 }, t, g, p)
      }
    }
    if (faction === 'keth') {
      return (t, g, p) => {
        this.ping({ type: 'triangle', from: 620, to: 210, attack: 0.03, decay: 0.42, level: 0.2 }, t, g, p)
        this.hiss({ filter: 'bandpass', from: 900, to: 400, q: 6, attack: 0.03, decay: 0.4, level: 0.35 }, t, g, p)
      }
    }
    return (t, g, p) => {
      this.hiss({ filter: 'lowpass', from: 1800, to: 160, q: 0.8, attack: 0.003, decay: 0.24, level: 0.45 }, t, g, p)
      this.ping({ type: 'square', from: 150, to: 48, attack: 0.003, decay: 0.18, level: 0.14, cutoff: 700 }, t, g, p)
    }
  }

  private castVoice(ability: AbilityId): Voice {
    if (ability === 'flare') {
      return (t, g, p) => {
        this.hiss({ filter: 'highpass', from: 900, to: 5200, q: 0.8, attack: 0.02, decay: 0.7, level: 0.35 }, t, g, p)
        this.ping({ type: 'triangle', from: 320, to: 1300, attack: 0.02, decay: 0.5, level: 0.16 }, t, g, p)
      }
    }
    if (ability === 'fullBeam') {
      return (t, g, p) => {
        this.ping({ type: 'square', from: 70, to: 58, attack: 0.02, decay: 0.12, level: 0.3, cutoff: 500 }, t, g, p)
        this.ping({ type: 'sawtooth', from: 90, to: 360, attack: 0.55, decay: 0.5, level: 0.16, cutoff: 1100 }, t, g, p)
        this.ping({ type: 'triangle', from: 356, to: 330, attack: 0.3, decay: 3.2, level: 0.16, delay: 0.55 }, t, g, p)
        this.hiss({ filter: 'bandpass', from: 2300, to: 3100, q: 2.4, attack: 0.25, decay: 3.3, level: 0.3, delay: 0.55 }, t, g, p)
      }
    }
    if (ability === 'skippingSlug') {
      return (t, g, p) => {
        this.ping({ type: 'sawtooth', from: 60, to: 720, attack: 1.8, decay: 0.2, level: 0.22, cutoff: 1500 }, t, g, p)
        for (let i = 0; i < 6; i++) this.ping({ type: 'square', from: 190 + i * 70, to: 180 + i * 70, attack: 0.002, decay: 0.05, level: 0.12, cutoff: 1400, delay: i * 0.3 }, t, g, p)
      }
    }
    if (ability === 'blackout' || ability === 'openWide') {
      return (t, g, p) => {
        this.ping({ type: 'square', from: ability === 'blackout' ? 900 : 130, to: 55, attack: 0.01, decay: 0.42, level: 0.2, cutoff: 1300 }, t, g, p)
        this.hiss({ filter: 'bandpass', from: 3200, to: 420, q: 1.6, attack: 0.01, decay: 0.4, level: 0.32 }, t, g, p)
      }
    }
    if (GLOAM_CASTS.has(ability)) {
      return (t, g, p) => {
        this.ping({ type: 'sawtooth', from: 95, to: 42, attack: 0.12, decay: 0.9, level: 0.34, cutoff: 420 }, t, g, p)
        this.hiss({ filter: 'lowpass', from: 700, to: 120, q: 2, attack: 0.1, decay: 0.8, level: 0.4 }, t, g, p)
      }
    }
    return (t, g, p) => {
      for (let i = 0; i < 3; i++) this.ping({ type: 'triangle', from: 740 + i * 220, to: 380 + i * 90, attack: 0.004, decay: 0.24, level: 0.16, delay: i * 0.05 }, t, g, p)
    }
  }

  private scheduleMusic(): void {
    const { ctx, music } = this
    if (!ctx || !music || ctx.state !== 'running') return
    while (this.nextBar < ctx.currentTime + 1.2) {
      this.composeBar(this.nextBar)
      this.nextBar += BAR
      this.bar++
    }
  }

  private composeBar(t: number): void {
    const out = this.music as GainNode
    const scale = MOODS[this.faction]
    const root = ROOTS[Math.floor(this.bar / 2) % ROOTS.length] as number
    const hz = (step: number, octave: number): number => 55 * 2 ** ((root + (scale[((step % scale.length) + scale.length) % scale.length] as number)) / 12 + octave)
    if (this.bar % 2 === 0) {
      for (const [step, octave, level] of [[0, 0, 0.2], [4, 1, 0.07], [2, 1, 0.06]] as const) {
        for (const detune of [-0.35, 0.35]) {
          this.tone({ type: 'sawtooth', from: hz(step, octave) + detune, to: hz(step, octave) + detune, attack: BAR * 0.8, decay: BAR * 1.5, level, cutoff: 420 }, t, 1, detune, out)
        }
      }
    }
    const plucks = 1 + Math.floor(Math.random() * 3)
    for (let i = 0; i < plucks; i++) {
      const at = Math.floor(Math.random() * 8) * (BAR / 8)
      const f = hz(Math.floor(Math.random() * 7), Math.random() < 0.4 ? 3 : 2)
      this.tone({ type: 'triangle', from: f, to: f * 0.998, attack: 0.008, decay: 1.9, level: 0.07, delay: at }, t, 1, Math.random() - 0.5, out)
      this.tone({ type: 'sine', from: f, to: f, attack: 0.02, decay: 1.4, level: 0.03, delay: at + BAR / 4 }, t, 1, Math.random() - 0.5, out)
    }
    if (this.tension < 0.12) return
    const hits = this.tension > 0.5 ? [0, 3, 4, 6, 7] : [0, 3, 6]
    for (const h of hits) {
      this.tone({ type: 'sine', from: h === 0 ? 105 : 82, to: 38, attack: 0.004, decay: 0.3, level: 0.34 * Math.min(1, this.tension + 0.25), delay: (h * BAR) / 8 }, t, 1, 0, out)
    }
  }
}

const BAR = 2.6
const MOODS: Record<FactionId, readonly number[]> = { lamplighter: [0, 2, 3, 5, 7, 9, 10], gloam: [0, 1, 3, 5, 6, 8, 10], keth: [0, 2, 4, 6, 7, 9, 11] }
const ROOTS = [5, 5, 1, 3, 5, 8, 1, 0]

const SHOT_VOICES: Record<ProjectileKind, (s: SoundSystem) => Voice> = {
  slug: (s) => (t, g, p) => {
    s.hiss({ filter: 'bandpass', from: 2200 + Math.random() * 500, to: 500, q: 0.9, attack: 0.001, decay: 0.07, level: 0.42 }, t, g, p)
    s.ping({ type: 'square', from: 210, to: 60, attack: 0.001, decay: 0.05, level: 0.14, cutoff: 1100 }, t, g, p)
  },
  flame: (s) => (t, g, p) => s.hiss({ filter: 'lowpass', from: 1500, to: 320, q: 1.2, attack: 0.05, decay: 0.32, level: 0.4 }, t, g, p),
  shell: (s) => s.boomVoice(0.55),
  missile: (s) => (t, g, p) => s.hiss({ filter: 'bandpass', from: 700, to: 2600, q: 1.6, attack: 0.02, decay: 0.22, level: 0.42 }, t, g, p),
  quill: (s) => (t, g, p) => {
    for (let i = 0; i < 3; i++) s.hiss({ filter: 'bandpass', from: 4200, to: 2200, q: 4, attack: 0.001, decay: 0.035, level: 0.36, delay: i * 0.025 }, t, g, p)
  },
  spit: (s) => (t, g, p) => {
    s.ping({ type: 'sine', from: 520, to: 140, attack: 0.005, decay: 0.16, level: 0.28 }, t, g, p)
    s.hiss({ filter: 'bandpass', from: 900, to: 300, q: 2.5, attack: 0.005, decay: 0.14, level: 0.3 }, t, g, p)
  },
  arrow: (s) => (t, g, p) => {
    s.ping({ type: 'triangle', from: 680, to: 290, attack: 0.002, decay: 0.12, level: 0.26 }, t, g, p)
    s.hiss({ filter: 'highpass', from: 3000, to: 5600, q: 0.7, attack: 0.004, decay: 0.09, level: 0.16 }, t, g, p)
  },
  bolt: (s) => (t, g, p) => {
    s.ping({ type: 'triangle', from: 300, to: 85, attack: 0.002, decay: 0.26, level: 0.45 }, t, g, p)
    s.hiss({ filter: 'bandpass', from: 1800, to: 500, q: 1, attack: 0.002, decay: 0.16, level: 0.35 }, t, g, p)
  },
  beam: (s) => (t, g, p) => {
    s.ping({ type: 'sawtooth', from: 1150, to: 240, attack: 0.003, decay: 0.2, level: 0.16, cutoff: 2600 }, t, g, p)
    s.ping({ type: 'sine', from: 580, to: 120, attack: 0.003, decay: 0.24, level: 0.25 }, t, g, p)
  },
  nail: (s) => (t, g, p) => s.hiss({ filter: 'bandpass', from: 3400 + Math.random() * 700, to: 1100, q: 1.6, attack: 0.001, decay: 0.035, level: 0.32 }, t, g, p),
  harpoon: (s) => (t, g, p) => {
    s.ping({ type: 'square', from: 260, to: 52, attack: 0.001, decay: 0.11, level: 0.26, cutoff: 1200 }, t, g, p)
    for (let i = 0; i < 7; i++) s.hiss({ filter: 'bandpass', from: 2700, to: 2100, q: 5, attack: 0.001, decay: 0.018, level: 0.2, delay: 0.05 + i * 0.03 }, t, g, p)
  },
  zap: (s) => (t, g, p) => {
    for (let i = 0; i < 3; i++) s.hiss({ filter: 'bandpass', from: 3600, to: 2000, q: 5, attack: 0.001, decay: 0.03, level: 0.34, delay: i * 0.03 }, t, g, p)
    s.ping({ type: 'sawtooth', from: 760, to: 180, attack: 0.002, decay: 0.09, level: 0.1, cutoff: 2200 }, t, g, p)
  },
  barrel: (s) => (t, g, p) => s.ping({ type: 'square', from: 150, to: 95, attack: 0.004, decay: 0.2, level: 0.2, cutoff: 700 }, t, g, p),
  lob: (s) => s.squelch(0.6),
  pull: (s) => (t, g, p) => {
    s.ping({ type: 'sine', from: 95, to: 38, attack: 0.03, decay: 0.42, level: 0.5 }, t, g, p)
    s.ping({ type: 'triangle', from: 880, to: 220, attack: 0.01, decay: 0.3, level: 0.1 }, t, g, p)
  },
  blade: (s) => (t, g, p) => {
    s.ping({ type: 'triangle', from: 2300, to: 1500, attack: 0.002, decay: 0.13, level: 0.12 }, t, g, p)
    s.hiss({ filter: 'bandpass', from: 1200, to: 3400, q: 2, attack: 0.01, decay: 0.12, level: 0.28 }, t, g, p)
  },
}

const GLOAM_CASTS: ReadonlySet<AbilityId> = new Set(['shroud', 'charge', 'undertow', 'nest', 'carryOff'])

const LANDINGS: Partial<Record<AbilityId, (s: SoundSystem) => Voice>> = {
  skippingSlug: (s) => s.boomVoice(1.1),
  undertow: (s) => (t, g, p) => {
    s.boomVoice(1.3)(t, g, p)
    s.hiss({ filter: 'lowpass', from: 260, to: 950, q: 2, attack: 0.18, decay: 0.3, level: 0.24 }, t, g, p)
  },
  carryOff: (s) => s.squelch(0.7),
  blackout: (s) => (t, g, p) => {
    for (let i = 0; i < 5; i++) s.hiss({ filter: 'bandpass', from: 2600, to: 1500, q: 6, attack: 0.001, decay: 0.04, level: 0.4, delay: i * 0.055 }, t, g, p)
    s.ping({ type: 'sawtooth', from: 340, to: 32, attack: 0.004, decay: 0.7, level: 0.24, cutoff: 900 }, t, g, p)
  },
  openDoor: (s) => (t, g, p) => {
    for (const f of [196, 294, 441]) s.ping({ type: 'triangle', from: f, to: f * 1.5, attack: 0.4, decay: 0.9, level: 0.14 }, t, g, p)
  },
}

const notes = (s: SoundSystem, type: OscillatorType, freqs: readonly number[], step: number, decay: number, level: number, cutoff?: number): Voice => (t, g, p) => {
  freqs.forEach((f, i) => s.ping({ type, from: f, to: f, attack: 0.006, decay, level, delay: i * step, ...(cutoff ? { cutoff } : {}) }, t, g, p))
}

const SELECT_NOTE: Record<FactionId, readonly number[]> = { lamplighter: [392, 523], gloam: [174, 138], keth: [659, 494] }

const UI_VOICES: Record<UiSound, (s: SoundSystem) => Voice> = {
  click: (s) => notes(s, 'triangle', [620], 0, 0.05, 0.16),
  hover: (s) => notes(s, 'sine', [900], 0, 0.03, 0.05),
  select: (s) => notes(s, s.faction === 'gloam' ? 'sawtooth' : 'triangle', SELECT_NOTE[s.faction], 0.045, 0.09, 0.13, 1200),
  order: (s) => notes(s, 'triangle', [440, 440], 0.05, 0.05, 0.13),
  attack: (s) => notes(s, 'square', [294, 220], 0.055, 0.07, 0.1, 1000),
  deny: (s) => notes(s, 'square', [150, 120], 0.08, 0.1, 0.16, 700),
  alert: (s) => notes(s, 'square', [622, 466, 622, 466], 0.13, 0.12, 0.13, 1600),
  complete: (s) => notes(s, 'triangle', [523, 659, 784], 0.08, 0.3, 0.16),
  research: (s) => notes(s, 'sine', [440, 587, 740, 880], 0.09, 0.45, 0.16),
  place: (s) => s.boomVoice(0.3),
  victory: (s) => notes(s, 'triangle', [294, 370, 440, 587, 740], 0.16, 1.4, 0.2),
  defeat: (s) => notes(s, 'sawtooth', [220, 207, 165, 110], 0.3, 1.5, 0.16, 600),
}
