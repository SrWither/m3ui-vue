import { ref, createApp, h, watch } from 'vue'
import MSnackbar from '../components/MSnackbar.vue'

export type ToastVariant = 'info' | 'success' | 'warning' | 'error'
export type ToastPosition =
  | 'top-left' | 'top-center' | 'top-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right'

export interface ToastAction { label: string; onClick: () => void }

export interface Toast {
  id: number
  message: string
  /** Second line under the message, in a smaller, quieter style (the message then reads as a title) */
  description?: string
  variant: ToastVariant
  duration: number
  loading?: boolean
  action?: ToastAction
  icon?: string | null  // null = suppress icon entirely
  color?: string
  count: number         // ≥ 2 → show badge
}

let nextId = 1
let mounted = false
const timers = new Map<number, ReturnType<typeof setTimeout>>()

const toasts = ref<Toast[]>([])
const position = ref<ToastPosition>('bottom-center')
// Most toasts on screen at once (0 = no limit): showing one more dismisses the oldest that isn't loading
const max = ref(0)

function ensureMounted() {
  if (mounted || typeof document === 'undefined') return
  mounted = true
  const container = document.createElement('div')
  container.id = 'm3-toast-host'
  document.body.appendChild(container)
  createApp({ render: () => h(MSnackbar) }).mount(container)
}

function dismiss(id: number) {
  const timer = timers.get(id)
  if (timer) { clearTimeout(timer); timers.delete(id) }
  toasts.value = toasts.value.filter((t) => t.id !== id)
}

export interface ToastOptions {
  /** Second line under the message (the message then reads as a title) */
  description?: string
  duration?: number
  loading?: boolean
  action?: ToastAction
  icon?: string | null
  color?: string
}

function show(
  message: string,
  variant: ToastVariant = 'info',
  options: number | ToastOptions = {},
) {
  // On the server there's no host to show it, and the list is module state shared by every request: a toast
  // queued there would leak into other users' pages. Toasts are a client thing; -1 is an id nothing matches.
  if (typeof document === 'undefined') return -1
  ensureMounted()
  const opts = typeof options === 'number' ? { duration: options } : options
  const isLoading = opts.loading ?? false

  // Dedup: identical non-loading, non-action toasts increment count instead of stacking
  if (!isLoading && !opts.action) {
    const existing = toasts.value.find(
      t => t.message === message && t.description === opts.description && t.variant === variant && !t.loading && !t.action,
    )
    if (existing) {
      existing.count++
      const old = timers.get(existing.id)
      if (old) clearTimeout(old)
      if (existing.duration > 0)
        timers.set(existing.id, setTimeout(() => dismiss(existing.id), existing.duration))
      return existing.id
    }
  }

  const id = nextId++
  const duration = isLoading ? 0 : (opts.duration ?? (variant === 'error' ? 6000 : 4000))
  toasts.value.push({ id, message, description: opts.description, variant, duration, loading: isLoading, action: opts.action, icon: opts.icon, color: opts.color, count: 1 })
  if (duration > 0) timers.set(id, setTimeout(() => dismiss(id), duration))
  enforceMax()
  return id
}

function enforceMax() {
  if (max.value <= 0) return
  // Loading toasts stand for work in progress, so they're never pushed out; the oldest of the rest go first
  while (toasts.value.length > max.value) {
    const oldest = toasts.value.find((t) => !t.loading)
    if (!oldest) break
    dismiss(oldest.id)
  }
}

// Lowering the limit with toasts on screen trims them right away
watch(max, () => enforceMax())

function update(id: number, patch: Partial<Omit<Toast, 'id'>>) {
  const t = toasts.value.find((t) => t.id === id)
  if (!t) return
  Object.assign(t, patch)
  if ('loading' in patch && !patch.loading) {
    const timer = timers.get(id)
    if (timer) clearTimeout(timer)
    const dur = patch.duration ?? 4000
    if (dur > 0) {
      t.duration = dur
      timers.set(id, setTimeout(() => dismiss(id), dur))
    }
  }
}

function loading(msg: string, opts?: Omit<ToastOptions, 'loading'>) {
  return show(msg, 'info', { ...opts, loading: true })
}

const success = (msg: string, opts?: ToastOptions) => show(msg, 'success', opts ?? {})
const error = (msg: string, opts?: ToastOptions) => show(msg, 'error', opts ?? {})
const warning = (msg: string, opts?: ToastOptions) => show(msg, 'warning', opts ?? {})
const info = (msg: string, opts?: ToastOptions) => show(msg, 'info', opts ?? {})

export function useToast() {
  return { toasts, position, max, show, success, error, warning, info, loading, update, dismiss }
}
