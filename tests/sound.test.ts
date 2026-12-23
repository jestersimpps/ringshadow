import { expect, it, vi } from 'vitest'
import { SoundSystem } from '@audio/sound'

it('keeps placeholder audio off even with saved volumes and repeated input', () => {
  const context = vi.fn()
  vi.stubGlobal('AudioContext', context)
  try {
    const sound = new SoundSystem()
    sound.setVolumes(1, 1)
    sound.unlock()
    sound.ui('click')
    sound.unlock()
    sound.mood(1)
    sound.ui('attack')
    expect(context).not.toHaveBeenCalled()
  } finally {
    vi.unstubAllGlobals()
  }
})
