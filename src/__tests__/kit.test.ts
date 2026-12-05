import { describe, it, expect, afterEach, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { createM3UI } from '../plugin'
import * as kit from '../kit'
import { defineM3Plugin, installedM3Plugins, usePluginLocale, customColorTokens, registerColors } from '../kit'
import { useColorPalette } from '../composables/useColorPalette'

afterEach(() => {
  document.getElementById('m3-plugin-colors')?.remove()
})

const messages = { en: { anchor: 'Drop anchor', sail: 'Set sail' }, es: { anchor: 'Fondear' }, 'pt-BR': { anchor: 'Ancorar' } }
const Boat = defineComponent({
  setup() {
    const t = usePluginLocale('boats', messages)
    return () => h('p', `${t.anchor}|${t.sail}`)
  },
})

describe('kit', () => {
  it('exports the plugin tools and the stable internals', () => {
    for (const name of ['defineM3Plugin', 'usePluginLocale', 'registerColors', 'sampleSpring', 'playSamples', 'isRtl', 'logicalKey', 'useEscapeStack', 'useScrollLock', 'useFocusTrap', 'MPortal', 'TOUCH_TARGET', 'useSplitAttrs', 'isHydrating', 'vStateLayer']) {
      expect(kit).toHaveProperty(name)
    }
  })
})

describe('usePluginLocale', () => {
  it('falls back to English, picks the app language, then the base language', () => {
    expect(mount(Boat).text()).toBe('Drop anchor|Set sail')
    expect(mount(Boat, { global: { plugins: [createM3UI({ locale: { lang: 'es' } })] } }).text()).toBe('Fondear|Set sail')
    expect(mount(Boat, { global: { plugins: [createM3UI({ locale: { lang: 'es-AR' } })] } }).text()).toBe('Fondear|Set sail')
    expect(mount(Boat, { global: { plugins: [createM3UI({ locale: { lang: 'pt-BR' } })] } }).text()).toBe('Ancorar|Set sail')
  })

  it('takes the app overrides, and follows a ref live', async () => {
    const pluginLocales = ref({ boats: { sail: 'Zarpar' } })
    const w = mount(Boat, { global: { plugins: [createM3UI({ locale: { lang: 'es' }, pluginLocales })] } })
    expect(w.text()).toBe('Fondear|Zarpar')
    pluginLocales.value = { boats: { sail: 'Navegar' } }
    await nextTick()
    expect(w.text()).toBe('Fondear|Navegar')
  })
})

describe('defineM3Plugin', () => {
  it('installs through app.use and createM3UI({ plugins }), with options', () => {
    const seen: unknown[] = []
    const plugin = defineM3Plugin<{ speed: number }>({
      name: 'm3ui-vue-plugin-test',
      install(app, options) {
        seen.push(options)
        app.component('MBoat', Boat)
      },
    })
    const app = createApp({ render: () => h('div') })
    app.use(createM3UI({ plugins: [[plugin, { speed: 3 }]] }))
    expect(seen).toEqual([{ speed: 3 }])
    expect(app.component('MBoat')).toBeTruthy()
    expect(installedM3Plugins().map((p) => p.name)).toContain('m3ui-vue-plugin-test')
  })
})

describe('plugin colors', () => {
  it('gives the four M3 roles, harmonized toward the seed unless told not to', async () => {
    const plain = await customColorTokens('boat', '#0077b6')
    const red = await customColorTokens('boat', '#0077b6', '#b82000')
    const exact = await customColorTokens('boat', { value: '#0077b6', harmonize: false }, '#b82000')
    expect(Object.keys(plain.light)).toEqual(['boat', 'on-boat', 'boat-container', 'on-boat-container'])
    expect(Object.keys(plain.dark)).toHaveLength(4)
    expect(red.light.boat).not.toBe(plain.light.boat)
    expect(exact.light.boat).toBe(plain.light.boat)
  })

  it('writes them as variables for light and dark and regenerates on a palette change', async () => {
    const { set } = useColorPalette()
    set('purple')
    await registerColors({ boat: '#0077b6' })
    const css = () => document.getElementById('m3-plugin-colors')?.textContent ?? ''
    expect(css()).toMatch(/:root \{[^}]*--color-boat: #[0-9a-f]{6}/)
    expect(css()).toMatch(/:root\.dark \{[^}]*--color-on-boat-container:/)
    const before = css()
    set('green')
    await vi.waitFor(() => expect(useColorPalette().palette.value).toBe('green'))
    await vi.waitFor(() => expect(css()).not.toBe(before))
    set('purple')
  })

  it('rejects names that are not tokens', () => {
    expect(() => registerColors({ Boat: '#000000' })).toThrow(/valid token name/)
  })
})
