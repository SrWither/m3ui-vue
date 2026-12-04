import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import MLink from '../components/MLink.vue'

describe('MLink', () => {
  it('external URLs open in a new tab with noopener, the icon and a screen-reader note', () => {
    const w = mount(MLink, { props: { href: 'https://example.org/docs' }, slots: { default: 'Docs' } })
    const a = w.find('a')
    expect(a.attributes()).toMatchObject({ href: 'https://example.org/docs', target: '_blank', rel: 'noopener noreferrer' })
    expect(w.text()).toContain('open_in_new')
    expect(w.find('.sr-only').text()).toBe('(opens in a new tab)')
  })

  it('same-site links stay in the tab, without icon; newTab opts in', () => {
    const w = mount(MLink, { props: { href: '/pricing' }, slots: { default: 'Pricing' } })
    expect(w.find('a').attributes('target')).toBeUndefined()
    expect(w.find('.material-symbols-outlined').exists()).toBe(false)
    const n = mount(MLink, { props: { href: '/report.pdf', newTab: true } })
    expect(n.find('a').attributes()).toMatchObject({ target: '_blank', rel: 'noopener' })
    expect(n.find('.sr-only').exists()).toBe(true)
  })

  it('download gets its attribute and icon', () => {
    const w = mount(MLink, { props: { href: '/r.csv', download: 'report.csv' } })
    expect(w.find('a').attributes('download')).toBe('report.csv')
    expect(w.text()).toContain('download')
  })

  it('disabled: no href, out of tab order, click not emitted', async () => {
    const w = mount(MLink, { props: { href: '/x', disabled: true }, slots: { default: 'X' } })
    const a = w.find('a')
    expect(a.attributes('href')).toBeUndefined()
    expect(a.attributes()).toMatchObject({ 'aria-disabled': 'true', tabindex: '-1', role: 'link' })
    await a.trigger('click')
    expect(w.emitted('click')).toBeUndefined()
  })

  it('to renders a RouterLink when the app has one, a plain a otherwise', () => {
    const RouterLink = defineComponent({ props: ['to', 'replace', 'target'], setup: (p, { slots }) => () => h('a', { href: `#${p.to}`, 'data-router': '' }, slots.default?.()) })
    const w = mount(MLink, { props: { to: '/about' }, slots: { default: 'About' }, global: { components: { RouterLink } } })
    expect(w.find('a[data-router]').attributes('href')).toBe('#/about')
    const plain = mount(MLink, { props: { to: '/about' } })
    expect(plain.find('a').attributes('href')).toBe('/about')
  })
})
