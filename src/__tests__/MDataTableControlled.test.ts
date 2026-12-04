import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MDataTable from '../components/MDataTable.vue'

const columns = [
  { key: 'name', label: 'Name', sortable: true },
  { key: 'age', label: 'Age', sortable: true },
]
const rows = [
  { org: 'a', id: 1, name: 'Carla', age: 30 },
  { org: 'a', id: 2, name: 'Ana', age: 41 },
  { org: 'b', id: 1, name: 'Bruno', age: 25 },
]
const names = (w: ReturnType<typeof mount>) => w.findAll('tbody tr').map((tr) => tr.find('td').text()).filter(Boolean)
const header = (w: ReturnType<typeof mount>, label: string) => w.findAll('th').find((th) => th.text().includes(label))!

describe('MDataTable controlled state', () => {
  it('v-model:sort: the prop drives the order, header clicks emit the next sort', async () => {
    const w = mount(MDataTable, { props: { columns, rows, rowKey: (r: any) => `${r.org}-${r.id}`, sort: { key: 'age', dir: 'desc' } } })
    expect(names(w)).toEqual(['Ana', 'Carla', 'Bruno'])
    await header(w, 'Name').trigger('click')
    expect(w.emitted('update:sort')).toEqual([[{ key: 'name', dir: 'asc' }]])
    // Still controlled: nothing changes until the parent passes the new sort
    expect(names(w)).toEqual(['Ana', 'Carla', 'Bruno'])
    await w.setProps({ sort: { key: 'name', dir: 'asc' } })
    expect(names(w)).toEqual(['Ana', 'Bruno', 'Carla'])
  })

  it('without the prop it sorts by itself and still emits', async () => {
    const w = mount(MDataTable, { props: { columns, rows, rowKey: (r: any) => `${r.org}-${r.id}` } })
    await header(w, 'Age').trigger('click')
    expect(names(w)).toEqual(['Bruno', 'Carla', 'Ana'])
    expect(w.emitted('update:sort')?.[0]).toEqual([{ key: 'age', dir: 'asc' }])
  })

  it('hiddenColumns hides columns; rowClass and caption render', () => {
    const w = mount(MDataTable, {
      props: { columns, rows, rowKey: (r: any) => `${r.org}-${r.id}`, hiddenColumns: ['age'], caption: 'Team members', rowClass: (r: any) => (r.age > 40 ? 'senior' : '') },
    })
    expect(w.findAll('th').some((th) => th.text().includes('Age'))).toBe(false)
    expect(w.find('caption').text()).toBe('Team members')
    expect(w.findAll('tbody tr.senior')).toHaveLength(1)
  })

  it('v-model:expanded with a function rowKey', async () => {
    const w = mount(MDataTable, {
      props: { columns, rows, rowKey: (r: any) => `${r.org}-${r.id}`, expandable: true, expanded: ['b-1'] },
      slots: { 'row-expand': '<p class="detail">detail</p>' },
    })
    expect(w.findAll('.dt-expand-open')).toHaveLength(1)
    await w.findAll('tbody button')[0]!.trigger('click')
    expect(w.emitted('update:expanded')).toEqual([[['b-1', 'a-1']]])
  })
})

describe('MDataTable column hidden', () => {
  it('starts hidden and the column menu can show it again', async () => {
    const w = mount(MDataTable, {
      props: { columns: [{ key: 'name', label: 'Name' }, { key: 'age', label: 'Age', hidden: true }], rows: [{ id: 1, name: 'A', age: 3 }], columnToggle: true },
    })
    expect(w.findAll('th').some((th) => th.text().includes('Age'))).toBe(false)
    const { vm } = w as any
    vm.$.setupState.toggleColumn('age')
    await w.vm.$nextTick()
    expect(w.findAll('th').some((th) => th.text().includes('Age'))).toBe(true)
    expect(w.emitted('update:hiddenColumns')).toEqual([[[]]])
  })
})
