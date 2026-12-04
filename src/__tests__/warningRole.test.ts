import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MAlert from '../components/MAlert.vue'
import MChip from '../components/MChip.vue'
import MResult from '../components/MResult.vue'

describe('warning color role', () => {
  it('MAlert warning paints with the warning container, not tertiary', () => {
    const w = mount(MAlert, { props: { type: 'warning', title: 'Careful' } })
    expect(w.html()).toContain('bg-warning-container')
    expect(w.html()).not.toContain('tertiary')
  })
  it('MChip has a warning tone', () => {
    const w = mount(MChip, { props: { tone: 'warning', label: 'Pending' } })
    expect(w.classes()).toContain('bg-warning-container')
    expect(w.attributes('style') ?? '').not.toContain('--chip-bg')
  })
  it('MResult warning', () => {
    const w = mount(MResult, { props: { status: 'warning' } })
    expect(w.html()).toContain('bg-warning-container')
  })
})
