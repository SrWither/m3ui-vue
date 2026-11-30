import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, ref, withDirectives } from 'vue'
import { vRipple, type RippleValue } from '../directives/vRipple'
import MButton from '../components/MButton.vue'

function host(value: RippleValue | (() => RippleValue)) {
  return mount(defineComponent({
    setup() {
      return () => withDirectives(h('div', { class: 'host' }), [[vRipple, typeof value === 'function' ? value() : value]])
    },
  }))
}

function press(el: Element, button = 0) {
  el.dispatchEvent(new PointerEvent('pointerdown', { button, clientX: 10, clientY: 10, bubbles: true }))
}

describe('vRipple', () => {
  it('spawns a ripple inside a clipping layer on press', () => {
    const w = host(undefined)
    press(w.element)
    const layer = w.element.querySelector('.m3-ripple-layer')
    expect(layer).not.toBeNull()
    expect(layer!.querySelector('.m3-ripple')).not.toBeNull()
  })

  it('removes the layer when the animation ends', () => {
    const w = host(true)
    press(w.element)
    w.element.querySelector('.m3-ripple')!.dispatchEvent(new Event('animationend'))
    expect(w.element.querySelector('.m3-ripple-layer')).toBeNull()
  })

  it('makes a statically positioned host relative', () => {
    const w = mount(defineComponent({
      setup: () => () => withDirectives(h('div'), [[vRipple, true]]),
    }), { attachTo: document.body })
    press(w.element)
    expect((w.element as HTMLElement).style.position).toBe('relative')
    w.unmount()
  })

  it('does nothing when false or disabled', () => {
    for (const value of [false, { disabled: true }] as RippleValue[]) {
      const w = host(value)
      press(w.element)
      expect(w.element.querySelector('.m3-ripple')).toBeNull()
    }
  })

  it('ignores secondary buttons', () => {
    const w = host(true)
    press(w.element, 2)
    expect(w.element.querySelector('.m3-ripple')).toBeNull()
  })

  it('takes a color as a string or an option', () => {
    for (const value of ['rgb(255, 0, 0)', { color: 'rgb(255, 0, 0)' }] as RippleValue[]) {
      const w = host(value)
      press(w.element)
      expect((w.element.querySelector('.m3-ripple') as HTMLElement).style.background).toBe('rgb(255, 0, 0)')
    }
  })

  it('follows binding updates', async () => {
    const disabled = ref(true)
    const w = mount(defineComponent({
      setup() {
        return () => withDirectives(h('div'), [[vRipple, { disabled: disabled.value }]])
      },
    }))
    press(w.element)
    expect(w.element.querySelector('.m3-ripple')).toBeNull()
    disabled.value = false
    await w.vm.$nextTick()
    press(w.element)
    expect(w.element.querySelector('.m3-ripple')).not.toBeNull()
  })
})

describe('MButton ripple', () => {
  it('uses rippleColor and skips the ripple while loading', async () => {
    const w = mount(MButton, { props: { rippleColor: 'rgb(0, 0, 255)' }, slots: { default: 'Go' } })
    press(w.element)
    expect((w.element.querySelector('.m3-ripple') as HTMLElement).style.background).toBe('rgb(0, 0, 255)')
    await w.setProps({ loading: true })
    w.element.querySelectorAll('.m3-ripple-layer').forEach((l) => l.remove())
    press(w.element)
    expect(w.element.querySelector('.m3-ripple')).toBeNull()
  })
})

describe('vRipple options (1.10)', () => {
  it('skips a press on a control inside the host', () => {
    const w = mount(defineComponent({
      setup: () => () => withDirectives(h('div', { class: 'card' }, [h('button', { class: 'inner' }, 'x'), h('span', { class: 'text' }, 'y')]), [[vRipple, true]]),
    }))
    press(w.find('.inner').element)
    expect(w.element.querySelector('.m3-ripple')).toBeNull()
    press(w.find('.text').element)
    expect(w.element.querySelector('.m3-ripple')).not.toBeNull()
  })

  it('draws in another layer, from its center', () => {
    const layer = document.createElement('span')
    const w = mount(defineComponent({
      setup: () => () => withDirectives(h('label', { class: 'row' }), [[vRipple, { layer: () => layer, centered: true }]]),
    }))
    w.element.appendChild(layer)
    layer.getBoundingClientRect = () => ({ left: 100, top: 100, width: 40, height: 40, right: 140, bottom: 140, x: 100, y: 100, toJSON() {} }) as DOMRect
    press(w.element)
    const ripple = layer.querySelector('.m3-ripple') as HTMLElement
    // 80px wide (twice the layer), centered on the layer's own center whatever the pointer
    expect([ripple.style.width, ripple.style.left, ripple.style.top]).toEqual(['80px', '-20px', '-20px'])
  })

  it('is off app-wide with data-m3-ripple="off" (createM3UI({ ripple: false }))', () => {
    document.documentElement.dataset.m3Ripple = 'off'
    const w = host(true)
    press(w.element)
    expect(w.element.querySelector('.m3-ripple')).toBeNull()
    delete document.documentElement.dataset.m3Ripple
  })
})

describe('components that ripple', () => {
  it('chips, cards, list and menu items, segmented buttons and selection controls', async () => {
    const { default: MChip } = await import('../components/MChip.vue')
    const { default: MCard } = await import('../components/MCard.vue')
    const { default: MListItem } = await import('../components/MListItem.vue')
    const { default: MMenuItem } = await import('../components/MMenuItem.vue')
    const { default: MSegmentedButton } = await import('../components/MSegmentedButton.vue')
    const { default: MCheckbox } = await import('../components/MCheckbox.vue')
    const { default: MRadio } = await import('../components/MRadio.vue')
    const { default: MSwitch } = await import('../components/MSwitch.vue')
    const cases = [
      [mount(MChip, { props: { clickable: true }, slots: { default: 'Chip' } }), 'button'],
      [mount(MChip, { props: { type: 'filter' }, slots: { default: 'Chip' } }), 'button'],
      [mount(MCard, { props: { clickable: true }, slots: { default: 'Card' } }), '[role=button]'],
      [mount(MListItem, { props: { title: 'Row', clickable: true } }), '[tabindex]'],
      [mount(MMenuItem, { slots: { default: 'Edit' } }), 'button'],
      [mount(MSegmentedButton, { props: { modelValue: 'a', options: [{ value: 'a', label: 'A' }] } }), 'button'],
      [mount(MCheckbox, { props: { modelValue: false, label: 'A' } }), 'label'],
      [mount(MRadio, { props: { modelValue: 'a', value: 'b', label: 'B' } }), 'label'],
      [mount(MSwitch, { props: { modelValue: false, label: 'A' } }), 'label'],
    ] as const
    for (const [w, sel] of cases) {
      const target = w.element.matches?.(sel) ? w.element : w.element.querySelector(sel)!
      press(target)
      expect(w.element.querySelector('.m3-ripple'), sel).not.toBeNull()
    }
  })
})
