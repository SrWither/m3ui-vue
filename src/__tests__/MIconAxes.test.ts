import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MIcon from '../components/MIcon.vue'

// Quotes normalized: browsers serialize the axis tags with double quotes, happy-dom keeps the single ones
const fvs = (props: Record<string, unknown>) =>
  (mount(MIcon, { props: { name: 'home', ...props } }).element as HTMLElement).style.fontVariationSettings.replace(/'/g, '"')

describe('MIcon font axes', () => {
  it('sets only the axes given', () => {
    expect(fvs({})).toBe('')
    expect(fvs({ filled: true })).toBe(`"FILL" 1`)
    expect(fvs({ weight: 300, grade: -25, opticalSize: 20 })).toBe(`"wght" 300, "GRAD" -25, "opsz" 20`)
    expect(fvs({ filled: true, weight: 600 })).toBe(`"FILL" 1, "wght" 600`)
  })
})
