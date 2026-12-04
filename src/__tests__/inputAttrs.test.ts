import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MTextField from '../components/MTextField.vue'
import MNumberField from '../components/MNumberField.vue'
import MMaskField from '../components/MMaskField.vue'
import MTagInput from '../components/MTagInput.vue'
import MSelect from '../components/MSelect.vue'
import MAutocomplete from '../components/MAutocomplete.vue'
import MCheckbox from '../components/MCheckbox.vue'
import MSwitch from '../components/MSwitch.vue'
import MRadio from '../components/MRadio.vue'

const native = { inputmode: 'numeric', enterkeyhint: 'next', maxlength: '5', 'aria-label': 'Code' }

describe('field attrs reach the native control', () => {
  it('MTextField: native attrs on the input, class/style/data-* on the box', () => {
    const w = mount(MTextField, {
      props: { modelValue: '', label: 'Code' },
      attrs: { ...native, class: 'my-field', style: 'width: 10px', 'data-testid': 'code' },
    })
    const input = w.find('input')
    for (const [k, v] of Object.entries(native)) expect(input.attributes(k)).toBe(v)
    expect(w.classes()).toContain('my-field')
    expect(w.attributes('style')).toContain('width: 10px')
    expect(w.attributes('data-testid')).toBe('code')
    expect(input.attributes('data-testid')).toBeUndefined()
    expect(w.attributes('inputmode')).toBeUndefined()
  })

  it('MTextField: a consumer id becomes the input id and the label points at it', () => {
    const w = mount(MTextField, { props: { modelValue: '', label: 'Code' }, attrs: { id: 'code' } })
    expect(w.find('input').attributes('id')).toBe('code')
    expect(w.find('label').attributes('for')).toBe('code')
    expect(w.attributes('id')).toBeUndefined()
  })

  it('MTextField: merges a consumer aria-describedby with its hint', () => {
    const w = mount(MTextField, { props: { modelValue: '', label: 'Code', hint: 'Five digits' }, attrs: { 'aria-describedby': 'extra' } })
    const ids = w.find('input').attributes('aria-describedby')!.split(' ')
    expect(ids).toContain('extra')
    expect(ids).toHaveLength(2)
  })

  it('MTextField: textarea gets them too, and a placeholder prop', () => {
    const w = mount(MTextField, { props: { modelValue: '', label: 'Notes', multiline: true, placeholder: 'Write…' }, attrs: { maxlength: '10' } })
    expect(w.find('textarea').attributes('maxlength')).toBe('10')
    expect(w.find('textarea').attributes('placeholder')).toBe('Write…')
  })

  it('MTextField: native listeners fire from the input', async () => {
    let n = 0
    const w = mount(MTextField, { props: { modelValue: '', label: 'Code' }, attrs: { onKeydown: () => n++ } })
    await w.find('input').trigger('keydown', { key: 'a' })
    expect(n).toBe(1)
  })

  it('MNumberField: attrs and name on the input, localized stepper labels', () => {
    const w = mount(MNumberField, { props: { modelValue: 1, label: 'Qty', name: 'qty' }, attrs: { 'aria-label': 'Quantity' } })
    const input = w.find('input')
    expect(input.attributes('name')).toBe('qty')
    expect(input.attributes('aria-label')).toBe('Quantity')
    const labels = w.findAll('button').map((b) => b.attributes('aria-label'))
    expect(labels).toEqual(['Decrease', 'Increase'])
  })

  it('MMaskField and MTagInput', () => {
    const m = mount(MMaskField, { props: { modelValue: '', label: 'Card', mask: '#### ####' }, attrs: { autocomplete: 'cc-number' } })
    expect(m.find('input').attributes('autocomplete')).toBe('cc-number')
    const t = mount(MTagInput, { props: { modelValue: [], label: 'Tags' }, attrs: { 'aria-label': 'Tags', id: 'tags' } })
    expect(t.find('input').attributes('aria-label')).toBe('Tags')
    expect(t.find('input').attributes('id')).toBe('tags')
    expect(t.find('label').attributes('for')).toBe('tags')
  })

  it('MSelect: attrs on the combobox trigger', () => {
    const w = mount(MSelect, {
      props: { modelValue: null, label: 'Fruit', options: [{ label: 'Apple', value: 'a' }] },
      attrs: { 'aria-label': 'Fruit picker', id: 'fruit', class: 'w-40' },
    })
    const trigger = w.find('[role="combobox"]')
    expect(trigger.attributes('aria-label')).toBe('Fruit picker')
    expect(trigger.attributes('id')).toBe('fruit')
    expect(w.find('div').classes()).toContain('w-40')
  })

  it('MAutocomplete: attrs on the input', () => {
    const w = mount(MAutocomplete, {
      props: { modelValue: null, label: 'City', options: [{ label: 'Rome', value: 'r' }] },
      attrs: { enterkeyhint: 'search' },
    })
    expect(w.find('input').attributes('enterkeyhint')).toBe('search')
  })

  it('MCheckbox, MSwitch and MRadio: attrs on the native input', () => {
    const c = mount(MCheckbox, { props: { modelValue: false, label: 'A' }, attrs: { name: 'terms', class: 'mt-2' } })
    expect(c.find('input').attributes('name')).toBe('terms')
    expect(c.classes()).toContain('mt-2')
    const s = mount(MSwitch, { props: { modelValue: false }, attrs: { 'aria-label': 'Wifi' } })
    expect(s.find('input').attributes('aria-label')).toBe('Wifi')
    const r = mount(MRadio, { props: { modelValue: null, value: 'a', label: 'A' }, attrs: { id: 'opt-a' } })
    expect(r.find('input').attributes('id')).toBe('opt-a')
  })
})
