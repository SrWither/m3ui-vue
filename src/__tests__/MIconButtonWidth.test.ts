import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MIconButton from '../components/MIconButton.vue'

const dims = (props: Record<string, unknown>) => {
  const s = mount(MIconButton, { props: { icon: 'add', label: 'Add', ...props } }).attributes('style') ?? ''
  return [s.match(/width: (\d+)px/)?.[1], s.match(/height: (\d+)px/)?.[1]]
}

describe('MIconButton width option', () => {
  it('narrow and wide change only the width, per tier tokens', () => {
    expect(dims({})).toEqual(['40', '40'])
    expect(dims({ width: 'narrow' })).toEqual(['32', '40'])
    expect(dims({ width: 'wide' })).toEqual(['52', '40'])
    expect(dims({ size: 'xs', width: 'wide' })).toEqual(['40', '32'])
    expect(dims({ size: 'md', width: 'narrow' })).toEqual(['48', '56'])
    expect(dims({ size: 'xl', width: 'wide' })).toEqual(['184', '136'])
  })
  it('a numeric size stays square', () => {
    expect(dims({ size: 44, width: 'wide' })).toEqual(['44', '44'])
  })
})
