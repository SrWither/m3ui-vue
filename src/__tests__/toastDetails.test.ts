import { describe, it, expect, beforeEach } from 'vitest'
import { nextTick } from 'vue'
import { useToast } from '../composables/useToast'

describe('useToast description and max', () => {
  const t = useToast()
  beforeEach(() => {
    t.max.value = 0
    for (const x of [...t.toasts.value]) t.dismiss(x.id)
  })

  it('keeps a description and renders it under the message', async () => {
    t.success('Saved', { description: 'Your changes are live' })
    expect(t.toasts.value[0]).toMatchObject({ message: 'Saved', description: 'Your changes are live' })
    await nextTick(); await nextTick()
    const host = document.getElementById('m3-toast-host')!
    expect(host.textContent).toContain('Your changes are live')
  })

  it('same message with another description is a separate toast', () => {
    t.info('Upload', { description: 'a.png' })
    t.info('Upload', { description: 'b.png' })
    t.info('Upload', { description: 'b.png' })
    expect(t.toasts.value.map((x) => [x.description, x.count])).toEqual([['a.png', 1], ['b.png', 2]])
  })

  it('max dismisses the oldest, never a loading one', async () => {
    t.max.value = 2
    const l = t.loading('Syncing')
    t.info('one')
    t.info('two')
    expect(t.toasts.value.map((x) => x.message)).toEqual(['Syncing', 'two'])
    t.info('three')
    t.info('four')
    t.max.value = 1
    await nextTick()
    expect(t.toasts.value.map((x) => x.id)).toEqual([l])
  })
})
