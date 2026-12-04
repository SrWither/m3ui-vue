import { describe, it, expect, vi, afterEach } from 'vitest'
import { nextTick } from 'vue'
import { useConfirm } from '../composables/useConfirm'

const flush = async () => { for (let i = 0; i < 4; i++) await nextTick() }
const buttons = () => [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button, .dialog-box button')]
const byText = (t: string) => buttons().find((b) => b.textContent?.trim() === t)!

describe('useConfirm', () => {
  // Let the host's swap timer run, or the next test's dialog would queue behind a closed one
  afterEach(() => { vi.runAllTimers(); vi.useRealTimers() })

  it('resolves true on confirm and false on cancel, one dialog at a time', async () => {
    vi.useFakeTimers()
    const { confirm } = useConfirm()
    const first = confirm({ title: 'Delete file?', message: 'It goes for good.', confirmLabel: 'Delete', danger: true })
    const second = confirm({ title: 'Leave?', message: 'Unsaved changes.' })
    await flush()
    expect(document.body.textContent).toContain('Delete file?')
    expect(document.body.textContent).not.toContain('Leave?')
    byText('Delete').click()
    expect(await first).toBe(true)
    vi.advanceTimersByTime(200)
    await flush()
    expect(document.body.textContent).toContain('Leave?')
    byText('Cancel').click()
    expect(await second).toBe(false)
  })

  it('waits for onConfirm and stays open when it throws', async () => {
    vi.useFakeTimers()
    const { confirm } = useConfirm()
    vi.advanceTimersByTime(500)
    await flush()
    let fail = true
    const onConfirm = vi.fn(async () => { if (fail) throw new Error('offline') })
    const p = confirm({ title: 'Sync now?', message: 'x', confirmLabel: 'Sync', onConfirm })
    await flush()
    byText('Sync').click()
    await flush()
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(document.body.textContent).toContain('Sync now?')
    fail = false
    byText('Sync').click()
    expect(await p).toBe(true)
  })
})
