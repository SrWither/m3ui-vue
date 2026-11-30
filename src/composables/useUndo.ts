import { computed, getCurrentInstance, getCurrentScope, onMounted, onScopeDispose, shallowRef, toValue, type MaybeRefOrGetter } from 'vue'
import { useToast } from './useToast'
import { useLocale } from './useLocale'

/** One undoable action for `useUndo().run()` */
export interface UndoableAction {
  /** Does it (also called again on redo) */
  do: () => void | Promise<void>
  /** Reverts it */
  undo: () => void | Promise<void>
  /** What it did, shown in the snackbar with an "Undo" button ("Message archived"). Without it, no snackbar */
  label?: string
  /**
   * Makes it final once it can't be undone from the snackbar any more (the snackbar closed, or another action
   * replaced it): the call to your server, say, while `do` only hid the item. Not called if it was undone
   */
  commit?: () => void | Promise<void>
}

export interface UseUndoOptions {
  /** Most actions kept for undo (default 50) */
  limit?: number
  /**
   * Ctrl/Cmd+Z undoes and Ctrl/Cmd+Shift+Z or Ctrl+Y redo, unless the focus is in a text field (which keeps its
   * own undo). `true` listens on the window; pass an element (or ref) to listen only inside it. Default true
   */
  keyboard?: boolean | MaybeRefOrGetter<HTMLElement | null | undefined>
  /** How long the snackbar stays, in ms (default 6000) */
  duration?: number
  /**
   * Shows the snackbar yourself, e.g. with `MScaffold`'s `showSnackbar()`: resolve to true if the user pressed
   * Undo. Defaults to `useToast()`
   */
  notify?: (label: string, undoLabel: string, duration: number) => Promise<boolean>
}

interface Entry extends UndoableAction { committed: boolean }

/**
 * Undo and redo for your app's actions, with M3's "Undo" snackbar after each one (Gmail's "Conversation
 * archived · Undo"). `run()` does an action and remembers how to revert it; `undo()`/`redo()` walk the history,
 * also from the keyboard. With `commit`, an action can wait to become final until its snackbar is gone.
 */
export function useUndo(options: UseUndoOptions = {}) {
  const limit = options.limit ?? 50
  const duration = options.duration ?? 6000
  const locale = useLocale()
  const toast = useToast()
  const past = shallowRef<Entry[]>([])
  const future = shallowRef<Entry[]>([])
  // The action whose snackbar is on screen: committing waits for it
  let pending: Entry | null = null
  let pendingToast: number | null = null

  async function commit(entry: Entry | null) {
    if (!entry || entry.committed) return
    entry.committed = true
    await entry.commit?.()
  }

  function defaultNotify(label: string, undoLabel: string, ms: number) {
    return new Promise<boolean>((resolve) => {
      let undone = false
      pendingToast = toast.show(label, 'info', {
        duration: ms,
        icon: null,
        action: { label: undoLabel, onClick: () => { undone = true; resolve(true) } },
      })
      setTimeout(() => { if (!undone) resolve(false) }, ms + 50)
    })
  }

  /** Does the action and adds it to the history (clearing what could be redone) */
  async function run(action: UndoableAction) {
    // A new action ends the previous one's chance to be undone from its snackbar
    if (pending) {
      await commit(pending)
      if (pendingToast != null) toast.dismiss(pendingToast)
      pending = null
      pendingToast = null
    }
    await action.do()
    const entry: Entry = { ...action, committed: !action.commit }
    past.value = [...past.value, entry].slice(-limit)
    future.value = []
    if (!action.label) {
      await commit(entry)
      return
    }
    pending = entry
    const undone = await (options.notify ?? defaultNotify)(action.label, locale.undo, duration)
    if (pending !== entry) return
    pending = null
    pendingToast = null
    if (undone) await undo()
    else await commit(entry)
  }

  /** Reverts the last action */
  async function undo() {
    const entry = past.value[past.value.length - 1]
    if (!entry) return
    past.value = past.value.slice(0, -1)
    if (pending === entry) {
      pending = null
      if (pendingToast != null) toast.dismiss(pendingToast)
      pendingToast = null
    }
    await entry.undo()
    future.value = [...future.value, entry]
  }

  /** Does again the last undone action */
  async function redo() {
    const entry = future.value[future.value.length - 1]
    if (!entry) return
    future.value = future.value.slice(0, -1)
    await entry.do()
    past.value = [...past.value, entry]
    // Redone, it's final straight away (there's no snackbar to wait for)
    entry.committed = false
    await commit(entry)
  }

  /** Forgets the history, committing whatever is still waiting */
  async function clear() {
    await commit(pending)
    pending = null
    past.value = []
    future.value = []
  }

  // Keyboard
  function onKeydown(e: KeyboardEvent) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return
    const target = e.target as HTMLElement | null
    if (target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return
    const key = e.key.toLowerCase()
    if (key === 'z' && !e.shiftKey) { e.preventDefault(); undo() }
    else if ((key === 'z' && e.shiftKey) || (key === 'y' && e.ctrlKey)) { e.preventDefault(); redo() }
  }
  const keyboard = options.keyboard ?? true
  let listening: EventTarget | null = null
  if (keyboard !== false && typeof window !== 'undefined') {
    const listen = () => {
      listening = keyboard === true ? window : (toValue(keyboard) ?? null)
      listening?.addEventListener('keydown', onKeydown as EventListener)
    }
    // An element ref exists once the component is mounted
    if (keyboard !== true && getCurrentInstance()) onMounted(listen)
    else listen()
  }
  if (getCurrentScope()) {
    onScopeDispose(() => {
      listening?.removeEventListener('keydown', onKeydown as EventListener)
      listening = null
      commit(pending)
    })
  }

  return {
    run,
    undo,
    redo,
    clear,
    /** Whether there's something to undo / redo */
    canUndo: computed(() => past.value.length > 0),
    canRedo: computed(() => future.value.length > 0),
  }
}
