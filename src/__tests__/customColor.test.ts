import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MButton from '../components/MButton.vue'
import MChip from '../components/MChip.vue'

describe('custom colors accept any CSS color', () => {
  it('MChip mixes its background from the color instead of appending a hex alpha', () => {
    for (const tone of ['#e91e63', 'rgb(10 20 30)', 'teal', 'var(--brand)']) {
      const w = mount(MChip, { props: { tone, label: 'x' } })
      const style = w.attributes('style') ?? ''
      expect(style).toContain(`--chip-bg: color-mix(in srgb, ${tone} 13%, transparent)`)
      expect(style).not.toMatch(/22;|22"/)
    }
  })

  it('MButton container mixes from the color; on-color follows contrast for hex', () => {
    const dark = mount(MButton, { props: { color: '#0d47a1' }, slots: { default: 'Go' } })
    expect(dark.attributes('style')).toContain('--color-primary-container: color-mix(in srgb, #0d47a1 20%, transparent)')
    expect(dark.attributes('style')).toContain('--color-on-primary: #ffffff')
    const light = mount(MButton, { props: { color: '#ffeb3b' }, slots: { default: 'Go' } })
    expect(light.attributes('style')).toContain('--color-on-primary: #000000')
    const v = mount(MButton, { props: { color: 'var(--brand)' }, slots: { default: 'Go' } })
    expect(v.attributes('style')).toContain('--color-primary-container: color-mix(in srgb, var(--brand) 20%, transparent)')
    // tonal draws with the secondary container
    expect(v.attributes('style')).toContain('--color-secondary-container: color-mix(in srgb, var(--brand) 20%, transparent)')
  })
})
