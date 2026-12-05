<script setup lang="ts">
/**
 * A text link. With `to` it's a vue-router `RouterLink` (or a plain `<a href>` in an app without vue-router); with
 * `href`, always an `<a>`. Links to another site are detected: they get `rel="noopener noreferrer"`, open in a new
 * tab (`newTab` decides), show the `open_in_new` icon and tell screen readers they open a new tab. `download`
 * makes it a download link with its icon; `disabled` keeps the text but turns the link off.
 *
 * @slot default The link text
 * @event click The native click (not emitted while disabled)
 */
import { computed, getCurrentInstance } from 'vue'
import MIcon from './MIcon.vue'
import { useLocale } from '../composables/useLocale'
import type { ItemLink } from '../composables/_useItemLink'
import { initialState } from '../composables/_ssrState'

const props = withDefaults(defineProps<{
  /** A vue-router location: a RouterLink with vue-router, an `<a href>` (string only) without it */
  to?: ItemLink
  /** A plain URL, always rendered as `<a href>` */
  href?: string
  /**
   * Whether it leads to another site. Detected from the URL (an absolute `http(s)` URL on another host); set it to
   * override. External links get `rel="noopener noreferrer"` and, by default, a new tab and the `open_in_new` icon
   */
  external?: boolean
  /** Open in a new tab (`target="_blank"`, with `noopener`). Defaults to `true` for external links */
  newTab?: boolean
  /** A file to download: `true`, or the file name to save it as. Shows the `download` icon */
  download?: boolean | string
  /** Leading Material Symbol */
  icon?: string
  /** Trailing Material Symbol; `false` hides the automatic `open_in_new` / `download` one */
  trailingIcon?: string | false
  /** Text color: a color role, or `inherit` to take the surrounding text's color */
  color?: 'primary' | 'secondary' | 'tertiary' | 'error' | 'inherit'
  /**
   * `always` (default; links inside running text should be told apart by more than color), `hover`, or `none` for
   * links that are already clearly links (a nav list, a footer)
   */
  underline?: 'always' | 'hover' | 'none'
  /** Shows the text dimmed and turns the link off (no navigation, out of the tab order) */
  disabled?: boolean
  /** With `to` and vue-router: replace the current history entry instead of adding one */
  replace?: boolean
}>(), {
  external: undefined,
  newTab: undefined,
  download: false,
  trailingIcon: undefined,
  color: 'primary',
  underline: 'always',
  disabled: false,
  replace: false,
})

const emit = defineEmits<{ click: [MouseEvent] }>()
const t = useLocale()
const hasRouter = !!getCurrentInstance()?.appContext.components.RouterLink
// On the server there's no window.location: the host from createM3UI({ initialState: { host } }) (the Nuxt module
// passes the request's), else every absolute link counts as external
const serverHost = typeof window === 'undefined' ? initialState()?.host : undefined

const url = computed(() => props.href ?? (typeof props.to === 'string' ? props.to : undefined))

const isExternal = computed(() => {
  if (props.external !== undefined) return props.external
  const u = url.value
  if (!u || !/^(https?:)?\/\//i.test(u)) return false
  if (typeof window === 'undefined') {
    if (!serverHost) return true
    try { return new URL(u, `http://${serverHost}/`).host.toLowerCase() !== serverHost } catch { return true }
  }
  try { return new URL(u, window.location.href).host !== window.location.host } catch { return false }
})
const opensNewTab = computed(() => !props.disabled && (props.newTab ?? isExternal.value))
const isDownload = computed(() => props.download !== false)

const tag = computed(() => {
  if (props.disabled) return 'a'
  if (props.to !== undefined && props.href === undefined && hasRouter && !isExternal.value) return 'RouterLink'
  return 'a'
})

const linkAttrs = computed(() => {
  if (props.disabled) return { role: 'link', 'aria-disabled': 'true', tabindex: -1 }
  if (tag.value === 'RouterLink') {
    return { to: props.to, replace: props.replace || undefined, target: opensNewTab.value ? '_blank' : undefined }
  }
  const rel = [isExternal.value && 'noopener noreferrer', !isExternal.value && opensNewTab.value && 'noopener']
    .filter(Boolean).join(' ')
  return {
    href: url.value,
    target: opensNewTab.value ? '_blank' : undefined,
    rel: rel || undefined,
    download: isDownload.value ? (typeof props.download === 'string' ? props.download : '') : undefined,
  }
})

const trailing = computed(() => {
  if (props.trailingIcon === false) return undefined
  if (props.trailingIcon) return props.trailingIcon
  if (isDownload.value) return 'download'
  if (isExternal.value && opensNewTab.value) return 'open_in_new'
  return undefined
})

const colorClass: Record<string, string> = {
  primary: 'text-primary decoration-primary/60',
  secondary: 'text-secondary decoration-secondary/60',
  tertiary: 'text-tertiary decoration-tertiary/60',
  error: 'text-error decoration-error/60',
  inherit: 'text-inherit decoration-current/60',
}
const underlineClass: Record<string, string> = {
  always: 'underline hover:decoration-current',
  hover: 'no-underline hover:underline',
  none: 'no-underline',
}

function onClick(e: MouseEvent) {
  if (props.disabled) {
    e.preventDefault()
    return
  }
  emit('click', e)
}
</script>

<template>
  <component
    :is="tag"
    v-bind="linkAttrs"
    class="m3-link rounded-[2px] underline-offset-[0.2em] decoration-[0.08em] transition-colors duration-150 outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-secondary"
    :class="disabled ? 'cursor-not-allowed text-on-surface/38 no-underline' : [colorClass[color], underlineClass[underline], 'cursor-pointer']"
    @click="onClick"
  >
    <MIcon v-if="icon" :name="icon" aria-hidden="true" class="me-[0.2em] align-[-0.2em] !text-[1.15em]" />
    <slot />
    <MIcon v-if="trailing" :name="trailing" aria-hidden="true" class="ms-[0.15em] align-[-0.12em] !text-[1em]" />
    <span v-if="opensNewTab" class="sr-only">({{ t.opensInNewTab }})</span>
  </component>
</template>
