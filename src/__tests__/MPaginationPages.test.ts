import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MPagination from '../components/MPagination.vue'

const labels = (w: ReturnType<typeof mount>) =>
  w.findAll('li').map((li) => li.text()).filter((t) => t && !/chevron|first_page|last_page/.test(t))

describe('MPagination pages variant', () => {
  const props = (page: number, extra = {}) => ({ page, perPage: 10, total: 200, variant: 'pages' as const, ...extra })

  it('shows first, last, a window around the current page and gaps', () => {
    expect(labels(mount(MPagination, { props: props(1) }))).toEqual(['1', '2', '3', '4', '5', '…', '20'])
    expect(labels(mount(MPagination, { props: props(10) }))).toEqual(['1', '…', '9', '10', '11', '…', '20'])
    expect(labels(mount(MPagination, { props: props(20) }))).toEqual(['1', '…', '16', '17', '18', '19', '20'])
  })

  it('never hides a single page behind a gap', () => {
    expect(labels(mount(MPagination, { props: props(4) }))).toEqual(['1', '2', '3', '4', '5', '…', '20'])
    expect(labels(mount(MPagination, { props: props(17) }))).toEqual(['1', '…', '16', '17', '18', '19', '20'])
  })

  it('lists every page when they fit, and widens with siblings', () => {
    expect(labels(mount(MPagination, { props: { ...props(2), total: 50 } }))).toEqual(['1', '2', '3', '4', '5'])
    expect(labels(mount(MPagination, { props: props(10, { siblings: 2 }) }))).toEqual(['1', '…', '8', '9', '10', '11', '12', '…', '20'])
  })

  it('marks the current page and emits the clicked one', async () => {
    const w = mount(MPagination, { props: props(10) })
    const current = w.find('[aria-current="page"]')
    expect(current.text()).toBe('10')
    await w.findAll('button').find((b) => b.text() === '11')!.trigger('click')
    expect(w.emitted('update:page')).toEqual([[11]])
    expect(w.find('nav').attributes('aria-label')).toBe('Pagination')
  })

  it('first/last buttons, also in the simple variant', async () => {
    const w = mount(MPagination, { props: { page: 3, perPage: 10, total: 100, showFirstLast: true } })
    const buttons = w.findAll('button')
    expect(buttons.map((b) => b.attributes('aria-label'))).toEqual(['First page', 'Previous page', 'Next page', 'Last page'])
    await buttons[3]!.trigger('click')
    expect(w.emitted('update:page')).toEqual([[10]])
  })
})
