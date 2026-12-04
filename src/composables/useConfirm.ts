import { createApp, defineComponent, h, ref } from 'vue'
import MConfirmDialog from '../components/MConfirmDialog.vue'

export interface ConfirmOptions {
  /** Dialog title */
  title: string
  /** The question or what will happen */
  message: string
  /** Confirm button label; the locale's `confirm` when omitted */
  confirmLabel?: string
  /** Cancel button label; the locale's `cancel` when omitted */
  cancelLabel?: string
  /** Error color on the confirm button, for destructive actions */
  danger?: boolean
  /**
   * Work to do on confirm, with the dialog still open: the button shows a spinner until it settles, then the promise
   * resolves `true`. If it throws, the dialog stays open so the user can retry or cancel; the error isn't passed on,
   * so report it from inside `onConfirm` (a toast, say)
   */
  onConfirm?: () => unknown
}

interface Request {
  id: number
  options: ConfirmOptions
  resolve: (ok: boolean) => void
}

// Module-level, like useToast: one host for the whole app, mounted on first use
const queue: Request[] = []
const current = ref<Request | null>(null)
const open = ref(false)
const busy = ref(false)
let nextId = 1
let mounted = false
// MDialog's leave transition (150ms) plays out before the next queued dialog takes the host
const SWAP_DELAY = 180

const ConfirmHost = defineComponent({
  name: 'MConfirmHost',
  setup() {
    return () => {
      const req = current.value
      if (!req) return null
      const o = req.options
      return h(MConfirmDialog, {
        key: req.id,
        modelValue: open.value,
        title: o.title,
        message: o.message,
        confirmLabel: o.confirmLabel,
        cancelLabel: o.cancelLabel,
        danger: o.danger,
        loading: busy.value,
        'onUpdate:modelValue': (v: boolean) => { if (!v && !busy.value) settle(false) },
        onConfirm: () => accept(),
      })
    }
  },
})

function ensureMounted() {
  if (mounted || typeof document === 'undefined') return
  mounted = true
  const container = document.createElement('div')
  container.id = 'm3-confirm-host'
  document.body.appendChild(container)
  createApp({ render: () => h(ConfirmHost) }).mount(container)
}

function showNext() {
  const next = queue.shift()
  current.value = next ?? null
  open.value = !!next
}

function settle(ok: boolean) {
  const req = current.value
  if (!req || !open.value) return
  open.value = false
  busy.value = false
  req.resolve(ok)
  setTimeout(() => { if (!open.value) showNext() }, SWAP_DELAY)
}

async function accept() {
  const req = current.value
  if (!req || busy.value) return
  if (!req.options.onConfirm) return settle(true)
  busy.value = true
  try {
    await req.options.onConfirm()
  } catch {
    busy.value = false
    return
  }
  settle(true)
}

/**
 * Asks with an `MConfirmDialog` and resolves `true` (confirmed) or `false` (cancelled, Escape, the close button or
 * the scrim). Calls made while one is open wait their turn. On the server it resolves `false` at once.
 */
function confirm(options: ConfirmOptions): Promise<boolean> {
  if (typeof document === 'undefined') return Promise.resolve(false)
  ensureMounted()
  return new Promise<boolean>((resolve) => {
    queue.push({ id: nextId++, options, resolve })
    if (!current.value) showNext()
  })
}

/** Promise-based confirmation dialogs, without placing a dialog or wiring a v-model: `if (await confirm({…})) …` */
export function useConfirm() {
  return { confirm }
}
