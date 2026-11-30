import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import MButton from '../components/MButton.vue'
import MIconButton from '../components/MIconButton.vue'
import MFab from '../components/MFab.vue'
import MCard from '../components/MCard.vue'
import MChip from '../components/MChip.vue'
import MCheckbox from '../components/MCheckbox.vue'
import MRadio from '../components/MRadio.vue'
import MSwitch from '../components/MSwitch.vue'
import MToggleButton from '../components/MToggleButton.vue'
import MSegmentedButton from '../components/MSegmentedButton.vue'
import MMenuItem from '../components/MMenuItem.vue'
import MListItem from '../components/MListItem.vue'
import MTimeScroll from '../components/MTimeScroll.vue'

// StateLayerTokens: hover 8%, focus 10%, pressed 10% (pressed was 12% before 1.10)
describe('state layer opacities', () => {
  const cases: [string, () => string][] = [
    ['MButton', () => mount(MButton, { slots: { default: 'Go' } }).html()],
    ['MIconButton', () => mount(MIconButton, { props: { icon: 'add', label: 'Add' } }).html()],
    ['MFab', () => mount(MFab, { props: { icon: 'add' } }).html()],
    ['MCard', () => mount(MCard, { props: { clickable: true }, slots: { default: 'Card' } }).html()],
    ['MChip', () => mount(MChip, { props: { clickable: true }, slots: { default: 'Chip' } }).html()],
    ['MToggleButton', () => mount(MToggleButton, { props: { modelValue: false }, slots: { default: 'Bold' } }).html()],
    ['MSegmentedButton', () => mount(MSegmentedButton, { props: { modelValue: 'a', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] } }).html()],
    ['MMenuItem (selectable)', () => mount(MMenuItem, { props: { selected: false }, slots: { default: 'Grid' } }).html()],
    ['MTimeScroll', () => mount(MTimeScroll, { props: { modelValue: '10:30' } }).html()],
  ]

  it.each(cases)('%s: 10% on keyboard focus and press', (_, html) => {
    const out = html()
    expect(out).toContain('focus-visible:before:opacity-[0.1]')
    expect(out).toContain('active:before:opacity-[0.1]')
    expect(out).not.toContain('opacity-[0.12]')
  })

  it.each([
    ['MCheckbox', () => mount(MCheckbox, { props: { modelValue: false, label: 'A' } }).html()],
    ['MRadio', () => mount(MRadio, { props: { modelValue: 'a', value: 'b', label: 'B' } }).html()],
    ['MSwitch', () => mount(MSwitch, { props: { modelValue: false, label: 'A' } }).html()],
  ])('%s: 10% on keyboard focus and press', (_, html) => {
    const out = html()
    expect(out).toContain('peer-focus-visible:opacity-[0.1]')
    expect(out).toContain('group-active:opacity-[0.1]')
    expect(out).not.toContain('opacity-[0.12]')
  })

  it('MMenuItem: a plain item is tinted 8% hovered, 10% focused or pressed', () => {
    const out = mount(MMenuItem, { slots: { default: 'Edit' } }).html()
    expect(out).toContain('hover:bg-on-surface/8 focus-visible:bg-on-surface/10 active:bg-on-surface/10')
  })

  it('MListItem: 10% while focused from the keyboard', async () => {
    const w = mount({ render: () => h(MListItem, { title: 'Row', clickable: true }) }, { attachTo: document.body })
    const row = w.find('[tabindex]').element as HTMLElement
    const layer = () => (row.querySelector('[aria-hidden="true"][style*="opacity"]') as HTMLElement | null)?.style.opacity
    row.matches = ((sel: string) => sel === ':focus-visible') as typeof row.matches
    row.dispatchEvent(new FocusEvent('focus'))
    await nextTick()
    expect(layer()).toBe('0.1')
    w.unmount()
  })
})
