import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MDataTable from '../components/MDataTable.vue'
import MTable from '../components/MTable.vue'

const columns = [{ key: 'name', label: 'Name' }]
const rows = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Luis' }]

describe.each([
  ['MDataTable', MDataTable],
  ['MTable', MTable],
] as const)('%s checkboxes="hover"', (_, Table) => {
  const cells = (w: ReturnType<typeof mount>) =>
    w.findAll('tr').map((tr) => tr.find('th, td').classes().includes('opacity-0'))

  it('hides the checkboxes until a row is hovered or focused, and shows them without hover', () => {
    const w = mount(Table as never, { props: { columns, rows, selectable: true, checkboxes: 'hover', modelValue: [] } })
    expect(cells(w)).toEqual([true, true, true])
    const cls = w.find('tbody td').classes()
    expect(cls).toContain('group-hover/row:opacity-100')
    expect(cls).toContain('focus-within:opacity-100')
    expect(cls).toContain('[@media(hover:none)]:opacity-100')
    expect(w.find('tbody tr').classes()).toContain('group/row')
  })

  it('shows them all once anything is selected', () => {
    const w = mount(Table as never, { props: { columns, rows, selectable: true, checkboxes: 'hover', modelValue: [rows[0]] } })
    expect(cells(w)).toEqual([false, false, false])
  })

  it('always shows them by default', () => {
    const w = mount(Table as never, { props: { columns, rows, selectable: true, modelValue: [] } })
    expect(cells(w)).toEqual([false, false, false])
  })
})
