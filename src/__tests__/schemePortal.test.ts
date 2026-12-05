import { describe, it, expect, afterEach, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import MScheme from '../components/MScheme.vue'
import MDialog from '../components/MDialog.vue'
import { generateScheme } from '../composables/dynamicColor'
import { vTooltip } from '../directives/vTooltip'

const dir = resolve(__dirname, '../components')

// Overlays teleported to <body> leave the MScheme they're in: _MPortal puts the scheme back around them. A plain
// <Teleport> there would show the app's palette (the casino's "Start over" dialog wasn't emerald).
describe('teleporting components keep their MScheme', () => {
  // These teleport inside their own component, not to <body>
  const allowed = new Set(['_MPortal.vue', 'MMapCluster.vue', 'MWindow.vue'])

  it('every component teleports through _MPortal', () => {
    const offenders = readdirSync(dir)
      .filter((f) => f.endsWith('.vue') && !allowed.has(f))
      .filter((f) => /<Teleport\b/.test(readFileSync(resolve(dir, f), 'utf8')))
    expect(offenders).toEqual([])
  })

  let wrapper: VueWrapper | undefined
  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    document.body.innerHTML = ''
  })

  it('a dialog inside an MScheme gets its tokens', async () => {
    const expected = await generateScheme('#1b8a5a')
    wrapper = mount(
      { render: () => h(MScheme, { seed: '#1b8a5a' }, () => h(MDialog, { modelValue: true, title: 'T' }, () => 'Body')) },
      { attachTo: document.body },
    )
    await vi.waitFor(() => {
      const scope = document.querySelector<HTMLElement>('body > .m3-scheme[style*="contents"]')
      expect(scope?.style.getPropertyValue('--color-primary')).toBe(expected.light.primary)
      expect(scope?.textContent).toContain('Body')
    })
  })

  it('a palette scheme carries data-palette and dark', async () => {
    document.documentElement.classList.add('dark')
    // No CSS for 'mint' in happy-dom unless we add it: give it a block so MScheme uses the attribute
    const style = document.createElement('style')
    style.textContent = "[data-palette='mint'] { --color-primary: #0f0; }"
    document.head.append(style)
    wrapper = mount({ render: () => h(MScheme, { palette: 'mint' }, () => h(MDialog, { modelValue: true }, () => 'X')) }, { attachTo: document.body })
    await nextTick()
    const scope = document.querySelector<HTMLElement>('body > .m3-scheme[data-palette="mint"]')
    expect(scope?.classList.contains('dark')).toBe(true)
    style.remove()
    document.documentElement.classList.remove('dark')
  })

  it('outside an MScheme the content is teleported as is', async () => {
    wrapper = mount(MDialog, { props: { modelValue: true }, slots: { default: 'Y' }, attachTo: document.body })
    await nextTick()
    expect(document.querySelector('body > .m3-scheme')).toBeNull()
  })

  it('v-tooltip copies the scheme onto its tip', async () => {
    vi.useFakeTimers()
    wrapper = mount(
      { render: () => h('div', { class: 'm3-scheme', 'data-palette': 'mint', style: '--color-primary: #0f0' }, [h('button', { id: 'b' })]) },
      { attachTo: document.body },
    )
    const btn = document.getElementById('b')!
    vTooltip.mounted!(btn, { value: { text: 'Tip', delay: 0 } } as never, null as never, null as never)
    const ev = new MouseEvent('pointerenter') as MouseEvent & { pointerType: string }
    Object.defineProperty(ev, 'pointerType', { value: 'mouse' })
    btn.dispatchEvent(ev)
    vi.runAllTimers()
    const tip = document.querySelector<HTMLElement>('[role="tooltip"]')
    expect(tip?.getAttribute('data-palette')).toBe('mint')
    expect(tip?.style.getPropertyValue('--color-primary')).toBe('#0f0')
    vi.useRealTimers()
  })
})
