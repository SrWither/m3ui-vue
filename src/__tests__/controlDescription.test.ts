import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MCheckbox from '../components/MCheckbox.vue'
import MSwitch from '../components/MSwitch.vue'
import MRadio from '../components/MRadio.vue'
import MRadioGroup from '../components/MRadioGroup.vue'

describe('description on selection controls', () => {
  for (const [name, C, props] of [
    ['MCheckbox', MCheckbox, { modelValue: false }],
    ['MSwitch', MSwitch, { modelValue: false }],
    ['MRadio', MRadio, { modelValue: null, value: 'a' }],
  ] as const) {
    it(`${name} shows it and links it to the input`, () => {
      const w = mount(C as any, { props: { ...props, label: 'Wi-Fi', description: 'Connect automatically' } })
      const input = w.find('input')
      const ids = (input.attributes('aria-describedby') ?? '').split(' ')
      const desc = w.findAll('span').find((s) => s.text() === 'Connect automatically')!
      expect(desc.exists()).toBe(true)
      expect(ids).toContain(desc.attributes('id'))
    })
    it(`${name} without it adds no describedby`, () => {
      const w = mount(C as any, { props: { ...props, label: 'Wi-Fi' } })
      expect(w.find('input').attributes('aria-describedby')).toBeUndefined()
    })
  }

  it('MRadioGroup passes option descriptions', () => {
    const w = mount(MRadioGroup, {
      props: { modelValue: 'a', options: [{ label: 'Standard', value: 'a', description: '3–5 days' }, { label: 'Express', value: 'b' }] },
    })
    expect(w.text()).toContain('3–5 days')
  })
})
