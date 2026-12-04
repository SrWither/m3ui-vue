import { describe, it, expect } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import MMenu from '../components/MMenu.vue'
import MMenuItem from '../components/MMenuItem.vue'
import MMenuDivider from '../components/MMenuDivider.vue'

// Reported from a Nuxt app: an expressive MMenu with `<MMenuDivider gap />` logged "Hydration node mismatch" (and
// doubled its item labels) on the first click. The groups were rendered through `<component :is="() => group">`, a
// new component type on every render.
describe('MMenu after SSR hydration', () => {
  it('opens an expressive grouped menu without hydration mismatches', async () => {
    const App = defineComponent({
      setup: () => () =>
        h(MMenu, { variant: 'expressive' }, {
          trigger: () => h('button', { class: 'trigger' }, 'open'),
          default: () => [h(MMenuItem, null, () => 'Cut'), h(MMenuDivider, { gap: true }), h(MMenuItem, null, () => 'Paste')],
        }),
    })
    const ctx: { teleports?: Record<string, string> } = {}
    const html = await renderToString(createSSRApp(App), ctx)
    // As Nuxt does: teleports to body are prepended to it
    document.body.innerHTML = `${ctx.teleports?.body ?? ''}<div id="app">${html}</div>`

    const warnings: string[] = []
    const app = createSSRApp(App)
    app.config.warnHandler = (msg) => warnings.push(msg)
    app.mount('#app')
    await nextTick()
    document.querySelector<HTMLElement>('.trigger')!.click()
    await nextTick()
    await new Promise((r) => setTimeout(r, 50))

    expect(warnings.filter((w) => /hydration/i.test(w))).toEqual([])
    // Each label once (the mismatch left "CutCut")
    const text = document.body.textContent ?? ''
    expect(text.match(/Cut/g)).toHaveLength(1)
    expect(text.match(/Paste/g)).toHaveLength(1)
    app.unmount()
  })
})
