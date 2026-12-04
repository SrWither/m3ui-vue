import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import MHotkeys from '../components/MHotkeys.vue'

const press = (key: string, init: KeyboardEventInit = {}, target: EventTarget = document) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))

describe('MHotkeys sequences', () => {
  afterEach(() => vi.useRealTimers())

  it('fires g n only when n follows g, and n alone keeps its own binding', () => {
    const inbox = vi.fn(), compose = vi.fn(), next = vi.fn()
    const w = mount(MHotkeys, { props: { bindings: [
      { keys: 'g i', label: 'Inbox', handler: inbox },
      { keys: 'g n', label: 'New', handler: compose },
      { keys: 'n', label: 'Next', handler: next },
    ] } })
    press('g'); press('n')
    expect(compose).toHaveBeenCalledTimes(1)
    expect(next).not.toHaveBeenCalled()
    press('n')
    expect(next).toHaveBeenCalledTimes(1)
    press('g'); press('x'); press('i')
    expect(inbox).not.toHaveBeenCalled()
    w.unmount()
  })

  it('times out after a second and ignores modifier presses between steps', () => {
    vi.useFakeTimers()
    const help = vi.fn(), go = vi.fn()
    const w = mount(MHotkeys, { props: { bindings: [
      { keys: 'g shift+/', label: 'Help', handler: help },
      { keys: 'g h', label: 'Home', handler: go },
    ] } })
    press('g'); press('Shift', { shiftKey: true }); press('?', { shiftKey: true })
    // '?' is not '/', so shift+/ only matches with key '/'
    press('g'); press('Shift', { shiftKey: true }); press('/', { shiftKey: true })
    expect(help).toHaveBeenCalledTimes(1)
    press('g'); vi.advanceTimersByTime(1500); press('h')
    expect(go).not.toHaveBeenCalled()
    w.unmount()
  })

  it('skips plain-key sequences while typing in a field, and shows each step', () => {
    const fn = vi.fn()
    const w = mount(MHotkeys, { props: { showOverlay: true, bindings: [{ keys: 'g n', label: 'New', handler: fn }, { keys: 'mod + k', label: 'Search', handler: vi.fn() }] }, attachTo: document.body })
    const input = document.createElement('input'); document.body.appendChild(input)
    press('g', {}, input); press('n', {}, input)
    expect(fn).not.toHaveBeenCalled()
    expect(w.findAll('kbd').map((k) => k.text())).toEqual(['g', 'n', 'Ctrl', 'k'])
    w.unmount(); input.remove()
  })
})
