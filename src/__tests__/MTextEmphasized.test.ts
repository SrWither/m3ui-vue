import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MText from '../components/MText.vue'

describe('MText emphasized variants', () => {
  it('applies the emphasized class and keeps the base variant tag', () => {
    const w = mount(MText, { props: { variant: 'headline-large-emphasized' }, slots: { default: 'Hi' } })
    expect(w.element.tagName).toBe('H1')
    expect(w.classes()).toContain('text-headline-large-emphasized')
    const l = mount(MText, { props: { variant: 'label-small-emphasized' }, slots: { default: 'x' } })
    expect(l.element.tagName).toBe('SPAN')
    expect(l.classes()).toContain('text-label-small-emphasized')
  })
})
