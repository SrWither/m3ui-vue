import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import MDataTable, { type DataTableColumn } from '../components/MDataTable.vue'

const rows = [{ id: 1, name: 'Ana', status: 'paid' }]

describe('MDataTable', () => {
  it("draws a cell with the column's render, as text or VNodes", () => {
    const columns: DataTableColumn[] = [
      { key: 'name', label: 'Name', render: (v) => String(v).toUpperCase() },
      { key: 'status', label: 'Status', render: (v, row) => h('b', { class: 'badge' }, `${v} #${row.id}`) },
    ]
    const w = mount(MDataTable, { props: { columns, rows } })
    const cells = w.findAll('tbody td')
    expect(cells[0]!.text()).toBe('ANA')
    expect(cells[1]!.find('b.badge').text()).toBe('paid #1')
  })

  it('a cell slot still wins over render', () => {
    const columns: DataTableColumn[] = [{ key: 'name', label: 'Name', render: () => 'from render' }]
    const w = mount(MDataTable, { props: { columns, rows }, slots: { 'cell-name': '<i>from slot</i>' } })
    expect(w.find('tbody td').text()).toBe('from slot')
  })
})
