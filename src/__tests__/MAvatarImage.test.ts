import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MAvatar from '../components/MAvatar.vue'
import MListItem from '../components/MListItem.vue'

describe('MAvatar photo and icon', () => {
  it('shows the photo with the name as alt text', () => {
    const w = mount(MAvatar, { props: { name: 'Ada Lovelace', src: '/ada.jpg' } })
    const img = w.find('img')
    expect(img.attributes('src')).toBe('/ada.jpg')
    expect(img.attributes('alt')).toBe('Ada Lovelace')
    expect(w.text()).not.toContain('AL')
  })

  it('falls back to the initials when the photo fails, and retries a new src', async () => {
    const w = mount(MAvatar, { props: { name: 'Ada Lovelace', src: '/broken.jpg' } })
    await w.find('img').trigger('error')
    expect(w.find('img').exists()).toBe(false)
    expect(w.text()).toBe('AL')
    expect(w.attributes('role')).toBe('img')
    expect(w.attributes('aria-label')).toBe('Ada Lovelace')
    await w.setProps({ src: '/ada.jpg' })
    expect(w.find('img').exists()).toBe(true)
  })

  it('renders an icon instead of initials, and a custom slot', () => {
    const i = mount(MAvatar, { props: { icon: 'group' } })
    expect(i.text()).toContain('group')
    const s = mount(MAvatar, { slots: { default: '<svg class="custom" />' } })
    expect(s.find('.custom').exists()).toBe(true)
  })

  it('MListItem takes avatarSrc', () => {
    const w = mount(MListItem, { props: { headline: 'Ada', avatarSrc: '/ada.jpg', avatarName: 'Ada' } })
    expect(w.find('img').attributes('src')).toBe('/ada.jpg')
  })
})
