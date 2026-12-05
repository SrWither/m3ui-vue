import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MCheckbox from '../components/MCheckbox.vue'
import MRadio from '../components/MRadio.vue'
import MChip from '../components/MChip.vue'
import MButtonGroup from '../components/MButtonGroup.vue'
import MSegmentedButton from '../components/MSegmentedButton.vue'
import MTextField from '../components/MTextField.vue'

// M3's 48dp minimum touch target: an ::after box on touch screens, on an element nothing clips
const target = 'pointer-coarse:after:min-h-12'
const clipped = (el: Element | null): boolean => !!el && (el.classList.contains('overflow-hidden') || clipped(el.parentElement))

describe('touch targets', () => {
  it('checkboxes, radios, chips and button group segments get a 48px box on touch screens', () => {
    const hosts = [
      mount(MCheckbox, { props: { modelValue: false, label: 'A' } }).find(`.${CSS.escape(target)}`),
      mount(MRadio, { props: { modelValue: '', value: 'a', label: 'A' } }).find(`.${CSS.escape(target)}`),
      mount(MChip, { props: { type: 'filter' }, slots: { default: 'A' } }).find(`button.${CSS.escape(target)}`),
      mount(MChip, { props: { clickable: true }, slots: { default: 'A' } }).find(`button.${CSS.escape(target)}`),
      mount(MButtonGroup, { props: { modelValue: 'a', options: [{ value: 'a', label: 'A' }] } }).find(`button.${CSS.escape(target)}`),
      mount(MSegmentedButton, { props: { modelValue: 'a', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] } }).find(`button.${CSS.escape(target)}`),
    ]
    for (const h of hosts) {
      expect(h.exists()).toBe(true)
      expect(clipped(h.element)).toBe(false)
    }
  })
})

describe('MTextField density', () => {
  it('is 56px by default and 48px / 40px when comfortable / compact', () => {
    const cls = (density?: string) => mount(MTextField, { props: { modelValue: '', label: 'L', density } as any }).find('input').classes()
    expect(cls()).toContain('h-14')
    expect(cls('comfortable')).toContain('h-12')
    expect(cls('compact')).toContain('h-10')
    const label = mount(MTextField, { props: { modelValue: '', label: 'L', density: 'compact' } }).find('label').classes()
    expect(label).toContain('peer-focus:top-0.5')
  })
})
