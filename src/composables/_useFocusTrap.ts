import { getCurrentInstance, nextTick, onBeforeUnmount, watch } from 'vue'

/*
 * Internal (not exported from index.ts): keyboard focus for modal surfaces (dialogs, modal sheets and drawers), as
 * the ARIA dialog pattern asks:
 *  - on open, focus moves inside: to an element marked `autofocus` / `data-autofocus`, else the first focusable
 *    one, else the surface itself (made focusable with tabindex -1);
 *  - while open, Tab and Shift+Tab cycle inside it (only the top-most surface traps, so a select's modal or a
 *    confirm opened from a dialog takes over and hands back);
 *  - on close, focus returns to what had it before (the button that opened it), unless the user already moved it
 *    somewhere else.
 */

const FOCUSABLE = [
  'a[href]', 'area[href]', 'button:not([disabled])', 'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])', 'textarea:not([disabled])', 'iframe', 'audio[controls]', 'video[controls]',
  '[contenteditable]:not([contenteditable="false"])', '[tabindex]:not([tabindex="-1"])',
].join(',')

/** The elements Tab reaches inside `root`, in order (skipping inert, hidden and disabled ones) */
export function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.tabIndex >= 0 && !el.closest('[inert], [hidden]') && getComputedStyle(el).visibility !== 'hidden',
  )
}

const stack: symbol[] = []
let listening = false
const handlers = new Map<symbol, (e: KeyboardEvent) => void>()

function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Tab' || !stack.length) return
  handlers.get(stack[stack.length - 1]!)?.(e)
}

export interface FocusTrapOptions {
  /** What gets focus on open, instead of the first autofocus / focusable element */
  initialFocus?: () => HTMLElement | null | undefined
  /** Return focus to the element that had it before opening (default true) */
  restoreFocus?: boolean
}

/**
 * Traps keyboard focus in `container()` while `active()` is true; see the file comment. `container` is read after
 * the DOM updates, so a surface rendered by the same `v-if` that `active` drives is already there.
 */
export function useFocusTrap(
  container: () => HTMLElement | null | undefined,
  active: () => boolean,
  options: FocusTrapOptions = {},
) {
  const key = Symbol('focus-trap')
  let previous: HTMLElement | null = null
  let held = false
  // The surface as it was while open: on close its ref is already cleared while a leave animation still shows it
  let lastRoot: HTMLElement | null = null

  function trapTab(e: KeyboardEvent) {
    const root = container()
    if (root) lastRoot = root
    if (!root) return
    const items = focusableIn(root)
    const current = document.activeElement as HTMLElement | null
    if (!items.length) {
      e.preventDefault()
      root.focus()
      return
    }
    const first = items[0]!
    const last = items[items.length - 1]!
    if (!current || !root.contains(current)) {
      // Focus had escaped (a click on the scrim, a teleported popup that closed): bring it back
      e.preventDefault()
      ;(e.shiftKey ? last : first).focus()
    } else if (e.shiftKey && (current === first || current === root)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && current === last) {
      e.preventDefault()
      first.focus()
    }
  }

  function focusInitial() {
    const root = container()
    if (!root) return
    lastRoot = root
    // Something inside already took focus while mounting (an input focusing itself): leave it
    if (root.contains(document.activeElement)) return
    const target =
      options.initialFocus?.() ??
      root.querySelector<HTMLElement>('[autofocus], [data-autofocus]') ??
      focusableIn(root)[0]
    if (target) target.focus({ preventScroll: true })
    else {
      if (!root.hasAttribute('tabindex')) root.setAttribute('tabindex', '-1')
      root.focus({ preventScroll: true })
    }
  }

  function start() {
    if (held || typeof document === 'undefined') return
    held = true
    previous = document.activeElement as HTMLElement | null
    stack.push(key)
    handlers.set(key, trapTab)
    if (!listening) {
      document.addEventListener('keydown', onKeydown)
      listening = true
    }
    nextTick(focusInitial)
  }

  function stop() {
    if (!held) return
    held = false
    const i = stack.lastIndexOf(key)
    if (i >= 0) stack.splice(i, 1)
    handlers.delete(key)
    if (!stack.length && listening) {
      document.removeEventListener('keydown', onKeydown)
      listening = false
    }
    const back = previous
    previous = null
    if (options.restoreFocus === false || !back) return
    // Restore only when focus is still ours to give: inside the closing surface, or dropped on <body> because the
    // surface was removed. A click that closed it by landing on another control keeps that control focused.
    nextTick(() => {
      const now = document.activeElement
      const root = container() ?? lastRoot
      lastRoot = null
      const ours = !now || now === document.body || !now.isConnected || (root && root.contains(now))
      if (ours && back.isConnected) back.focus({ preventScroll: true })
    })
  }

  watch(() => !!active(), (on) => (on ? start() : stop()), { immediate: true, flush: 'post' })
  if (getCurrentInstance()) onBeforeUnmount(stop)

  return { focusFirst: focusInitial }
}
