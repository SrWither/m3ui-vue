import { describe, it, expect, afterEach } from 'vitest'
import { createApp, h } from 'vue'
import { createM3UI } from '../plugin'
import { getMotionScheme, shouldReduceMotion, motionSprings } from '../composables/motion'
import { DEFAULT_SPATIAL, FAST_EFFECTS } from '../composables/_useSpring'

describe('app motion options', () => {
  afterEach(() => {
    delete document.documentElement.dataset.m3MotionScheme
    delete document.documentElement.dataset.m3Motion
  })

  it('motionScheme switches the springs components read', () => {
    expect(getMotionScheme()).toBe('standard')
    expect(DEFAULT_SPATIAL.stiffness).toBe(motionSprings.standard.defaultSpatial.stiffness)
    createApp({ render: () => h('div') }).use(createM3UI({ motionScheme: 'expressive' }))
    expect(getMotionScheme()).toBe('expressive')
    expect(DEFAULT_SPATIAL.dampingRatio).toBe(motionSprings.expressive.defaultSpatial.dampingRatio)
    expect(FAST_EFFECTS.stiffness).toBe(3800)
  })

  it("reducedMotion: 'always' forces reduced motion", () => {
    expect(shouldReduceMotion()).toBe(false)
    createApp({ render: () => h('div') }).use(createM3UI({ reducedMotion: 'always' }))
    expect(document.documentElement.dataset.m3Motion).toBe('reduce')
    expect(shouldReduceMotion()).toBe(true)
  })
})
