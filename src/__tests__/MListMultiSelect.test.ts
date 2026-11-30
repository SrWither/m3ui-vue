import { describe, it, expect, afterEach, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import MList from '../components/MList.vue'
import MListItem from '../components/MListItem.vue'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.useRealTimers()
})

function setup(listProps: Record<string, unknown> = {}) {
  const checked = ref<(string | number)[]>([])
  const mode = ref(false)
  const clicks: string[] = []
  wrapper = mount(defineComponent({
    setup: () => () =>
      h(MList, {
        multiSelect: true,
        checked: checked.value,
        'onUpdate:checked': (v: (string | number)[]) => { checked.value = v },
        'onUpdate:selectionMode': (v: boolean) => { mode.value = v },
        ...listProps,
      }, () => ['a', 'b', 'c', 'd'].map((v) =>
        h(MListItem, { key: v, value: v, title: v.toUpperCase(), avatarName: v, onClick: () => clicks.push(v) }))),
  }), { attachTo: document.body })
  const rows = () => [...wrapper!.element.querySelectorAll<HTMLElement>('[data-mli-value]')]
  // Vue drops an event bubbling to a listener attached at the same Date.now(), which fake timers freeze
  if (vi.isFakeTimers()) vi.advanceTimersByTime(10)
  return { checked, mode, clicks, rows }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const pointer = (target: EventTarget, type: string, x = 10, y = 10) =>
  target.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button: 0, pointerId: 1, bubbles: true }))

describe('MList multi-select', () => {
  it('is a multi-selectable listbox of options', () => {
    const { rows } = setup()
    expect(wrapper!.element.getAttribute('role')).toBe('listbox')
    expect(wrapper!.element.getAttribute('aria-multiselectable')).toBe('true')
    expect(rows().map((r) => r.getAttribute('role'))).toEqual(['option', 'option', 'option', 'option'])
  })

  it('a tap opens the item until the list is selecting', async () => {
    const { clicks, checked } = setup()
    rows0().click()
    await nextTick()
    expect(clicks).toEqual(['a'])
    expect(checked.value).toEqual([])
  })

  it('a long press enters selection mode with that item; then taps check, and unchecking the last leaves', async () => {
    const { rows, checked, mode, clicks } = setup()
    await wait(5)
    pointer(rows()[1]!, 'pointerdown')
    await wait(450)
    pointer(window, 'pointerup')
    // The click after the long press doesn't uncheck it again
    rows()[1]!.click()
    await wait(5)
    expect(mode.value).toBe(true)
    expect(checked.value).toEqual(['b'])
    expect(rows()[1]!.getAttribute('aria-selected')).toBe('true')
    rows()[3]!.click()
    await nextTick()
    expect(checked.value).toEqual(['b', 'd'])
    rows()[1]!.click()
    rows()[3]!.click()
    await nextTick()
    expect(checked.value).toEqual([])
    expect(mode.value).toBe(false)
    expect(clicks).toEqual([])
  })

  it('moving before the long press fires is a scroll, not a selection', () => {
    vi.useFakeTimers()
    const { rows, checked } = setup()
    pointer(rows()[0]!, 'pointerdown', 10, 10)
    pointer(window, 'pointermove', 10, 30)
    vi.advanceTimersByTime(500)
    expect(checked.value).toEqual([])
  })

  it('a long press dragged across items checks the range', async () => {
    const { rows, checked } = setup()
    const all = rows()
    document.elementFromPoint = (_x: number, y: number) => all[Math.floor(y / 50)] ?? null
    await wait(5)
    pointer(all[2]!, 'pointerdown', 10, 125)
    await wait(450)
    pointer(window, 'pointermove', 10, 25)
    await nextTick()
    expect([...checked.value].sort()).toEqual(['a', 'b', 'c'])
    // Back down: only the items between the first and the finger
    pointer(window, 'pointermove', 10, 75)
    await nextTick()
    expect([...checked.value].sort()).toEqual(['b', 'c'])
    pointer(window, 'pointerup')
  })

  it('a tap on the leading avatar starts selecting, and checked items show a check there', async () => {
    const { rows, checked } = setup()
    const avatar = rows()[0]!.querySelector('[data-mli-leading]')!.firstElementChild as HTMLElement
    avatar.click()
    await nextTick()
    expect(checked.value).toEqual(['a'])
    expect(rows()[0]!.querySelector('[data-mli-leading] .material-symbols-outlined, [data-mli-leading] i, [data-mli-leading] span')!.textContent).toContain('check')
  })

  it('keyboard: Space checks, Enter opens until selecting, Escape clears', async () => {
    const { rows, checked, clicks } = setup()
    rows()[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(clicks).toEqual(['a'])
    rows()[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    await nextTick()
    expect(checked.value).toEqual(['b'])
    rows()[2]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await nextTick()
    expect(checked.value).toEqual(['b', 'c'])
    rows()[2]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(checked.value).toEqual([])
  })
})

function rows0() {
  return wrapper!.element.querySelector<HTMLElement>('[data-mli-value]')!
}
