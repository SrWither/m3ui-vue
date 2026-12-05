// @vitest-environment node
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h, resolveDirective, withDirectives, type Component, type Directive } from 'vue'
import { renderToString } from 'vue/server-renderer'

// What Nuxt's server sees: no window, no document, no localStorage. The import itself has to work, since
// one bundle carries every module (and its module-level code) whatever the app imports.
vi.stubGlobal('localStorage', undefined)

let lib: typeof import('../index')

beforeAll(async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  lib = await import('../index')
  // Importing the whole library cold (every component through the transform) can pass the default 10s on a busy
  // machine
}, 60_000)

const items = [{ src: 'a.jpg', alt: 'a' }, { src: 'b.jpg', alt: 'b' }]

// Props for components that need some to render at all; everything else gets the generic set below.
const props: Record<string, Record<string, unknown>> = {
  MDataTable: { columns: [{ key: 'a', label: 'A' }], rows: [{ a: 1 }] },
  MTable: { columns: [{ key: 'a', label: 'A' }], rows: [{ a: 1 }] },
  MVirtualTable: { columns: [{ key: 'a', label: 'A' }], rows: [{ a: 1 }] },
  MTreeTable: { columns: [{ key: 'a', label: 'A' }], rows: [] },
  MTree: { nodes: [{ id: 1, label: 'a' }] },
  MTrackingTimeline: { steps: [{ label: 'Placed' }, { label: 'Delivered' }], current: 0, eta: 0 },
  MSpreadsheet: { modelValue: [[1, '=A1*2']], rows: 5, cols: 3 },
  MFormRenderer: { schema: { fields: [{ type: 'text', name: 'a', label: 'A', required: true }, { type: 'heading', label: 'H' }] }, modelValue: {} },
  MFormBuilder: { modelValue: { fields: [{ type: 'text', name: 'a', label: 'A' }] } },
  MKbd: { keys: 'Ctrl+K' },
  MOrderTicket: { number: 1, createdAt: 0, items: [{ id: 1, name: 'Pizza' }] },
  MSeatMap: { layout: ['ss_ss', 'ss_ss'], modelValue: ['A1'] },
  MCreditCardInput: { modelValue: { number: '4242', expiry: '', cvc: '' } },
  MReceipt: { items: [{ name: 'Coffee', price: 2 }] },
  MProductConfigurator: { groups: [{ key: 's', label: 'Size', options: [{ value: 'm', label: 'M' }] }] },
  MCandlestickChart: { data: [{ time: 0, open: 1, high: 2, low: 0.5, close: 1.5 }] },
  MOrderBook: { bids: [[1, 1]], asks: [[2, 1]] },
  MMortgageCalculator: { modelValue: { price: 100, down: 10, rate: 5, years: 10 } },
  MVitalsChart: { series: [{ key: 'hr', label: 'HR', data: [{ time: 0, value: 70 }] }] },
  MCalendarHeatmap: { data: { '2026-11-20': 3 }, end: '2026-11-21' },
  MMeterGroup: { items: [{ label: 'A', value: 1 }], max: 4 },
  MTypewriter: { text: ['a', 'b'] },
  MPhoneInput: { label: 'Phone', modelValue: '+541123456789' },
  MQuiz: { questions: [{ id: 1, prompt: 'Q', options: ['a', 'b'], answer: 0 }] },
  MCertificate: { recipient: 'Ana' },
  MPasswordMeter: { value: 'abc' },
  MRelativeTime: { value: new Date(0) },
  MResult: { status: 'success', title: 't' },
  MShape: { shape: 'Circle' },
  MSparkline: { data: [3, 1, 4, 1, 5] },
  MTour: { steps: [{ target: '#x', title: 't' }] },
  MDiffViewer: { original: 'a\nb\nc', modified: 'a\nB\nc\nd' },
  MDashboardGrid: { modelValue: [{ id: 'a', x: 0, y: 0, w: 6, h: 2 }] },
  MFilterBuilder: { fields: [{ key: 'name', label: 'Name' }, { key: 'n', label: 'N', type: 'number' }], modelValue: { id: 'g', combinator: 'and', rules: [{ id: 'r', field: 'n', operator: 'between', value: [1, 2] }] } },
}

// Overlays rendered open, where the open/scroll-lock code runs
const open = ['MDialog', 'MConfirmDialog', 'MBottomSheet', 'MSideSheet', 'MNavigationDrawer', 'MDatePickerModal',
  'MTimePickerModal', 'MColorPickerModal', 'MDateRangePickerModal', 'MLightbox', 'MCommandPalette',
  'MSpotlightSearch', 'MOverlay', 'MLoadingOverlay', 'MWindow', 'MMenu', 'MSnackbar', 'MNavigationRail']

async function render(component: Component, componentProps: Record<string, unknown>, options?: object) {
  const app = createSSRApp({ render: () => h(component, componentProps, { default: () => 'x' }) })
  if (options) app.use(lib.createM3UI(options))
  return renderToString(app)
}

describe('SSR', () => {
  it('renders every component without a DOM', async () => {
    const failed: string[] = []
    const names = Object.keys(lib).filter((k) => /^M[A-Z]/.test(k))
    expect(names.length).toBeGreaterThan(100)
    for (const name of names) {
      try {
        await render((lib as Record<string, Component>)[name]!, props[name] ?? { modelValue: '', label: 'x', items: [], options: [] })
      } catch (e) {
        failed.push(`${name}: ${(e as Error).message}`)
      }
    }
    expect(failed).toEqual([])
  })

  it.each(open)('renders %s open', async (name) => {
    const html = await render((lib as Record<string, Component>)[name]!, { modelValue: true, open: true, items, title: 't', message: 'm' })
    expect(typeof html).toBe('string')
  })

  // Components living in their own entry (heavy optional peers)
  it.each([
    ['chart', 'MChart', { type: 'bar', data: { labels: ['a'], datasets: [{ data: [1] }] } }],
    ['code-editor', 'MCodeEditor', { modelValue: 'x' }],
    ['code-editor', 'MJsonEditor', { modelValue: '{}' }],
    ['markdown', 'MMarkdown', { source: '# hi' }],
    ['rich-text-editor', 'MRichTextEditor', { modelValue: '<p>x</p>' }],
    ['terminal', 'MTerminal', {}],
    ['qrcode', 'MQRCode', { value: 'x' }],
    ['barcode', 'MBarcode', { value: '123456' }],
    // The empty container: MapLibre only loads in the browser
    ['map', 'MMap', { mapStyle: 'https://tiles.test/style.json' }],
  ] as const)('renders %s/%s', async (entry, name, componentProps) => {
    const mod = await import(`../${entry}.ts`)
    await expect(render(mod[name], componentProps)).resolves.toBeTypeOf('string')
  })

  it.each([
    {},
    { palette: 'red' },
    { palette: 'red', persistPalette: false },
    { seed: '#6750a4' },
    { contrast: 'high' },
    { themeColor: 'surface' },
    { locale: { close: 'Cerrar' } },
    { customPalettes: [{ id: 'mine', label: 'Mine', seed: '#ff0000' }] },
  ])('installs createM3UI(%o)', async (options) => {
    await expect(render(lib.MButton, {}, options)).resolves.toContain('button')
  })

  it('places a drawer by createM3UI({ dir }): the server has no page to read the direction from', async () => {
    const props = { modelValue: true, modal: false, sections: [{ items: [{ value: 'a', label: 'A', icon: 'home' }] }] }
    expect(await render(lib.MNavigationDrawer, props, {})).toContain('border-r ')
    expect(await render(lib.MNavigationDrawer, props, { dir: 'rtl' })).toContain('border-l ')
  })

  it('applies the app locale', async () => {
    expect(await render(lib.MPagination, { modelValue: 1, total: 50 }, { locale: lib.defaultLocale })).toBeTruthy()
  })

  describe('initialState', () => {
    // What a component renders from the composables, server-side
    async function state(options: object) {
      const app = createSSRApp({
        setup() {
          const { theme } = lib.useTheme()
          const { palette, contrast, activeContrast } = lib.useColorPalette()
          return () => h('p', `${theme.value} ${palette.value} ${contrast.value} ${activeContrast.value}`)
        },
      })
      app.use(lib.createM3UI(options))
      return (await renderToString(app)).replace(/<\/?p>/g, '')
    }

    it('reports the user\'s choice on the server', async () => {
      expect(await state({ initialState: { theme: 'dark', palette: 'blue', contrast: 'high' } })).toBe('dark blue high high')
    })

    it('falls back to the plugin\'s defaults, like a first visit', async () => {
      expect(await state({ palette: 'red', contrast: 'medium', initialState: {} })).toBe('system red medium medium')
      expect(await state({ seed: '#6750a4', initialState: {} })).toBe('system seed standard standard')
    })

    it('resolves system contrast to standard (the server can\'t know the OS preference)', async () => {
      expect(await state({ initialState: { contrast: 'system' } })).toBe('system purple system standard')
    })

    it('lets persistPalette: false win over the stored choice', async () => {
      expect(await state({ palette: 'red', contrast: 'high', persistPalette: false, initialState: { palette: 'blue', contrast: 'medium' } }))
        .toBe('system red high high')
    })

    it('ignores invalid values (cookies are user input)', async () => {
      expect(await state({ initialState: { theme: 'pink', contrast: 'max' } as object })).toBe('system purple standard standard')
    })

    it('renders the adaptive layouts for the given viewport', async () => {
      const suite = (options: object) => render(lib.MNavigationSuite, { modelValue: 'a', items: [{ value: 'a', label: 'A', icon: 'home' }] }, options)
      // A desktop window: a rail beside the content (a row); none known: compact, a bar under it (a column)
      expect(await suite({ initialState: { viewport: { width: 1280, height: 800 } } })).toMatch(/^<div class="[^"]*flex-row/)
      expect(await suite({ initialState: {} })).toMatch(/^<div class="[^"]*flex-col/)
      expect(await suite({ initialState: { viewport: { width: -1, height: 800 } } })).toMatch(/^<div class="[^"]*flex-col/)
    })

    it('reports the viewport through useWindowSizeClass()', async () => {
      const app = createSSRApp({
        setup() {
          const { widthClass, heightClass } = lib.useWindowSizeClass()
          return () => h('p', `${widthClass.value} ${heightClass.value}`)
        },
      })
      app.use(lib.createM3UI({ initialState: { viewport: { width: 1280, height: 800 } } }))
      expect(await renderToString(app)).toBe('<p>large medium</p>')
    })

    it('reports a phone viewport through useDevice()', async () => {
      const render = async (width?: number) => {
        const app = createSSRApp({ setup: () => { const { isMobile } = lib.useDevice(); return () => h('p', String(isMobile.value)) } })
        app.use(lib.createM3UI(width ? { initialState: { viewport: { width, height: 800 } } } : {}))
        return renderToString(app)
      }
      expect(await render(390)).toBe('<p>true</p>')
      expect(await render(1280)).toBe('<p>false</p>')
      expect(await render()).toBe('<p>false</p>')
    })

    it('without it, keeps reporting the module defaults', async () => {
      expect(await state({ palette: 'red' })).toBe('system purple standard standard')
    })
  })

  it.each(['useTheme','useColorPalette', 'useDevice', 'useLocale', 'useWindowSizeClass', 'useToast', 'useNotification'] as const)(
    '%s() works in setup', async (name) => {
      const app = createSSRApp({
        setup() {
          ;(lib[name] as () => unknown)()
          return () => h('div')
        },
      })
      await expect(renderToString(app)).resolves.toBe('<div></div>')
    },
  )

  it('renders every directive, with the markers the CSS needs already in the HTML', async () => {
    const d = (name: string) => resolveDirective(name) as Directive
    const app = createSSRApp({
      render: () => h('div', [
        withDirectives(h('p', { id: 'skeleton' }, 'Ada'), [[d('skeleton'), true]]),
        withDirectives(h('p', { id: 'ring' }), [[d('focus-ring'), { within: true }]]),
        withDirectives(h('p', { id: 'layer' }), [[d('state-layer'), { dragged: true }]]),
        withDirectives(h('p'), [[d('ripple')], [d('reveal')], [d('tooltip'), 'Hi'], [d('scroll-elevation')], [d('long-press'), () => {}], [d('swipe'), () => {}], [d('click-outside'), () => {}], [d('sparkle')]]),
      ]),
    })
    app.use(lib.createM3UI())
    const html = await renderToString(app)
    expect(html).toContain('<p id="skeleton" data-m3-skeleton="pulse" aria-busy="true">Ada</p>')
    expect(html).toContain('data-m3-focus-ring="within"')
    expect(html).toContain('data-m3-state-layer="dragged"')
  })
})

describe('MLink on the server', () => {
  it('tells absolute links to the site itself from external ones with initialState.host', async () => {
    const render = (host?: string) => renderToString(createSSRApp({
      render: () => [
        h(lib.MLink, { href: 'https://example.com/docs' }, () => 'own'),
        h(lib.MLink, { href: 'https://other.org/' }, () => 'other'),
      ],
    }).use(lib.createM3UI({ initialState: { host } })))
    const withHost = await render('example.com')
    expect(withHost.match(/target="_blank"/g)?.length).toBe(1)
    expect(withHost).toMatch(/href="https:\/\/other\.org\/"[^>]*target="_blank"|target="_blank"[^>]*href="https:\/\/other\.org\/"/)
    expect((await render()).match(/target="_blank"/g)?.length).toBe(2)
  })
})

