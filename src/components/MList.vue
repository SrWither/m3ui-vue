<script setup lang="ts">
/**
 * A vertical list container (MList) with rich, flexible rows (MListItem) and optional section headers
 * (MListSubheader) — one-line to three-line items, leading/trailing elements, selection, navigation, segmented,
 * and expandable variants. MListGroup splits a list into groups (separate rounded runs in a segmented list).
 *
 * With `multi-select`, items are checked in M3's selection mode: a long press on an item (or a tap on its
 * leading avatar or icon) enters it, then taps check and uncheck items, and a long press dragged across items
 * checks them all. Unchecking the last one, or Escape, leaves it.
 *
 * @slot default MListItem / MListSubheader / MListGroup children
 * @event update:selected Fires when a selectable item is clicked (via v-model:selected)
 * @event update:checked With `multi-select`: the checked items' values (v-model:checked)
 * @event update:selectionMode With `multi-select`: entering (true) or leaving (false) selection mode
 */
import { computed, nextTick, onBeforeUnmount, onMounted, onUpdated, provide, ref, watch } from 'vue'
import { useSegmentRuns } from '../composables/_useSegmentRuns'

const props = withDefaults(
  defineProps<{
    /** Compact vertical padding on child items */
    dense?: boolean
    /** Show separators between items — 'inset' aligns the line past a leading icon/avatar */
    dividers?: boolean | 'inset'
    /** Navigation variant with rounded (pill) active items, ideal for drawers */
    nav?: boolean
    /** Segmented style — items each get an individual rounded background instead of a flat list */
    segmented?: boolean
    /** Enable single-item selection — items compare their value prop against selected */
    selectable?: boolean
    /** Currently selected item value (v-model:selected) */
    selected?: string | number | null
    /** Default line count for child items that don't set their own lines prop */
    lines?: 1 | 2 | 3
    /** Multi-selection with M3's selection mode: long press (or a tap on the leading avatar/icon) to start, then tap to check; items need a `value` */
    multiSelect?: boolean
    /** With `multiSelect`: the checked items' values (v-model:checked) */
    checked?: (string | number)[]
    /** With `multiSelect`: whether it's in selection mode (v-model:selectionMode). Leave unset to let the list manage it; `true` keeps it there */
    selectionMode?: boolean
  }>(),
  { dense: false, dividers: false, nav: false, segmented: false, selectable: false, selectionMode: undefined },
)

const emit = defineEmits<{
  'update:selected': [value: string | number | null]
  'update:checked': [value: (string | number)[]]
  'update:selectionMode': [value: boolean]
}>()

// Segmented items need to know whether they open or close their run of items. A subheader, an MListGroup
// or any other non-item child starts a new run.
const listEl = ref<HTMLElement>()
const segmentPosition = useSegmentRuns(listEl)

provide('m-list', {
  segmentPosition,
  dense: computed(() => props.dense),
  nav: computed(() => props.nav),
  segmented: computed(() => props.segmented),
  selectable: computed(() => props.selectable),
  selected: computed(() => props.selected),
  dividers: computed(() => props.dividers),
  lines: computed(() => props.lines),
  select: (value: string | number) => emit('update:selected', value),
  multiSelect: computed(() => props.multiSelect),
  selecting: computed(() => selecting.value),
  isChecked: (value: string | number) => checkedSet.value.has(value),
  toggle,
  enterSelection,
  register: (el: Element, value: string | number) => values.set(el, value),
  unregister: (el: Element) => values.delete(el),
})

// ── Multi-selection (M3 list selection mode) ──────────────────────────────────────────────────────────────
// Kept here and synced from v-model, so two changes in one tick build on each other
const internalChecked = ref<(string | number)[]>(props.checked ?? [])
watch(() => props.checked, (v) => { if (v) internalChecked.value = v })
const checkedList = computed(() => internalChecked.value)
const checkedSet = computed(() => new Set(checkedList.value))
const internalMode = ref(false)
const selecting = computed(() => props.selectionMode ?? (internalMode.value || checkedList.value.length > 0))
const values = new WeakMap<Element, string | number>()

function setChecked(next: (string | number)[]) {
  internalChecked.value = next
  emit('update:checked', next)
  // Unchecking the last item leaves selection mode (unless the parent holds it there)
  if (!next.length && props.selectionMode === undefined) setMode(false)
}
function setMode(on: boolean) {
  if (internalMode.value === on && props.selectionMode === undefined) return
  internalMode.value = on
  emit('update:selectionMode', on)
}
function toggle(value: string | number) {
  const set = new Set(checkedList.value)
  if (set.has(value)) set.delete(value)
  else set.add(value)
  setChecked([...set])
}
function enterSelection(value: string | number) {
  if (!selecting.value) setMode(true)
  if (!checkedSet.value.has(value)) setChecked([...checkedList.value, value])
}
function exitSelection() {
  setChecked([])
  setMode(false)
}
// Items in document order, with their values
const rows = () => [...(listEl.value?.querySelectorAll('[data-mli-value]') ?? [])]

// Long press: 400ms (Android's long-press timeout) without moving more than the touch slop. Held on and
// dragged, it checks every item between the first one and the one under the finger.
const LONG_PRESS = 400
const SLOP = 8
let press: { x: number; y: number; row: Element; timer: number; base: Set<string | number>; anchor: number; ranging: boolean } | null = null
let swallowClick = false

function rowAt(e: { target: EventTarget | null }) {
  const row = (e.target as Element | null)?.closest?.('[data-mli-value]')
  if (!row || !listEl.value?.contains(row)) return null
  // A control inside the row (a trailing switch, a button) keeps its own press
  const control = (e.target as Element).closest('button, a[href], input, select, textarea, [role="checkbox"], [role="switch"]')
  if (control && control !== row && row.contains(control) && !control.closest('[data-mli-part]')) return null
  return row
}
function onPointerDown(e: PointerEvent) {
  if (!props.multiSelect || e.button !== 0) return
  const row = rowAt(e)
  if (!row || row.getAttribute('aria-disabled') === 'true') return
  press = {
    x: e.clientX, y: e.clientY, row, base: new Set(), anchor: -1, ranging: false,
    timer: setTimeout(onLongPress, LONG_PRESS) as unknown as number,
  }
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerCancel)
}
function onLongPress() {
  if (!press) return
  const value = values.get(press.row)
  if (value === undefined) return
  enterSelection(value)
  press.base = new Set(checkedList.value)
  press.anchor = rows().indexOf(press.row)
  press.ranging = true
  swallowClick = true
  document.body.style.userSelect = 'none'
}
function onPointerMove(e: PointerEvent) {
  if (!press) return
  if (!press.ranging) {
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP) endPress()
    return
  }
  const under = document.elementFromPoint?.(e.clientX, e.clientY)?.closest?.('[data-mli-value]')
  const all = rows()
  const i = under ? all.indexOf(under) : -1
  if (i < 0) return
  const [from, to] = i < press.anchor ? [i, press.anchor] : [press.anchor, i]
  const next = new Set(press.base)
  for (let k = from; k <= to; k++) {
    const v = values.get(all[k]!)
    if (v !== undefined && all[k]!.getAttribute('aria-disabled') !== 'true') next.add(v)
  }
  if (next.size !== checkedSet.value.size || [...next].some((v) => !checkedSet.value.has(v))) setChecked([...next])
}
function onPointerUp() { endPress() }
function onPointerCancel() { endPress() }
function endPress() {
  if (!press) return
  clearTimeout(press.timer)
  if (press.ranging) document.body.style.userSelect = ''
  press = null
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerCancel)
  // The click that follows a long press would check the item again
  if (swallowClick) setTimeout(() => { swallowClick = false }, 0)
}
function onClickCapture(e: MouseEvent) {
  if (!swallowClick) return
  swallowClick = false
  e.preventDefault()
  e.stopPropagation()
}
// While a long press drags across items, the page mustn't scroll (needs a non-passive listener)
function onTouchMove(e: TouchEvent) { if (press?.ranging) e.preventDefault() }
function onContextMenu(e: Event) { if (props.multiSelect && press) e.preventDefault() }
onMounted(() => listEl.value?.addEventListener('touchmove', onTouchMove, { passive: false }))
onBeforeUnmount(() => {
  endPress()
  listEl.value?.removeEventListener('touchmove', onTouchMove)
})
watch(() => props.multiSelect, (on) => { if (!on) endPress() })

// A selectable list is a listbox: its items are options, one Tab stop (the selected one, else the first), the
// arrows, Home and End move between them, Enter/Space select (MListItem)
const options = () => [...(listEl.value?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
  .filter((o) => o.getAttribute('aria-disabled') !== 'true')
function onKeydown(e: KeyboardEvent) {
  if (props.multiSelect && e.key === 'Escape' && selecting.value) {
    e.stopPropagation()
    exitSelection()
    return
  }
  if (!props.selectable && !props.multiSelect) return
  const all = options()
  const i = all.indexOf(document.activeElement as HTMLElement)
  if (i < 0) return
  const next = e.key === 'ArrowDown' ? all[i + 1] : e.key === 'ArrowUp' ? all[i - 1] : e.key === 'Home' ? all[0] : e.key === 'End' ? all[all.length - 1] : undefined
  if (!next) return
  e.preventDefault()
  next.focus()
}
// With nothing selected (or a selection not in the list), the first option takes the Tab stop. Bound tabindexes
// only patch when they change, so this one stays until the selection moves it.
function keepTabStop() {
  if (!props.selectable && !props.multiSelect) return
  const all = options()
  if (all.length && !all.some((o) => o.tabIndex === 0)) all[0]!.tabIndex = 0
}
onMounted(keepTabStop)
onUpdated(() => nextTick(keepTabStop))

const classes = computed(() => [
  'flex flex-col',
  // ListTokens.SegmentedGap = 2dp
  props.segmented ? 'gap-0.5 p-2' : 'py-2',
  props.nav && !props.segmented && 'gap-0.5 px-3',
])
</script>

<template>
  <ul
    ref="listEl"
    :role="selectable || multiSelect ? 'listbox' : 'list'"
    :aria-multiselectable="multiSelect || undefined"
    :class="classes"
    @keydown="onKeydown"
    @pointerdown="onPointerDown"
    @click.capture="onClickCapture"
    @contextmenu="onContextMenu"
  >
    <slot />
  </ul>
</template>
