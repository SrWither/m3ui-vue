import { describe, it, expect, afterEach } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import MIcon from '../components/MIcon.vue'
import MBadge from '../components/MBadge.vue'
import MSlider from '../components/MSlider.vue'
import MSwitch from '../components/MSwitch.vue'
import MNavigationDrawer from '../components/MNavigationDrawer.vue'
import { isRtl, logicalKey } from '../composables/_rtl'
import { dropdownX } from '../composables/_popupPosition'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.documentElement.removeAttribute('dir')
  document.body.innerHTML = ''
})

const rtlPage = () => document.documentElement.setAttribute('dir', 'rtl')

describe('right to left', () => {
  it('reads the direction from the nearest dir attribute', () => {
    rtlPage()
    const outer = document.createElement('div')
    const inner = document.createElement('div')
    inner.setAttribute('dir', 'ltr')
    outer.appendChild(inner)
    document.body.appendChild(outer)
    expect(isRtl(outer)).toBe(true)
    expect(isRtl(inner)).toBe(false)
  })

  it('never scopes a style under :global([dir=rtl]) with more selector after it', () => {
    // Vue compiles `:global(x) .y` to a bare `x`: `:global([dir='rtl']) .item { transform }` moved the whole
    // <html> of a right-to-left page. Use `--m3-dir` or `[dir='rtl'] .item` instead.
    const dir = join(__dirname, '../components')
    const offenders = readdirSync(dir)
      .filter((f) => f.endsWith('.vue'))
      .filter((f) => /:global\([^)]*\)\s*[^\s{,]/.test(readFileSync(join(dir, f), 'utf8')))
    expect(offenders).toEqual([])
  })

  it('never styles by :dir(rtl), which Tailwind turns into :lang() checks', () => {
    // lightningcss (Tailwind v4, the lib's build) lowers :dir(rtl) to :lang(ar), :lang(he)...: a page with
    // dir="rtl" but another lang wasn't mirrored, and the slider's thumb ran against the finger
    const sources = [join(__dirname, '../styles/theme.css')]
    const dir = join(__dirname, '../components')
    for (const f of readdirSync(dir)) if (f.endsWith('.vue')) sources.push(join(dir, f))
    const offenders = sources.filter((f) => /:dir\(/.test(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')))
    expect(offenders).toEqual([])
  })

  it('matches m3-rtl: by the nearest dir attribute, whatever the lang', () => {
    const css = readFileSync(join(__dirname, '../styles/theme.css'), 'utf8')
    // happy-dom can't match complex selectors inside :where(), so test each list on its own:
    // &:where(<rtl>):not(:where(<ltr inside rtl>))
    const [, rtl, ltr] = css.match(/@custom-variant m3-rtl \(&:where\((.*?)\):not\(:where\((.*?)\)\)\);/)!
    const any = (el: Element, list: string) => list.split(',').some((s) => el.matches(s.trim()))
    document.documentElement.setAttribute('lang', 'en')
    document.body.innerHTML = `
      <div class="target" id="plain"></div>
      <div dir="rtl"><div class="target" id="rtl"></div>
        <div dir="ltr"><div class="target" id="nested-ltr"></div></div></div>
      <div class="target" dir="rtl" id="self"></div>`
    const matches = (id: string) => {
      const el = document.getElementById(id)!
      return any(el, rtl) && !any(el, ltr)
    }
    expect(matches('plain')).toBe(false)
    expect(matches('rtl')).toBe(true)
    expect(matches('self')).toBe(true)
    expect(matches('nested-ltr')).toBe(false)
    document.documentElement.removeAttribute('lang')
  })

  it('swaps the horizontal arrow keys only in RTL', () => {
    const right = new KeyboardEvent('keydown', { key: 'ArrowRight' })
    expect(logicalKey(right)).toBe('ArrowRight')
    rtlPage()
    expect(logicalKey(right)).toBe('ArrowLeft')
    expect(logicalKey(new KeyboardEvent('keydown', { key: 'ArrowUp' }))).toBe('ArrowUp')
  })

  it('aligns a dropdown with the right edge of its anchor as its start, in RTL', () => {
    const anchor = { left: 300, right: 400 }
    expect(dropdownX(anchor, 150, 1000, 'start')).toBe(300)
    expect(dropdownX(anchor, 150, 1000, 'start', undefined, true)).toBe(250)
    expect(dropdownX(anchor, 150, 1000, 'end', undefined, true)).toBe(300)
  })

  it('mirrors directional icons, and only those, unless told otherwise', () => {
    const cls = (props: Record<string, unknown>) => mount(MIcon, { props: props as { name: string } }).classes()
    expect(cls({ name: 'chevron_right' })).toContain('m3-rtl:-scale-x-100')
    expect(cls({ name: 'arrow_back' })).toContain('m3-rtl:-scale-x-100')
    expect(cls({ name: 'settings' })).not.toContain('m3-rtl:-scale-x-100')
    expect(cls({ name: 'play_arrow' })).not.toContain('m3-rtl:-scale-x-100')
    expect(cls({ name: 'chevron_right', mirror: false })).not.toContain('m3-rtl:-scale-x-100')
    expect(cls({ name: 'star', mirror: true })).toContain('m3-rtl:-scale-x-100')
  })

  it('places a badge at the top end by default, mirrored through --m3-dir', () => {
    wrapper = mount(MBadge, { props: { count: 3 }, slots: { default: '<span />' } })
    const style = wrapper.find('span.absolute').attributes('style')!
    expect(style).toContain('inset-inline-end')
    expect(style).toContain('var(--m3-dir, 1)')
  })

  it('moves the switch thumb by the reading direction', () => {
    wrapper = mount(MSwitch, { props: { modelValue: true } })
    expect(wrapper.html()).toContain('translateX(calc(18px * var(--m3-dir, 1)))')
  })

  describe('MSlider', () => {
    const mountSlider = () => {
      const w = mount(MSlider, {
        props: { modelValue: 50, min: 0, max: 100, 'onUpdate:modelValue': (v: unknown) => w.setProps({ modelValue: v as number }) },
        attachTo: document.body,
      })
      ;(w.find('.touch-none').element as HTMLElement).getBoundingClientRect = () =>
        ({ left: 0, top: 0, width: 100, height: 46, right: 100, bottom: 46, x: 0, y: 0, toJSON() {} })
      return w
    }

    it('draws the horizontal track mirrored', () => {
      wrapper = mountSlider()
      expect(wrapper.find('.touch-none').classes()).toContain('m3-rtl:-scale-x-100')
    })

    it('reads the pointer from the right edge', async () => {
      rtlPage()
      wrapper = mountSlider()
      const track = wrapper.find('.touch-none').element
      track.dispatchEvent(new PointerEvent('pointerdown', { clientX: 20, bubbles: true }))
      window.dispatchEvent(new PointerEvent('pointerup', { clientX: 20 }))
      await nextTick()
      expect(wrapper.props('modelValue')).toBe(80)
    })

    it('swaps ArrowLeft and ArrowRight', async () => {
      rtlPage()
      wrapper = mountSlider()
      await wrapper.find('.touch-none').trigger('keydown', { key: 'ArrowRight' })
      expect(wrapper.props('modelValue')).toBe(49)
      await wrapper.find('.touch-none').trigger('keydown', { key: 'ArrowLeft' })
      await wrapper.find('.touch-none').trigger('keydown', { key: 'ArrowLeft' })
      expect(wrapper.props('modelValue')).toBe(51)
    })
  })

  describe('MNavigationDrawer', () => {
    const sections = [{ items: [{ value: 'inbox', label: 'Inbox', icon: 'inbox' }] }]
    const open = (props: Record<string, unknown> = {}) => {
      wrapper = mount(MNavigationDrawer, {
        props: { modelValue: true, sections, ...props },
        attachTo: document.body,
        global: { stubs: { transition: false } },
      })
      const panel = document.body.querySelector<HTMLElement>('.nd-panel')!
      panel.getAnimations().forEach((a) => a.finish())
      Object.defineProperty(panel, 'offsetWidth', { value: 300 })
      return panel
    }
    const swipe = (panel: HTMLElement, from: number, to: number) => {
      let t = 1000
      const send = (type: string, x: number) => {
        const e = new PointerEvent(type, { pointerId: 1, button: 0, bubbles: true, clientX: x, clientY: 300 })
        Object.defineProperty(e, 'timeStamp', { value: (t += 400) })
        panel.dispatchEvent(e)
      }
      send('pointerdown', from)
      const dir = Math.sign(to - from)
      for (let x = from; dir * (to - x) >= 0; x += dir * 25) send('pointermove', x)
      send('pointerup', to)
    }

    it('opens from the start edge: the left one, or the right one in RTL', () => {
      let panel = open()
      expect(panel.classList.contains('rounded-r-lg')).toBe(true)
      wrapper!.unmount()
      wrapper = undefined
      rtlPage()
      panel = open()
      expect(panel.classList.contains('rounded-l-lg')).toBe(true)
      // Swiped toward its own (right) edge to close
      swipe(panel, 100, 25)
      expect(wrapper!.emitted('update:modelValue')).toBeUndefined()
      swipe(panel, 100, 300)
      expect(wrapper!.emitted('update:modelValue')).toEqual([[false]])
    })

    it('keeps left and right physical', () => {
      rtlPage()
      const panel = open({ side: 'left' })
      expect(panel.classList.contains('rounded-r-lg')).toBe(true)
    })
  })
})
