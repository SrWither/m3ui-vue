import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import MMenuBar, { type MenuBarMenu } from '../components/MMenuBar.vue'

const save = vi.fn()
const menus: MenuBarMenu[] = [
  { label: 'File', items: [{ label: 'New', shortcut: 'Ctrl+N', id: 'new' }, { divider: true }, { label: 'Save', onSelect: save }, { label: 'Recent', children: [{ label: 'a.txt' }] }] },
  { label: 'Edit', items: [{ label: 'Undo' }, { label: 'Wrap lines', checked: true }] },
  { label: 'Help', disabled: true, items: [{ label: 'About' }] },
  { label: 'View', items: [{ label: 'Zoom in' }] },
]

let w: VueWrapper | null = null
afterEach(() => { w?.unmount(); w = null; document.body.innerHTML = '' })

const titles = () => w!.findAll<HTMLButtonElement>('[role="menubar"] > * button')
const panelText = () => [...document.body.querySelectorAll('.fixed')].map((p) => p.textContent).join('|')

describe('MMenuBar', () => {
  it('renders a title per menu, one tab stop, the disabled one disabled', () => {
    w = mount(MMenuBar, { props: { menus }, attachTo: document.body })
    expect(titles().map((t) => t.text())).toEqual(['File', 'Edit', 'Help', 'View'])
    expect(titles().map((t) => t.attributes('tabindex'))).toEqual(['0', '-1', '-1', '-1'])
    expect(titles()[2]!.attributes('disabled')).toBeDefined()
  })

  it('opens on click; with one open, hovering another title switches to it', async () => {
    w = mount(MMenuBar, { props: { menus }, attachTo: document.body })
    await titles()[0]!.trigger('click')
    await flushPromises()
    expect(panelText()).toContain('New')
    expect(titles()[0]!.attributes('aria-expanded')).toBe('true')
    await titles()[1]!.trigger('pointerenter')
    await flushPromises()
    expect(titles()[1]!.attributes('aria-expanded')).toBe('true')
    expect(titles()[0]!.attributes('aria-expanded')).toBe('false')
  })

  it('hover alone opens nothing', async () => {
    w = mount(MMenuBar, { props: { menus }, attachTo: document.body })
    await titles()[1]!.trigger('pointerenter')
    await flushPromises()
    expect(titles().some((t) => t.attributes('aria-expanded') === 'true')).toBe(false)
  })

  it('←/→ on the titles move the focus, skipping disabled menus', async () => {
    w = mount(MMenuBar, { props: { menus }, attachTo: document.body })
    titles()[1]!.element.focus()
    await titles()[1]!.trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(titles()[3]!.element)
    await titles()[3]!.trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(titles()[0]!.element)
  })

  it('→ inside an open menu opens the next one', async () => {
    w = mount(MMenuBar, { props: { menus }, attachTo: document.body })
    await titles()[1]!.trigger('click')
    await flushPromises()
    ;(document.body.querySelector('.fixed button') as HTMLElement).focus()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await flushPromises()
    expect(titles()[3]!.attributes('aria-expanded')).toBe('true')
  })

  it('choosing an item calls its onSelect and emits select with its menu', async () => {
    w = mount(MMenuBar, { props: { menus }, attachTo: document.body })
    await titles()[0]!.trigger('click')
    await flushPromises()
    const save = [...document.body.querySelectorAll<HTMLElement>('.fixed button')].find((b) => b.textContent?.includes('Save'))!
    save.click()
    await flushPromises()
    expect(menus[0]!.items[2]!.onSelect).toHaveBeenCalled()
    expect(w.emitted('select')?.[0]?.[1]).toBe(0)
    expect((w.emitted('select')?.[0]?.[0] as { label: string }).label).toBe('Save')
  })
  it('an icon title shows the icon, with the label as its accessible name', () => {
    const w = mount(MMenuBar, { props: { menus: [{ label: 'Application menu', icon: 'menu', items: [{ label: 'Open' }] }] } })
    const b = w.find('[role="menuitem"]')
    expect(b.attributes('aria-label')).toBe('Application menu')
    expect(b.text()).toBe('menu')
  })
})
