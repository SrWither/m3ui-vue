import { describe, it, expect, afterEach } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import MSwitch from '../components/MSwitch.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('dir')
})

function setup(modelValue = false) {
  wrapper = mount(MSwitch, {
    props: { modelValue, label: 'Wi-Fi', 'onUpdate:modelValue': (v: boolean) => wrapper!.setProps({ modelValue: v }) },
    attachTo: document.body,
  })
  const track = wrapper.find('input').element.parentElement as HTMLElement
  const thumb = track.lastElementChild as HTMLElement
  return { wrapper, track, thumb }
}

// Moves in small steps, with real time between them so the release velocity is what we mean
async function drag(track: HTMLElement, dx: number, { stepMs = 40, steps = 6, holdMs = 120 } = {}) {
  const at = (type: string, x: number) =>
    track.dispatchEvent(new PointerEvent(type, { clientX: x, pointerId: 1, button: 0, bubbles: true }))
  at('pointerdown', 100)
  for (let i = 1; i <= steps; i++) {
    await new Promise((r) => setTimeout(r, stepMs))
    at('pointermove', 100 + (dx * i) / steps)
  }
  await new Promise((r) => setTimeout(r, holdMs))
  at('pointerup', 100 + dx)
  // The browser's click after the pointerup
  track.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await wrapper!.vm.$nextTick()
}

describe('MSwitch', () => {
  it('a click toggles it', async () => {
    const { wrapper } = setup()
    await wrapper.find('label').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
  })

  it('the thumb follows a drag, past the touch slop, and settles to the closer end without a second toggle', async () => {
    const { wrapper, track, thumb } = setup()
    track.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, pointerId: 1, button: 0, bubbles: true }))
    track.dispatchEvent(new PointerEvent('pointermove', { clientX: 105, pointerId: 1, bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(thumb.style.transform).toContain('translateX(calc(0px')
    track.dispatchEvent(new PointerEvent('pointermove', { clientX: 112, pointerId: 1, bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(thumb.style.transform).toContain('translateX(calc(12px')
    expect(thumb.style.transform).toContain(`scale(${28 / 24})`)
    track.dispatchEvent(new PointerEvent('pointerup', { clientX: 112, pointerId: 1, bubbles: true }))
    track.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
    expect(thumb.style.transform).toContain('translateX(calc(18px')
  })

  it('released short of halfway, slowly, it goes back', async () => {
    const { wrapper, track } = setup()
    await drag(track, 12, { stepMs: 80, steps: 3 })
    // 12px is past halfway (9): on. Now from on, a slow 8px drag back (to 10) stays on
    await drag(track, -8, { stepMs: 80, steps: 3 })
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
  })

  it('a fling decides even short of halfway', async () => {
    const { wrapper, track } = setup(true)
    await drag(track, -9, { stepMs: 16, steps: 3, holdMs: 0 })
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  it('right to left, dragging toward the left turns it on', async () => {
    document.documentElement.setAttribute('dir', 'rtl')
    const { wrapper, track } = setup()
    await drag(track, -15)
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
  })

  it('toggles with Enter as well as Space, once per press', async () => {
    const w = mount(MSwitch, { props: { modelValue: false } })
    const input = w.find('input')
    await input.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('update:modelValue')).toEqual([[true]])
    await input.trigger('keydown', { key: 'Enter', repeat: true })
    expect(w.emitted('update:modelValue')).toHaveLength(1)
    await w.setProps({ disabled: true })
    await input.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('update:modelValue')).toHaveLength(1)
  })
})
