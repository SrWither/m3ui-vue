import { describe, it, expect } from 'vitest'
import { formatMessage } from '../composables/useLocale'

describe('formatMessage', () => {
  it('fills simple placeholders and leaves unknown ones', () => {
    expect(formatMessage('{from}–{to} of {total}', { from: 1, to: 10, total: 25 })).toBe('1–10 of 25')
    expect(formatMessage('Hi {name}', {})).toBe('Hi {name}')
  })

  it('picks the plural form for the language', () => {
    const pl = '{count, plural, one {# plik} few {# pliki} many {# plików} other {# pliku}}'
    expect([1, 2, 5, 22, 25, 1.5].map((n) => formatMessage(pl, { count: n }, 'pl'))).toEqual(['1 plik', '2 pliki', '5 plików', '22 pliki', '25 plików', '1,5 pliku'])
    expect(formatMessage('{n, plural, =0 {none} one {one night} other {# nights}}', { n: 0 })).toBe('none')
    expect(formatMessage('{n, plural, one {# night} other {# nights}}', { n: '3' })).toBe('3 nights')
  })

  it('fills placeholders inside a plural form', () => {
    expect(formatMessage('{count, plural, one {# reply to {name}} other {# replies to {name}}}', { count: 2, name: 'Ana' })).toBe('2 replies to Ana')
  })
})
