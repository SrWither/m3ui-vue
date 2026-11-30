import { describe, it, expect, afterEach, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import MScaffold from '../components/MScaffold.vue'
import MAvatarGroup from '../components/MAvatarGroup.vue'
import MReactions, { type Reaction } from '../components/MReactions.vue'
import MCommentThread from '../components/MCommentThread.vue'
import MVirtualList from '../components/MVirtualList.vue'
import MListItem from '../components/MListItem.vue'
import { useUndo } from '../composables/useUndo'
import type { CommentItem } from '../components/_commentThread'

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('MScaffold', () => {
  it('lays out the bars, the content and the FAB, and hands the content element to the top bar', async () => {
    let target: HTMLElement | null = null
    wrapper = mount(MScaffold, {
      slots: {
        topBar: (p: { scrollTarget: HTMLElement | null }) => { target = p.scrollTarget; return h('header', 'Top') },
        default: () => h('p', { class: 'content' }, 'Body'),
        bottomBar: () => h('nav', 'Bottom'),
        fab: () => h('button', { class: 'fab' }, '+'),
      },
      attachTo: document.body,
    })
    await nextTick()
    await nextTick()
    expect(wrapper.classes()).toContain('m3-scaffold')
    expect(target).toBe(wrapper.find('.content').element.parentElement)
    expect(wrapper.find('.fab').element.parentElement!.style.bottom).toBe('16px')
  })

  it('shows snackbars one at a time and resolves with how they closed', async () => {
    vi.useFakeTimers()
    wrapper = mount(MScaffold, { global: { stubs: { transition: false } } })
    const s = wrapper.vm as unknown as { showSnackbar: (m: string, o?: object) => Promise<string> }
    const first = s.showSnackbar('Archived', { actionLabel: 'Undo' })
    const second = s.showSnackbar('Saved')
    await nextTick()
    expect(wrapper.text()).toContain('Archived')
    expect(wrapper.text()).not.toContain('Saved')
    await wrapper.findAll('button').find((b) => b.text() === 'Undo')!.trigger('click')
    expect(first).toBeTruthy()
    await expect(first).resolves.toBe('action')
    vi.advanceTimersByTime(150)
    await nextTick()
    expect(wrapper.text()).toContain('Saved')
    // Short: 4 seconds
    vi.advanceTimersByTime(4000)
    await expect(second).resolves.toBe('dismissed')
  })
})

describe('MScaffold FAB', () => {
  it('moves up out of the way of a snackbar (as in Gmail), and back down after', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(48)
    wrapper = mount(MScaffold, { slots: { fab: () => h('button', { class: 'fab' }, '+') }, global: { stubs: { transition: false } } })
    const fab = () => wrapper!.find('.fab').element.parentElement as HTMLElement
    expect(fab().style.transform).toBe('translateY(0px)')
    ;(wrapper.vm as unknown as { showSnackbar: (m: string) => void }).showSnackbar('Saved')
    await nextTick()
    await nextTick()
    // 12px margin + 48px snackbar + 16px gap above it, from the FAB's 16px
    expect(fab().style.transform).toBe('translateY(-60px)')
    ;(wrapper.vm as unknown as { dismissSnackbar: () => void }).dismissSnackbar()
    await nextTick()
    expect(fab().style.transform).toBe('translateY(0px)')
  })
})

describe('MAvatarGroup', () => {
  const people = ['Ana Torres', 'Luis Gómez', 'Marta Ruiz', 'Sofía Lima', 'Pablo Díaz', 'Eva Flores'].map((name) => ({ name }))

  it('shows max − 1 avatars plus "+N" for the rest, with initials', async () => {
    wrapper = mount(MAvatarGroup, { props: { items: people, max: 4 } })
    const items = wrapper.findAll('.m3-avatar-group-item')
    expect(items).toHaveLength(4)
    expect(items[0]!.text()).toBe('AT')
    expect(items[3]!.text()).toBe('+3')
    expect(items[3]!.attributes('aria-label')).toBe('3 more')
    await items[3]!.trigger('click')
    expect(wrapper.emitted('more')![0]![0]).toHaveLength(3)
  })

  it('shows everyone when they fit, with photos and presence dots', () => {
    wrapper = mount(MAvatarGroup, { props: { items: [{ name: 'Ana', src: 'a.png', status: 'online' }, { name: 'Luis' }] } })
    expect(wrapper.findAll('.m3-avatar-group-item')).toHaveLength(2)
    expect(wrapper.find('img').attributes('alt')).toBe('Ana')
    expect(wrapper.find('.bg-success').exists()).toBe(true)
  })
})

describe('MReactions', () => {
  it('toggles your reaction on a chip, counting for v-model', async () => {
    const value = ref<Reaction[]>([{ emoji: '👍', count: 2 }, { emoji: '❤️', count: 1, reacted: true }])
    wrapper = mount(defineComponent({
      setup: () => () => h(MReactions, { modelValue: value.value, 'onUpdate:modelValue': (v: Reaction[]) => { value.value = v } }),
    }))
    const chips = () => wrapper!.findAll('[aria-pressed]')
    expect(chips().map((c) => c.attributes('aria-pressed'))).toEqual(['false', 'true'])
    await chips()[0]!.trigger('click')
    expect(value.value[0]).toMatchObject({ emoji: '👍', count: 3, reacted: true })
    // Your only ❤️ goes away
    await chips()[1]!.trigger('click')
    await nextTick()
    expect(value.value.map((r) => r.emoji)).toEqual(['👍'])
  })

  it('read-only: no add button, chips do nothing', () => {
    wrapper = mount(MReactions, { props: { modelValue: [{ emoji: '🎉', count: 4 }], readonly: true } })
    expect(wrapper.find('button[aria-label="Add reaction"]').exists()).toBe(false)
    expect(wrapper.find('button').attributes('disabled')).toBeDefined()
  })
})

describe('MCommentThread', () => {
  const now = Date.now()
  const comments: CommentItem[] = [
    {
      id: 1, author: { name: 'Ana Torres' }, text: 'Looks great @Luis', createdAt: now - 5 * 60_000,
      replies: [
        { id: 2, author: { name: 'Luis Gómez' }, text: 'Thanks!', createdAt: now - 60_000, mine: true },
        { id: 3, author: { name: 'Marta' }, text: 'Agreed', createdAt: now - 30_000 },
        { id: 4, author: { name: 'Eva' }, text: '+1', createdAt: now },
      ],
    },
  ]

  it('renders comments with relative times, highlights mentions, collapses long reply chains', async () => {
    wrapper = mount(MCommentThread, { props: { comments, reactions: false }, attachTo: document.body })
    expect(wrapper.text()).toContain('Ana Torres')
    expect(wrapper.text()).toMatch(/5 min/)
    expect(wrapper.find('.text-primary').text()).toBe('@Luis')
    expect(wrapper.text()).not.toContain('Thanks!')
    const toggle = wrapper.findAll('button').find((b) => b.text().includes('View 3 replies'))!
    await toggle.trigger('click')
    expect(wrapper.text()).toContain('Thanks!')
  })

  it('emits a reply with the comment and the text', async () => {
    wrapper = mount(MCommentThread, { props: { comments, reactions: false, composer: false }, attachTo: document.body })
    await wrapper.findAll('button').find((b) => b.text() === 'Reply')!.trigger('click')
    const box = wrapper.find('textarea')
    await box.setValue('Me too')
    await wrapper.findAll('button').find((b) => b.text() === 'Send')!.trigger('click')
    expect(wrapper.emitted('reply')![0]).toEqual([comments[0], 'Me too'])
  })

  it('a new comment from the box', async () => {
    wrapper = mount(MCommentThread, { props: { comments: [], reactions: false }, attachTo: document.body })
    await wrapper.find('textarea').setValue('First!')
    await wrapper.find('textarea').trigger('keydown', { key: 'Enter', ctrlKey: true })
    expect(wrapper.emitted('comment')![0]).toEqual(['First!'])
  })
})

describe('MVirtualList', () => {
  it('renders only the rows in view (plus overscan) and grows the spacers to the full height', async () => {
    const items = Array.from({ length: 1000 }, (_, i) => ({ id: i, name: `Row ${i}` }))
    wrapper = mount(MVirtualList as never, {
      props: { items, itemHeight: 50, overscan: 2 },
      slots: { default: ({ item }: { item: { name: string } }) => h(MListItem, { title: item.name }) },
      attachTo: document.body,
    })
    const scroller = wrapper.element as HTMLElement
    Object.defineProperty(scroller, 'clientHeight', { value: 200, configurable: true })
    scroller.scrollTop = 0
    scroller.dispatchEvent(new Event('scroll'))
    await nextTick()
    const rows = () => wrapper!.findAll('li').filter((li) => !li.attributes('data-vl-spacer') && li.attributes('data-vl-spacer') !== '')
    expect(wrapper.text()).toContain('Row 0')
    expect(wrapper.text()).not.toContain('Row 40')
    scroller.scrollTop = 25_000
    scroller.dispatchEvent(new Event('scroll'))
    await nextTick()
    expect(wrapper.text()).toContain('Row 500')
    expect(wrapper.text()).not.toContain('Row 0 ')
    expect(rows().length).toBeLessThan(20)
  })

  it('fires end-reached near the end, once per length', async () => {
    const items = Array.from({ length: 10 }, (_, i) => ({ id: i }))
    wrapper = mount(MVirtualList as never, {
      props: { items },
      slots: { default: () => h(MListItem, { title: 'x' }) },
      attachTo: document.body,
    })
    await nextTick()
    await nextTick()
    expect(wrapper.emitted('endReached')).toHaveLength(1)
  })
})

describe('useUndo', () => {
  function withUndo<T>(fn: () => T) {
    let result!: T
    wrapper = mount(defineComponent({ setup() { result = fn(); return () => null } }))
    return result
  }

  it('undoes and redoes, also from the keyboard', async () => {
    const items = ref(['a', 'b'])
    const u = withUndo(() => useUndo())
    await u.run({ do: () => { items.value = items.value.filter((i) => i !== 'a') }, undo: () => { items.value = ['a', ...items.value] } })
    expect(items.value).toEqual(['b'])
    expect(u.canUndo.value).toBe(true)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))
    await nextTick()
    expect(items.value).toEqual(['a', 'b'])
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true }))
    await nextTick()
    expect(items.value).toEqual(['b'])
  })

  it('commits once the snackbar is gone, not if undone from it', async () => {
    const committed: string[] = []
    let answer!: (undone: boolean) => void
    const u = withUndo(() => useUndo({ notify: () => new Promise((r) => { answer = r }) }))
    const first = u.run({ do() {}, undo() {}, label: 'Archived', commit: () => { committed.push('first') } })
    await nextTick()
    answer(false)
    await first
    expect(committed).toEqual(['first'])
    const second = u.run({ do() {}, undo() {}, label: 'Deleted', commit: () => { committed.push('second') } })
    await nextTick()
    answer(true)
    await second
    expect(committed).toEqual(['first'])
    expect(u.canRedo.value).toBe(true)
  })

  it('leaves text fields their own Ctrl+Z', async () => {
    const undo = vi.fn()
    const u = withUndo(() => useUndo())
    await u.run({ do() {}, undo })
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }))
    expect(undo).not.toHaveBeenCalled()
  })
})

describe('MScaffold bottom bar that comes later', () => {
  it('measures a bottom bar added after mounting (phones only), so the FAB clears it', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(80)
    const phone = ref(false)
    wrapper = mount(defineComponent({
      setup: () => () => h(MScaffold, null, {
        ...(phone.value ? { bottomBar: () => h('nav', 'Bar') } : {}),
        fab: () => h('button', { class: 'fab' }, '+'),
      }),
    }), { attachTo: document.body })
    const fab = () => wrapper!.find('.fab').element.parentElement as HTMLElement
    expect(fab().style.bottom).toBe('16px')
    phone.value = true
    await nextTick()
    await nextTick()
    expect(fab().style.bottom).toBe('96px')
  })
})
