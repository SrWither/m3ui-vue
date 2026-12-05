<script lang="ts">
// Teleports its content (to <body> by default) like <Teleport>, keeping the MScheme it was rendered in: content
// moved out of an MScheme's element would otherwise read the app's palette. Inside one, the content gets a
// `display: contents` wrapper carrying the scheme (its tokens, data-palette, dark class); elsewhere it's moved as is.
// Every overlay of the library teleports through this, so new ones get it for free.
// A render function, not a template: a compiled v-if/v-else around <slot> inside <Teleport> renders differently on
// the server and in the browser, and hydration reported a mismatch (MFab, MContainerTransform).
import { Teleport, defineComponent, h, inject, type Component, type PropType } from 'vue'
import { SCHEME_SCOPE_KEY } from '../composables/_schemeScope'

export default defineComponent({
  name: 'MPortal',
  inheritAttrs: false,
  props: {
    to: { type: [String, Object] as PropType<string | HTMLElement>, default: 'body' },
    disabled: Boolean,
    defer: Boolean,
  },
  setup(props, { slots }) {
    const scope = inject(SCHEME_SCOPE_KEY, null)
    return () => {
      const content = slots.default?.()
      const s = scope?.value
      return h(
        Teleport as unknown as Component,
        { to: props.to, disabled: props.disabled, defer: props.defer },
        s
          ? [h('div', { class: ['m3-scheme', s.class], 'data-palette': s.palette, style: [s.style, { display: 'contents' }] }, content)]
          : content,
      )
    }
  },
})
</script>
