import { getCurrentInstance, hasInjectionContext, inject, onBeforeUnmount, readonly, ref, type InjectionKey, type Ref } from 'vue'
import { ssrValue } from './_ssrState'

// Internal: `createM3UI({ dir })`, the page's direction as a server renders it
export const M3_DIR_KEY: InjectionKey<'ltr' | 'rtl'> = Symbol('m3-dir')
/**
 * Right-to-left helpers (internal). Layout mirrors through CSS logical properties (`ms-*`, `start-*`,
 * `text-start`…); what CSS can't mirror on its own (pointer math, `translateX`, directional icons) asks
 * `isRtl()` or uses the `m3-rtl:` variant (theme.css; unlike Tailwind's `rtl:`, it respects a nested `dir="ltr"`).
 */

/**
 * Material Symbols that point along the reading direction, mirrored in RTL like Android's auto-mirrored icons.
 * Media transport icons (play, skip, fast forward) are deliberately left out: M3 never mirrors those.
 */
export const MIRRORED_ICONS: ReadonlySet<string> = new Set([
  'arrow_back', 'arrow_back_ios', 'arrow_back_ios_new', 'arrow_forward', 'arrow_forward_ios',
  'arrow_left', 'arrow_right', 'arrow_left_alt', 'arrow_right_alt', 'trending_flat',
  'chevron_left', 'chevron_right', 'navigate_before', 'navigate_next', 'first_page', 'last_page',
  'keyboard_arrow_left', 'keyboard_arrow_right', 'keyboard_double_arrow_left', 'keyboard_double_arrow_right',
  'keyboard_tab', 'keyboard_backspace', 'backspace', 'subdirectory_arrow_left', 'subdirectory_arrow_right',
  'send', 'reply', 'reply_all', 'forward', 'undo', 'redo', 'menu_open', 'read_more',
  'format_indent_increase', 'format_indent_decrease', 'format_list_bulleted', 'format_list_numbered',
  'toc', 'notes', 'short_text', 'wrap_text', 'list', 'segment',
  'login', 'logout', 'exit_to_app', 'input', 'output', 'label', 'label_important',
  'call_made', 'call_received', 'call_missed_outgoing', 'start', 'help', 'help_outline',
])

/** Whether `el` (or the document, without one) lays out right to left */
export function isRtl(el?: Element | null): boolean {
  if (typeof window === 'undefined') return false
  const target = el ?? document.documentElement
  if (getComputedStyle(target).direction === 'rtl') return true
  // DOMs without a style engine (happy-dom) report ltr whatever dir says: go by the nearest dir attribute
  return target.closest('[dir]')?.getAttribute('dir') === 'rtl'
}


const docRtl = ref(false)
let observer: MutationObserver | null = null
let users = 0

/**
 * Whether the page reads right to left, kept up to date when the `dir` attribute of `<html>` or `<body>`
 * changes. For things decided at render time (which edge a drawer sits on); pointer math should ask
 * `isRtl(el)` at the event instead, which also sees a `dir` set on a closer ancestor. Server-rendered apps pass
 * `createM3UI({ dir })`, which the server renders and hydration starts from.
 */
export function useDocumentRtl(): Readonly<Ref<boolean>> {
  // With `createM3UI({ dir })`: what the server renders, and the client's first frame while hydrating
  const dir = hasInjectionContext() ? inject(M3_DIR_KEY, undefined) : undefined
  const initial = dir === undefined ? undefined : dir === 'rtl'
  if (typeof window === 'undefined') return ssrValue(docRtl, initial)
  const update = () => { docRtl.value = isRtl(document.body ?? document.documentElement) }
  if (users++ === 0) {
    update()
    observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['dir'] })
    if (document.body) observer.observe(document.body, { attributes: true, attributeFilter: ['dir'] })
  }
  if (getCurrentInstance()) {
    onBeforeUnmount(() => {
      if (--users === 0) { observer?.disconnect(); observer = null }
    })
  }
  return ssrValue(readonly(docRtl) as Ref<boolean>, initial)
}

/**
 * The key as if the layout were left to right: ArrowLeft and ArrowRight swap when `el` lays out right to left,
 * so "ArrowRight" keeps meaning "next" in a row of items that flex has mirrored
 */
export function logicalKey(e: KeyboardEvent, el?: Element | null): string {
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && isRtl(el)) return e.key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft'
  return e.key
}
