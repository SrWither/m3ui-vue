import { describe, it, expect, afterEach } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h } from 'vue'
import MScrollable from '../components/MScrollable.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})


describe('MScrollable indicator', () => {
  it('hides the native scrollbar and sizes the thumb to the visible fraction', async () => {
    wrapper = mount(MScrollable, {
      props: { scrollbar: 'indicator', scrollbarFade: false },
      slots: { default: () => h('div', 'Long content') },
      attachTo: document.body,
    })
    const el = wrapper.element as HTMLElement
    expect(el.className).toContain('m3-scrollable-hidden')
    Object.defineProperty(el, 'clientHeight', { value: 200, configurable: true })
    Object.defineProperty(el, 'clientWidth', { value: 100, configurable: true })
    Object.defineProperty(el, 'scrollHeight', { value: 800, configurable: true })
    el.scrollTop = 300
    el.dispatchEvent(new Event('scroll'))
    const track = wrapper.find('.m3-scrollable-track').element as HTMLElement
    const thumb = wrapper.find('.m3-scrollable-thumb').element as HTMLElement
    // Track 196px (2px inset at each end) 4px wide at the end edge, thumb 196 × 200/800 = 49px at 300/600 × (196 − 49)
    expect(track.style.height).toBe('196px')
    expect(track.style.width).toBe('4px')
    expect(track.style.transform).toBe('translate(96px, 302px)')
    expect(track.style.opacity).toBe('1')
    expect(thumb.style.height).toBe('49px')
    expect(thumb.style.transform).toBe('translateY(73.5px)')
  })

  it('draws nothing when the content fits', async () => {
    wrapper = mount(MScrollable, { props: { scrollbar: 'indicator' }, slots: { default: () => h('div', 'Short') } })
    const el = wrapper.element as HTMLElement
    Object.defineProperty(el, 'clientHeight', { value: 200, configurable: true })
    Object.defineProperty(el, 'scrollHeight', { value: 200, configurable: true })
    el.dispatchEvent(new Event('scroll'))
    expect((wrapper.find('.m3-scrollable-track').element as HTMLElement).style.display).toBe('none')
  })
})

describe('MScrollable interactive scrollbar', () => {
  function setup() {
    wrapper = mount(MScrollable, {
      props: { scrollbar: 'interactive', scrollbarFade: false },
      slots: { default: () => h('div', 'Long content') },
      attachTo: document.body,
    })
    const el = wrapper.element as HTMLElement
    Object.defineProperty(el, 'clientHeight', { value: 200, configurable: true })
    Object.defineProperty(el, 'clientWidth', { value: 100, configurable: true })
    Object.defineProperty(el, 'scrollHeight', { value: 800, configurable: true })
    el.dispatchEvent(new Event('scroll'))
    const track = wrapper.find('.m3-scrollable-track').element as HTMLElement
    // The track: 196px tall, starting 2px down the viewport
    track.getBoundingClientRect = () => ({ top: 2, left: 90, right: 98, bottom: 198, width: 8, height: 196, x: 90, y: 2, toJSON() {} }) as DOMRect
    const thumb = wrapper.find('.m3-scrollable-thumb').element as HTMLElement
    const at = (type: string, y: number) => track.dispatchEvent(new PointerEvent(type, { clientY: y, clientX: 94, button: 0, pointerId: 1, bubbles: true }))
    return { el, track, thumb, at }
  }

  it('is 8px thick, 2px from the edge, and takes the pointer', () => {
    const { track } = setup()
    expect(track.style.width).toBe('8px')
    expect(track.style.transform).toBe('translate(90px, 2px)')
    expect(track.className).toContain('m3-scrollable-track-interactive')
  })

  it('dragging the thumb scrolls the content by the same fraction', async () => {
    const { el, thumb, at } = setup()
    // Thumb 49px at the top: grab it 10px in, move 73.5px down = half of the 147px it can travel
    at('pointerdown', 12)
    await wrapper!.vm.$nextTick()
    expect(thumb.style.getPropertyValue('--m3-thumb-alpha')).toBe('95%')
    at('pointermove', 85.5)
    expect(el.scrollTop).toBe(300)
    at('pointerup', 85.5)
    await wrapper!.vm.$nextTick()
    expect(thumb.style.getPropertyValue('--m3-thumb-alpha')).toBe('70%')
  })

  it('pressing the track jumps so the thumb centers on the press, then drags from there', () => {
    const { el, at } = setup()
    // Press 150px down the track: thumb start 150 − 24.5 = 125.5 of 147
    at('pointerdown', 152)
    expect(el.scrollTop).toBeCloseTo((125.5 / 147) * 600)
    el.dispatchEvent(new Event('scroll'))
    at('pointermove', 2 + 147 + 24.5 + 30)
    expect(el.scrollTop).toBe(600)
  })
})
