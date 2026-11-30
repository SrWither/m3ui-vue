import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import MProgressBar from '../components/MProgressBar.vue'
import MCircleProgressBar from '../components/MCircleProgressBar.vue'

const vars = (el: Element) => {
  const s = (el as HTMLElement).style
  return { bar: s.getPropertyValue('--m3-progress-bar'), track: s.getPropertyValue('--m3-progress-track') }
}

describe('MProgressBar colors', () => {
  it('uses the role and its container by default', () => {
    const w = mount(MProgressBar, { props: { value: 40, color: 'tertiary' } })
    expect(vars(w.element)).toEqual({ bar: 'var(--color-tertiary)', track: 'var(--color-tertiary-container)' })
  })

  it('takes any CSS color, with a translucent track of it', () => {
    const w = mount(MProgressBar, { props: { value: 40, color: '#fff' } })
    expect(vars(w.element)).toEqual({ bar: '#fff', track: 'color-mix(in srgb, #fff 24%, transparent)' })
  })

  it('takes a track color as a role or a CSS color', () => {
    expect(vars(mount(MProgressBar, { props: { value: 40, trackColor: 'rgb(255 255 255 / 0.35)' } }).element).track).toBe('rgb(255 255 255 / 0.35)')
    expect(vars(mount(MProgressBar, { props: { value: 40, trackColor: 'secondary-container' } }).element).track).toBe('var(--color-secondary-container)')
  })

  it('paints the bar and track from those variables', () => {
    const w = mount(MProgressBar, { props: { value: 40 } })
    expect(w.find('.bg-\\(--m3-progress-bar\\)').exists()).toBe(true)
    expect(w.find('.bg-\\(--m3-progress-track\\)').exists()).toBe(true)
  })
})

describe('MCircleProgressBar colors', () => {
  it('takes any CSS color for the ring and track', () => {
    const w = mount(MCircleProgressBar, { props: { value: 40, color: '#fff', trackColor: 'transparent' } })
    const strokes = w.findAll('circle, path').map((c) => (c.element as SVGElement).style.stroke).filter(Boolean)
    expect(strokes).toContain('#fff')
    expect(strokes).toContain('transparent')
  })
})

describe('wavy indeterminate → determinate (Compose, Nov 2026)', () => {
  // A manual frame clock: step(ms) runs the pending frames at that time
  let now = 0
  let frames: FrameRequestCallback[] = []
  const step = (ms: number, every = 16) => {
    for (let t = 0; t < ms; t += every) {
      now += every
      const run = frames
      frames = []
      run.forEach((f) => f(now))
    }
  }
  beforeEach(() => {
    now = 0
    frames = []
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => { frames.push(f); return frames.length })
    vi.stubGlobal('cancelAnimationFrame', () => {})
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('lets the lines leave the track, then grows the bar into the value', async () => {
    const w = mount(MProgressBar, { props: { variant: 'wavy' }, attachTo: document.body })
    await nextTick()
    step(500)
    const paths = () => w.findAll('svg path').map((p) => p.attributes('d') ?? '')
    // Half a second in: the first line is on the track (the second enters at 650ms)
    expect(paths()[1]).toMatch(/^M[\d.]+,[\d.]+L/)
    await w.setProps({ value: 50 })
    // The first line still has 750ms of its cycle to go, played at up to 2.5x: about 345ms
    step(250)
    await nextTick()
    expect(w.find('[style*="clip-path"]').exists()).toBe(false)
    step(150)
    await nextTick()
    const dot = () => (w.findAll('.rounded-full').at(-1)!.element as HTMLElement).style.scale
    step(16)
    expect(Number(dot())).toBeLessThan(0.2)
    step(520)
    expect(dot()).toBe('1')
    expect((w.find('[style*="clip-path"]').element as HTMLElement).style.clipPath).toBe('inset(0 50.000% 0 0)')
    w.unmount()
  })

  it('MCircleProgressBar: the ring rotates forward into place within 600ms, then follows the value again', async () => {
    const w = mount(MCircleProgressBar, { props: { variant: 'wavy', indeterminate: true, value: 40 }, attachTo: document.body })
    await w.setProps({ indeterminate: false })
    const g = () => w.find('svg g').attributes('transform')
    step(16)
    // happy-dom has no running animation to read: the arc starts at 3 o'clock, a quarter turn in
    expect(parseFloat(g()!.slice(7))).toBeGreaterThan(90)
    step(620)
    expect(g()).toBe('rotate(0.00, 50, 50)')
    const dash = () => parseFloat(w.find('mask circle').attributes('stroke-dasharray')!)
    const settled = dash()
    await w.setProps({ value: 80 })
    step(16)
    // Smoothed again, not jumping straight to the new value
    expect(dash()).toBeGreaterThan(settled)
    expect(dash()).toBeLessThan(settled + 20)
    w.unmount()
  })

  it('back to indeterminate mid-exit, the lines carry on', async () => {
    const w = mount(MProgressBar, { props: { variant: 'wavy' }, attachTo: document.body })
    await nextTick()
    step(900)
    await w.setProps({ value: 30 })
    step(100)
    await w.setProps({ value: undefined })
    step(200)
    await nextTick()
    expect(w.find('[style*="clip-path"]').exists()).toBe(false)
    expect(w.findAll('svg path')[1]!.attributes('d')).toBeTruthy()
    w.unmount()
  })
})
