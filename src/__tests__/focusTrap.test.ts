import { describe, it, expect, afterEach } from 'vitest'
import { mount as vtuMount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import MDialog from '../components/MDialog.vue'
import MBottomSheet from '../components/MBottomSheet.vue'
import MSideSheet from '../components/MSideSheet.vue'

const settle = async () => { await flushPromises(); await nextTick(); await nextTick() }

function tab(shift = false) {
  const e = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true })
  ;(document.activeElement ?? document.body).dispatchEvent(e)
  return e
}

function harness(open = ref(false), extra: Record<string, unknown> = {}) {
  return defineComponent({
    setup: () => () => [
      h('button', { id: 'opener', onClick: () => (open.value = true) }, 'Open'),
      h(MDialog, { modelValue: open.value, 'onUpdate:modelValue': (v: boolean) => (open.value = v), title: 'Hi', ...extra }, {
        default: () => [h('input', { id: 'first' }), h('button', { id: 'middle' }, 'x')],
        actions: () => [h('button', { id: 'last' }, 'OK')],
      }),
    ],
  })
}

const mounted: VueWrapper[] = []
const mount: typeof vtuMount = ((c: any, o: any) => { const w = vtuMount(c, o); mounted.push(w); return w }) as any
afterEach(() => { mounted.splice(0).forEach((w) => w.unmount()); document.body.innerHTML = '' })

describe('modal focus', () => {
  it('MDialog moves focus to its first control (not the close button) on open', async () => {
    const open = ref(false)
    mount(harness(open), { attachTo: document.body, global: { stubs: { transition: false } } })
    ;(document.getElementById('opener') as HTMLElement).focus()
    open.value = true
    await settle()
    expect(document.activeElement?.id).toBe('first')
  })

  it('honors autofocus', async () => {
    const open = ref(false)
    const C = defineComponent({
      setup: () => () => h(MDialog, { modelValue: open.value, title: 'Hi' }, {
        default: () => [h('input', { id: 'a' }), h('input', { id: 'b', autofocus: true })],
      }),
    })
    mount(C, { attachTo: document.body, global: { stubs: { transition: false } } })
    open.value = true
    await settle()
    expect(document.activeElement?.id).toBe('b')
  })

  it('Tab wraps from the last control to the first and Shift+Tab back', async () => {
    const open = ref(false)
    mount(harness(open), { attachTo: document.body, global: { stubs: { transition: false } } })
    open.value = true
    await settle()
    ;(document.getElementById('last') as HTMLElement).focus()
    const e = tab()
    expect(e.defaultPrevented).toBe(true)
    // The first focusable in DOM order is the close button, at the top
    expect(document.activeElement?.closest('[data-dialog-close]')).not.toBeNull()
    tab(true)
    expect(document.activeElement?.id).toBe('last')
  })

  it('returns focus to the opener on close', async () => {
    const open = ref(false)
    mount(harness(open), { attachTo: document.body, global: { stubs: { transition: false } } })
    const opener = document.getElementById('opener') as HTMLElement
    opener.focus()
    open.value = true
    await settle()
    expect(document.activeElement).not.toBe(opener)
    open.value = false
    await settle()
    expect(document.activeElement).toBe(opener)
  })

  it('only the top-most dialog traps Tab', async () => {
    const outer = ref(true)
    const inner = ref(false)
    const C = defineComponent({
      setup: () => () => h(MDialog, { modelValue: outer.value, title: 'Outer' }, {
        default: () => [
          h('button', { id: 'o1' }, 'o1'),
          h(MDialog, { modelValue: inner.value, title: 'Inner' }, { default: () => [h('button', { id: 'i1' }, 'i1')] }),
        ],
      }),
    })
    mount(C, { attachTo: document.body, global: { stubs: { transition: false } } })
    await settle()
    expect(document.activeElement?.id).toBe('o1')
    inner.value = true
    await settle()
    expect(document.activeElement?.id).toBe('i1')
    tab()
    // Inside the inner dialog: i1 and its close button only
    expect(document.activeElement?.closest('[role="dialog"]')?.textContent).toContain('i1')
    inner.value = false
    await settle()
    expect(document.activeElement?.id).toBe('o1')
  })

  it('sheets are labelled modal dialogs that take focus', async () => {
    const open = ref(false)
    const C = defineComponent({
      setup: () => () => [
        h(MBottomSheet, { modelValue: open.value, title: 'Filters' }, { default: () => h('button', { id: 'bs' }, 'x') }),
        h(MSideSheet, { modelValue: false, title: 'Side' }),
      ],
    })
    mount(C, { attachTo: document.body, global: { stubs: { transition: false } } })
    open.value = true
    await settle()
    const panel = document.querySelector('[data-sheet-panel]') as HTMLElement
    expect(panel.getAttribute('role')).toBe('dialog')
    expect(panel.getAttribute('aria-modal')).toBe('true')
    expect(document.getElementById(panel.getAttribute('aria-labelledby')!)?.textContent).toBe('Filters')
    expect(document.activeElement?.id).toBe('bs')
  })
})
