import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MDataTable from '../components/MDataTable.vue'
import MTable from '../components/MTable.vue'
import MJsonViewer from '../components/MJsonViewer.vue'
import { M3_LOCALE_KEY, defaultLocale } from '../composables/useLocale'
import { countLabel } from '../composables/_countLabel'
import { esLocale, deLocale, plLocale, jaLocale, arLocale, ptLocale } from '../locales'

// Count labels (selected rows, total records, JSON sizes) used to append an English "s" to a bare locale word:
// "3 selecteds", "3 seleccionadoss", "3 Datensatzs", "3 件s". They're templates resolved with plural rules now.
const columns = [{ key: 'name', label: 'Name' }]
const rows = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Bruno' }, { id: 3, name: 'Carla' }]
const withLocale = (locale?: object) => (locale ? { provide: { [M3_LOCALE_KEY as symbol]: locale } } : undefined)
const stubs = { transition: false }

describe('count labels', () => {
  it('MDataTable: selected badge and records footer follow the locale grammar', () => {
    const cases: [object | undefined, string, string, string][] = [
      [undefined, '2 selected', '3 records', '1 record'],
      [esLocale, '2 seleccionados', '3 registros', '1 registro'],
      [deLocale, '2 ausgewählt', '3 Datensätze', '1 Datensatz'],
      [jaLocale, '2件選択中', '3件', '1件'],
    ]
    for (const [locale, sel, many, one] of cases) {
      const w = mount(MDataTable, { props: { columns, rows, rowKey: 'id', selectable: true, modelValue: rows.slice(0, 2) }, global: { ...withLocale(locale), stubs } })
      expect(w.text()).toContain(sel)
      expect(w.text()).toContain(many)
      expect(w.text()).not.toMatch(/selecteds|seleccionadoss|ausgewählts|件s/)
      const single = mount(MDataTable, { props: { columns, rows: rows.slice(0, 1), rowKey: 'id' }, global: withLocale(locale) })
      expect(single.text()).toContain(one)
    }
  })

  it('MTable: selected badge', () => {
    const w = mount(MTable, { props: { columns, rows, selectable: true, modelValue: rows.slice(0, 1) }, global: { ...withLocale(esLocale), stubs } })
    expect(w.text()).toContain('1 seleccionado')
    expect(w.text()).not.toContain('seleccionados')
  })

  it('MJsonViewer: collapsed sizes are singular for one', () => {
    const w = mount(MJsonViewer, { props: { data: { list: [1], obj: { a: 1, b: 2 } }, expandDepth: 1 } })
    expect(w.text()).toContain('1 element')
    expect(w.text()).not.toContain('1 elements')
    expect(w.text()).toContain('2 fields')
  })

  it('Portuguese, Polish and Arabic pick their plural forms', () => {
    expect(countLabel(ptLocale.recordCount, 0, 'pt')).toBe('0 registros')
    expect(countLabel(ptLocale.recordCount, 1, 'pt')).toBe('1 registro')
    expect(countLabel(plLocale.recordCount, 1, 'pl')).toBe('1 rekord')
    expect(countLabel(plLocale.recordCount, 22, 'pl')).toBe('22 rekordy')
    expect(countLabel(plLocale.recordCount, 12, 'pl')).toBe('12 rekordów')
    expect(countLabel(plLocale.recordCount, 3, 'pl')).toBe('3 rekordy')
    expect(countLabel(plLocale.recordCount, 5, 'pl')).toBe('5 rekordów')
    expect(countLabel(arLocale.recordCount, 2, 'ar')).toBe('سجلان')
    expect(countLabel(arLocale.recordCount, 5, 'ar')).toBe('5 سجلات')
  })

  it('a bare word (old overrides, selectedText/recordsText props) goes after the number with nothing added', () => {
    expect(countLabel('filas', 3)).toBe('3 filas')
    const w = mount(MDataTable, { props: { columns, rows, rowKey: 'id', recordsText: 'clientes' } })
    expect(w.text()).toContain('3 clientes')
    expect(countLabel(defaultLocale.selectedCount, 4, 'en')).toBe('4 selected')
  })
})
