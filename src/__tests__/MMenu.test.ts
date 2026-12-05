import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import MMenu from '../components/MMenu.vue'
import MContextMenu from '../components/MContextMenu.vue'
import MMenuItem from '../components/MMenuItem.vue'
import MMenuDivider from '../components/MMenuDivider.vue'

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
// Long enough for the open spring to finish, so the close has real distance to cover
const settle = () => new Promise<void>((r) => setTimeout(r, 400))

describe('MMenu', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('removes its panel from <body> when unmounted mid-close', async () => {
    // e.g. a "Log out" item: close() then router.push() unmounts the menu
    // while its close animation is still playing
    const show = ref(true)
    const menuRef = ref<InstanceType<typeof MMenu> | null>(null)
    mount(
      defineComponent({
        setup: () => () =>
          show.value
            ? h(MMenu, { ref: menuRef }, {
                trigger: () => h('button', { class: 'trigger' }, 'open'),
                default: () => h('span', { class: 'item' }, 'Log out'),
              })
            : null,
      }),
      { attachTo: document.body, global: { stubs: { transition: false } } },
    )

    document.querySelector<HTMLElement>('.trigger')!.click()
    await nextTick()
    expect(document.querySelector('.item')).not.toBeNull()
    await settle()

    menuRef.value!.close()
    await nextTick()
    await frame()
    show.value = false
    await nextTick()

    expect(document.querySelector('.item')).toBeNull()
  })

  describe('push submenus: swipe back', () => {
    let wrapper: ReturnType<typeof mount> | null = null
    afterEach(() => { wrapper?.unmount(); wrapper = null })
    const finishAnimations = () => document.querySelectorAll('*').forEach((el) => el.getAnimations().forEach((a) => a.finish()))

    async function openSubmenu() {
      wrapper = mount(
        defineComponent({
          setup: () => () =>
            h(MMenu, { submenuMode: 'push' }, {
              trigger: () => h('button', { class: 'trigger' }, 'open'),
              default: () => h(MMenuItem, null, {
                default: () => 'Share',
                children: () => h('span', { class: 'leaf' }, 'Email'),
              }),
            }),
        }),
        { attachTo: document.body, global: { stubs: { transition: false } } },
      )
      document.querySelector<HTMLElement>('.trigger')!.click()
      await nextTick()
      await settle()
      document.querySelector<HTMLElement>('[aria-haspopup="menu"]')!.click()
      await nextTick()
      const level = document.querySelector<HTMLElement>('[data-menu-level="1"]')!
      const box = level.parentElement!
      Object.defineProperty(box, 'clientWidth', { value: 300, configurable: true })
      return { box }
    }

    function swipe(box: HTMLElement, to: number, steps = 6) {
      const at = (type: string, x: number, target: EventTarget) =>
        target.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'touch', clientX: x, clientY: 100, bubbles: true }))
      at('pointerdown', 20, box)
      for (let i = 1; i <= steps; i++) at('pointermove', 20 + (to - 20) * i / steps, window)
      at('pointerup', to, window)
    }

    it('goes back to the parent level when swiped past a third of the panel', async () => {
      const { box } = await openSubmenu()
      expect(document.querySelector('.leaf')).not.toBeNull()
      expect(box.style.touchAction).toBe('pan-y')
      swipe(box, 160)
      await nextTick()
      finishAnimations()
      await nextTick()
      expect(document.querySelector('[data-menu-level]')).toBeNull()
      expect(document.querySelector('[aria-haspopup="menu"]')).not.toBeNull()
    })

    it('stays on the submenu after a short, slow swipe, and ignores a mouse drag', async () => {
      const { box } = await openSubmenu()
      const at = (type: string, x: number, target: EventTarget, t: number) =>
        target.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'touch', clientX: x, clientY: 100, bubbles: true, timeStamp: t } as PointerEventInit))
      at('pointerdown', 20, box, 0)
      at('pointermove', 40, window, 500)
      at('pointermove', 50, window, 1000)
      at('pointerup', 50, window, 1500)
      await nextTick()
      expect(document.querySelector('[data-menu-level="1"]')).not.toBeNull()

      box.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, pointerType: 'mouse', clientX: 20, clientY: 100, bubbles: true }))
      window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 2, pointerType: 'mouse', clientX: 250, clientY: 100 }))
      window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2, pointerType: 'mouse', clientX: 250, clientY: 100 }))
      await nextTick()
      expect(document.querySelector('[data-menu-level="1"]')).not.toBeNull()
    })
  })
})

describe('MContextMenu', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('removes its panel from <body> when unmounted mid-close', async () => {
    const show = ref(true)
    mount(
      defineComponent({
        setup: () => () =>
          show.value
            ? h(MContextMenu, null, {
                trigger: () => h('div', { class: 'area' }, 'right-click me'),
                default: () => h('span', { class: 'item' }, 'Delete'),
              })
            : null,
      }),
      { attachTo: document.body, global: { stubs: { transition: false } } },
    )

    document.querySelector('.area')!.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, clientX: 10, clientY: 10 }),
    )
    await nextTick()
    expect(document.querySelector('.item')).not.toBeNull()
    await settle()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    await frame()
    show.value = false
    await nextTick()

    expect(document.querySelector('.item')).toBeNull()
  })
})

describe('menus on the Escape stack', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })
  const escape = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))

  it('a menu open in a dialog takes Escape alone; the next one closes the dialog', async () => {
    const { default: MDialog } = await import('../components/MDialog.vue')
    const dialog = mount(MDialog, {
      props: { modelValue: true, title: 'T' },
      slots: {
        default: () =>
          h(MMenu, null, {
            trigger: () => h('button', { class: 'trigger' }, 'open'),
            default: () => h('span', { class: 'item' }, 'Copy'),
          }),
      },
      attachTo: document.body,
    })
    await nextTick()
    document.querySelector<HTMLElement>('.trigger')!.click()
    await nextTick()

    escape()
    await nextTick()
    expect(dialog.emitted('update:modelValue')).toBeUndefined()

    escape()
    expect(dialog.emitted('update:modelValue')).toEqual([[false]])
    dialog.unmount()
  })
})

describe('MMenu color', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  async function openMenu(color?: 'standard' | 'vibrant', variant?: 'standard' | 'expressive') {
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          h(MMenu, { color, variant }, {
            trigger: () => h('button', { class: 'trigger' }, 'open'),
            default: () => [
              h(MMenuItem, { icon: 'edit', class: 'plain' }, () => 'Edit'),
              h(MMenuItem, { selected: true, class: 'sel' }, () => 'Grid'),
            ],
          }),
      }),
      { attachTo: document.body, global: { stubs: { transition: false } } },
    )
    document.querySelector<HTMLElement>('.trigger')!.click()
    await nextTick()
    return wrapper
  }
  const control = (cls: string) => document.querySelector(`.${cls} > button`)!

  it('standard: surface-container panel, tertiary-container selected item', async () => {
    const w = await openMenu()
    expect(document.querySelector('.bg-surface-container')).not.toBeNull()
    expect(document.querySelector('.bg-tertiary-container')).toBe(control('sel'))
    expect(control('plain').querySelector('.material-symbols-outlined, i, span')!.className).toContain('text-on-surface-variant')
    w.unmount()
  })

  it('expressive standard: surface-container-low panel (StandardMenuTokens)', async () => {
    const w = await openMenu('standard', 'expressive')
    expect(document.querySelector('.bg-surface-container-low')).not.toBeNull()
    expect(document.querySelector('.bg-surface-container')).toBeNull()
    w.unmount()
  })

  it('vibrant: tertiary-container panel, solid tertiary selected item, on-tertiary-container content', async () => {
    const w = await openMenu('vibrant')
    expect(document.querySelector('.bg-surface-container')).toBeNull()
    expect(document.querySelector('.bg-tertiary-container')).not.toBeNull()
    expect(control('sel').className).toContain('bg-tertiary text-on-tertiary')
    expect(control('plain').className).toContain('text-on-tertiary-container')
    expect(control('plain').innerHTML).toContain('group-hover:text-tertiary')
    w.unmount()
  })
})

describe('MMenu flyout submenus follow the variant', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  async function openSub(variant: 'standard' | 'expressive') {
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          h(MMenu, { variant }, {
            trigger: () => h('button', { class: 'trigger' }, 'open'),
            default: () => h(MMenuItem, { class: 'parent' }, {
              default: () => 'Sort by',
              children: () => [
                h(MMenuItem, { class: 'a' }, () => 'Name'),
                h(MMenuDivider, { gap: true }),
                h(MMenuItem, { class: 'b' }, () => 'Date'),
              ],
            }),
          }),
      }),
      { attachTo: document.body, global: { stubs: { transition: false } } },
    )
    document.querySelector<HTMLElement>('.trigger')!.click()
    await nextTick()
    document.querySelector<HTMLElement>('.parent > button')!.click()
    await nextTick()
    return wrapper
  }

  it('expressive: 16dp corners and one box per gap group', async () => {
    const w = await openSub('expressive')
    const sub = document.querySelector('.m3-submenu')!
    expect(sub.className).toContain('rounded-lg')
    expect(sub.querySelectorAll('.rounded-lg.shadow-elevation-2')).toHaveLength(2)
    expect(sub.querySelector('hr')).toBeNull()
    w.unmount()
  })

  it('standard: 4dp corners, gap divider stays a line', async () => {
    const w = await openSub('standard')
    const sub = document.querySelector('.m3-submenu')!
    expect(sub.className).toContain('rounded-xs')
    expect(sub.querySelector('hr')).not.toBeNull()
    w.unmount()
  })
})

describe('MMenu vertical side', () => {
  const desc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight')
  beforeEach(() => {
    document.body.innerHTML = ''
    // The panel's content is 276px tall (the nav box is the overscroll-contain scroller)
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get() { return (this as HTMLElement).classList.contains('overscroll-contain') ? 276 : 0 },
    })
  })
  afterEach(() => {
    if (desc) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', desc)
  })

  async function openAt(top: number) {
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          h(MMenu, null, {
            trigger: () => h('button', { class: 'trigger' }, 'open'),
            default: () => h(MMenuItem, null, () => 'Item'),
          }),
      }),
      { attachTo: document.body, global: { stubs: { transition: false } } },
    )
    const trigger = document.querySelector<HTMLElement>('.trigger')!.parentElement!
    trigger.getBoundingClientRect = () => ({ top, bottom: top + 40, left: 100, right: 200, width: 100, height: 40, x: 100, y: top, toJSON() {} }) as DOMRect
    document.querySelector<HTMLElement>('.trigger')!.click()
    await nextTick()
    await nextTick()
    const panel = document.querySelector<HTMLElement>('.z-500')!
    const box = panel.querySelector<HTMLElement>('.overscroll-contain')!
    return { wrapper, panel, box }
  }

  it('opens above when the whole menu fits there but not below (no scrolling)', async () => {
    // 768px window, trigger at 488–528: 232px below, 476px above
    const { wrapper, panel, box } = await openAt(488)
    expect(panel.style.bottom).not.toBe('')
    expect(panel.style.top).toBe('')
    expect(parseFloat(box.style.maxHeight)).toBeGreaterThanOrEqual(276)
    wrapper.unmount()
  })

  it('opens below when it fits there', async () => {
    const { wrapper, panel } = await openAt(100)
    expect(panel.style.top).toBe('144px')
    expect(panel.style.bottom).toBe('')
    wrapper.unmount()
  })
})

describe('MMenu speed', () => {
  // The open plays M3's spring as one Web Animation: `speed` scales its duration, not its curve
  async function openDuration(speed?: number) {
    document.body.innerHTML = ''
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          h(MMenu, speed === undefined ? {} : { speed }, {
            trigger: () => h('button', { class: 'trigger' }, 'open'),
            default: () => h(MMenuItem, null, () => 'Item'),
          }),
      }),
      { attachTo: document.body, global: { stubs: { transition: false } } },
    )
    document.querySelector<HTMLElement>('.trigger')!.click()
    await nextTick()
    await nextTick()
    const anims = [...document.querySelectorAll<HTMLElement>('[role="menu"], [role="menu"] *, body > *')]
      .flatMap((el) => el.getAnimations())
      .filter((a) => a.playState === 'running')
    const duration = Number(anims[0]?.effect?.getTiming().duration)
    wrapper.unmount()
    return duration
  }

  it('plays faster with a higher speed', async () => {
    const normal = await openDuration()
    const fast = await openDuration(2)
    expect(normal).toBeGreaterThan(100)
    expect(fast).toBeCloseTo(normal / 2, 0)
  })
})
