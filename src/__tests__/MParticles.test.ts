import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const loaded: { element: HTMLElement; options: Record<string, any>; container: any }[] = []
vi.mock('@tsparticles/engine', () => ({
  tsParticles: {
    load: vi.fn(async ({ element, options }: any) => {
      const container = { destroy: vi.fn(), pause: vi.fn(), play: vi.fn() }
      loaded.push({ element, options, container })
      return container
    }),
  },
}))
vi.mock('@tsparticles/slim', () => ({ loadSlim: vi.fn(async () => {}) }))

import MParticles from '../components/MParticles.vue'
import { mergeParticlesOptions } from '../composables/useParticles'

beforeEach(() => {
  loaded.length = 0
  document.documentElement.style.removeProperty('--color-primary')
})

describe('MParticles', () => {
  it('loads the preset into its own box, in the theme color, not full screen', async () => {
    // happy-dom doesn't inherit custom properties: answer the token like a browser would
    const gcs = window.getComputedStyle
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element) => {
      const real = gcs(el)
      return { getPropertyValue: (n: string) => (n === '--color-primary' ? ' #6750a4' : real.getPropertyValue(n)) } as CSSStyleDeclaration
    })
    const w = mount(MParticles, { props: { preset: 'snow' }, attachTo: document.body })
    await flushPromises()
    expect(loaded).toHaveLength(1)
    const { element, options } = loaded[0]
    expect(w.element.contains(element)).toBe(true)
    expect(options.fullScreen.enable).toBe(false)
    expect(options.particles.paint.color.value).toBe('#6750a4')
    expect(options.particles.move.direction).toBe('bottom')
    w.unmount()
    vi.restoreAllMocks()
  })

  it('merges options over the preset and takes CSS colors as they are', async () => {
    const w = mount(MParticles, { props: { color: 'tomato', options: { particles: { number: { value: 5 } } } } })
    await flushPromises()
    const o = loaded[0].options
    expect(o.particles.number.value).toBe(5)
    expect(o.particles.number.density.enable).toBe(true)
    expect(o.particles.paint.color.value).toBe('tomato')
    expect(o.interactivity.events.onHover.enable).toBe(true)
    w.unmount()
  })

  it('pauses and plays without rebuilding, rebuilds on other changes, destroys on unmount', async () => {
    const w = mount(MParticles, { props: { preset: 'stars' } })
    await flushPromises()
    const first = loaded[0].container
    await w.setProps({ paused: true })
    expect(first.pause).toHaveBeenCalled()
    await w.setProps({ paused: false })
    expect(first.play).toHaveBeenCalled()
    expect(loaded).toHaveLength(1)
    await w.setProps({ preset: 'bubbles' })
    await flushPromises()
    expect(loaded).toHaveLength(2)
    expect(first.destroy).toHaveBeenCalled()
    w.unmount()
    expect(loaded[1].container.destroy).toHaveBeenCalled()
  })

  it('stays on a still frame under reduced motion', async () => {
    const mm = window.matchMedia
    window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} })) as any
    const w = mount(MParticles)
    await flushPromises()
    expect(loaded[0].container.pause).toHaveBeenCalled()
    w.unmount()
    window.matchMedia = mm
  })

  it('renders slot content above the particles', () => {
    const w = mount(MParticles, { slots: { default: '<h1>Hello</h1>' } })
    expect(w.find('h1').text()).toBe('Hello')
    w.unmount()
  })
})

describe('mergeParticlesOptions', () => {
  it('merges objects deeply and replaces arrays', () => {
    expect(mergeParticlesOptions({ a: { b: 1, c: [1, 2] } }, { a: { c: [3] } })).toEqual({ a: { b: 1, c: [3] } })
  })
})

describe('MParticles colors', () => {
  it('takes a list of colors, one per particle', async () => {
    const w = mount(MParticles, { props: { color: ['red', 'blue'] } })
    await flushPromises()
    expect(loaded[0].options.particles.paint.color.value).toEqual(['red', 'blue'])
    w.unmount()
  })
})
