import { describe, it, expect, vi, afterEach } from 'vitest'
import { useToast } from '../composables/useToast'
import { useNotification } from '../composables/useNotification'

afterEach(() => vi.unstubAllGlobals())

describe('toasts on the server', () => {
  it('show() does nothing without a document (no shared module state, no timers)', () => {
    const toast = useToast()
    const notes = useNotification()
    const before = toast.toasts.value.length
    const beforeN = notes.notifications.value.length
    vi.stubGlobal('document', undefined)
    expect(toast.show('leaks?', 'info')).toBe(-1)
    expect(notes.show('leaks?')).toBe(-1)
    vi.unstubAllGlobals()
    expect(toast.toasts.value.length).toBe(before)
    expect(notes.notifications.value.length).toBe(beforeN)
  })
})
