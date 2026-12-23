import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ROLES, type Shot } from '@render/flat/acting'
import { gallop } from '@render/flat/gallop'
import { fallsOf } from '@render/flat/tread'
import type { BookInfo } from '@render/flat/types'
import { DRILL_POSES, workPose } from '@render/flat/work'
import { UNITS } from '@sim/factions'
import type { UnitId } from '@sim/types'
import { createWorld, workersOf } from './helpers'

const { sheets }: BookInfo = JSON.parse(readFileSync('public/art/sprites/company.json', 'utf8'))

describe('working tools', () => {
  it('gives every working angle a complete cycle with matching shadows', () => {
    const s = sheets.sapper
    const { work, attack } = s.clips
    for (let way = 0; way < s.ways; way++) {
      const poses = new Set<string>()
      for (const [i, frame] of DRILL_POSES.entries()) {
        const a = ((work.start + i) * s.ways + way) * 7
        const b = ((attack.start + frame) * s.ways + way) * 7
        poses.add(s.figures.slice(a, a + 3).join())
        expect(s.shades.slice(a, a + 7)).toEqual(s.shades.slice(b, b + 7))
      }
      expect(poses.size).toBe(work.frames)
    }
  })
  it.each(['lamplighter', 'gloam', 'keth'] as const)('animates %s workers between taking a seam and returning cargo', (faction) => {
    const world = createWorld([faction, 'gloam'])
    const workers = workersOf(world, 0)
    const shot: Shot = { clip: 'idle', frame: 0 }
    const seen = new Set<number>()
    for (let i = 0; i < 100; i++) {
      world.step()
      for (const u of workers) {
        const working = workPose(u, sheets[u.def.id], u.work, shot)
        if (working) {
          expect(u.action).toBe('gather')
          expect(u.cargo).toBe(0)
          expect(shot.clip).toBe(faction === 'lamplighter' ? 'work' : 'attack')
          seen.add(Math.floor(shot.frame))
        }
      }
    }
    expect(seen.size).toBeGreaterThan(3)
  })

  it('spins only while working and stops as soon as the worker takes its cargo', () => {
    const u = workersOf(createWorld(), 0)[0]
    const shot: Shot = { clip: 'idle', frame: 0 }
    u.action = 'gather'
    u.work = 0
    expect(workPose(u, sheets.sapper, 0, shot)).toBe(false)
    u.work = 1
    expect(workPose(u, sheets.sapper, 0.25, shot)).toBe(true)
    expect(shot).toEqual({ clip: 'work', frame: 6 })
    workPose(u, sheets.sapper, 0.25 + 2 / 3, shot)
    expect(shot.frame).toBeCloseTo(6)
    u.cargo = 1
    expect(workPose(u, sheets.sapper, 1, shot)).toBe(false)
    u.action = 'build'
    expect(workPose(u, sheets.sapper, 1, shot)).toBe(true)
    u.status.lifted = true
    expect(workPose(u, sheets.sapper, 1, shot)).toBe(false)
  })
})

function sample(id: UnitId, cycle: number, fraction = 1, lean = 0, backing = false) {
  const frames = sheets[id].clips.run.frames
  const pose = { frame: cycle * frames, heading: 0, spin: 0, x: 0, y: 0, z: 0, order: 0, shade: 1 }
  const role = ROLES[id]!
  const speed = UNITS[id].speed
  gallop(id, pose, { speedX: fraction * speed, speedZ: 0, turn: { lean }, backing }, frames, role.stride * role.scale, speed)
  return { ...pose, phase: pose.frame / frames }
}

describe('fast strides', () => {
  it('keeps walking, reversing and tight turns grounded', () => {
    for (const pose of [
      sample('wirehound', 0.8, 0.55),
      sample('wirehound', 0.8, 1, 1),
      sample('wirehound', 0.8, 1, 0, true),
      sample('sapper', 0.8),
    ])
      expect(pose).toMatchObject({ y: 0, x: 0, spin: 0, shade: 1 })
    expect(sample('wirehound', 0.84).y).toBeGreaterThan(0.1)
    expect(sample('wirehound', 0.15).y).toBeLessThan(0)
    expect(sample('breaker', 0.42).y).toBeLessThan(0.04)
  })
  it('keeps one landing per leg', () => {
    expect(fallsOf('wirehound').map((f) => f[0])).toEqual([0, 0.12, 0.5, 0.62])
    expect(fallsOf('skitter')).toHaveLength(5)
    expect(fallsOf('quillback')).toHaveLength(4)
  })
  it.each(['wirehound', 'skitter', 'quillback', 'breaker', 'matron', 'gullet', 'gnaw', 'threshold', 'huntmaster', 'harrow'] as const)(
    'preserves one stride and forward playback for %s',
    (id) => {
      const role = ROLES[id]!
      const stride = role.stride * role.scale
      let previous = -Infinity
      for (let i = 0; i < 120; i++) {
        const cycle = i / 120
        const { x, phase } = sample(id, cycle)
        const unwrapped = phase + Math.round(cycle - phase)
        expect(unwrapped).toBeGreaterThan(previous)
        expect((unwrapped - cycle) * stride).toBeCloseTo(x)
        previous = unwrapped
      }
      expect(sample(id, 1).y).toBeCloseTo(sample(id, 0).y)
    },
  )
})
