import { describe, it, expect, beforeEach } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import MMenu from '../components/MMenu.vue'
import MMenuItem from '../components/MMenuItem.vue'
import MMenuDivider from '../components/MMenuDivider.vue'

// The expressive variant renders its groups through a dynamic component; with an inline `() => group` as its type,
// every re-render of the menu was a new component type, so Vue tore down and re-created every item (losing focus,
// state and DOM identity) whenever anything in the menu changed.
describe('MMenu expressive groups', () => {
  beforeEach(() => { document.body.innerHTML = '' })

  it('keeps the same item elements across re-renders', async () => {
    const color = ref<'standard' | 'vibrant'>('standard')
    mount(
      defineComponent({
        setup: () => () =>
          h(MMenu, { variant: 'expressive', color: color.value }, {
            trigger: () => h('button', { class: 'trigger' }, 'open'),
            default: () => [
              h(MMenuItem, { label: 'Cut', class: 'first' }),
              h(MMenuDivider, { gap: true }),
              h(MMenuItem, { label: 'Paste' }),
            ],
          }),
      }),
      { attachTo: document.body, global: { stubs: { transition: false } } },
    )
    document.querySelector<HTMLElement>('.trigger')!.click()
    await nextTick()
    await nextTick()
    const before = document.querySelector('.first')
    expect(before).not.toBeNull()
    color.value = 'vibrant'
    await nextTick()
    await nextTick()
    expect(document.querySelector('.first')).toBe(before)
  })
})
