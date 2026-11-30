<script setup lang="ts" generic="T">
/**
 * An `MList` that only renders the rows on screen (and a few around them), so thousands of items scroll
 * smoothly. Rows can have different heights: each is measured once rendered, starting from `itemHeight` as the
 * guess. It takes `MList`'s own props and models (`dense`, `dividers`, `segmented`, `selectable`/`v-model:selected`,
 * `multi-select`/`v-model:checked`/`v-model:selection-mode`), it scrolls itself, so give it a height, and
 * `end-reached` fires near the end for loading more (put a spinner in `#footer`).
 *
 * @slot default One row (an `MListItem`, a single element): `{ item, index }`
 * @slot footer After the rows, e.g. a "loading more" indicator
 * @event endReached The last rows came into view (once per length of `items`)
 * @event update:selected See MList
 * @event update:checked See MList
 * @event update:selectionMode See MList
 */
import { computed, nextTick, onBeforeUnmount, onMounted, onUpdated, ref, shallowRef, watch } from 'vue'
import MList from './MList.vue'

const props = withDefaults(defineProps<{
  /** All the items; only the visible ones are rendered */
  items: T[]
  /** Each item's key: a field name or a function. Defaults to `id`, else the index */
  itemKey?: string | ((item: T, index: number) => string | number)
  /** Estimated row height in px before a row is measured (56 = a one-line MListItem) */
  itemHeight?: number
  /** Rows rendered beyond each edge of the view */
  overscan?: number
  /** How many rows before the end `end-reached` fires */
  endThreshold?: number
  dense?: boolean
  dividers?: boolean | 'inset'
  segmented?: boolean
  selectable?: boolean
  selected?: string | number | null
  multiSelect?: boolean
  checked?: (string | number)[]
  selectionMode?: boolean
  lines?: 1 | 2 | 3
}>(), {
  itemKey: 'id',
  itemHeight: 56,
  overscan: 6,
  endThreshold: 5,
  dense: false,
  dividers: false,
  segmented: false,
  selectable: false,
  multiSelect: false,
  selectionMode: undefined,
})

const emit = defineEmits<{
  endReached: []
  'update:selected': [value: string | number | null]
  'update:checked': [value: (string | number)[]]
  'update:selectionMode': [value: boolean]
}>()

defineSlots<{
  default?: (props: { item: T; index: number }) => unknown
  footer?: () => unknown
}>()

const scroller = ref<HTMLElement | null>(null)
const topSpacer = ref<HTMLElement | null>(null)
const scrollTop = ref(0)
const viewport = ref(0)
// Measured heights by key; `version` makes the offsets recompute when one changes
const heights = new Map<string | number, number>()
const version = ref(0)
let gap = 0

function keyOf(item: T, index: number): string | number {
  if (typeof props.itemKey === 'function') return props.itemKey(item, index)
  const v = (item as Record<string, unknown> | null)?.[props.itemKey]
  return typeof v === 'string' || typeof v === 'number' ? v : index
}

// tops[i] = where row i starts; tops[n] = the total height
const tops = computed(() => {
  void version.value
  const n = props.items.length
  const out = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) out[i + 1] = out[i]! + (heights.get(keyOf(props.items[i]!, i)) ?? props.itemHeight) + gap
  return out
})

// The first row whose bottom is past `y`
function rowAt(y: number) {
  const t = tops.value
  let lo = 0, hi = props.items.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (t[mid + 1]! <= y) lo = mid + 1
    else hi = mid
  }
  return lo
}

const range = computed(() => {
  const n = props.items.length
  const base = topSpacer.value?.offsetTop ?? 0
  const y = Math.max(0, scrollTop.value - base)
  const start = Math.max(0, rowAt(y) - props.overscan)
  const end = Math.min(n, rowAt(y + (viewport.value || 600)) + 1 + props.overscan)
  return { start, end }
})
const slice = computed(() => props.items.slice(range.value.start, range.value.end))
const padTop = computed(() => tops.value[range.value.start] ?? 0)
const padBottom = computed(() => (tops.value[props.items.length] ?? 0) - (tops.value[range.value.end] ?? 0))

// Measures the rendered rows (the elements between the two spacers, in order)
function measure() {
  const top = topSpacer.value
  if (!top) return
  if (!gap && top.parentElement) gap = parseFloat(getComputedStyle(top.parentElement).rowGap) || 0
  let changed = false
  let el = top.nextElementSibling as HTMLElement | null
  for (let i = range.value.start; i < range.value.end && el && !el.hasAttribute('data-vl-spacer'); i++) {
    const h = el.offsetHeight
    const key = keyOf(props.items[i]!, i)
    if (h > 0 && heights.get(key) !== h) {
      heights.set(key, h)
      changed = true
    }
    el = el.nextElementSibling as HTMLElement | null
  }
  if (changed) version.value++
}

let reached = -1
function checkEnd() {
  const n = props.items.length
  if (n && range.value.end >= n - props.endThreshold && reached !== n) {
    reached = n
    emit('endReached')
  }
}

function onScroll() {
  scrollTop.value = scroller.value?.scrollTop ?? 0
  checkEnd()
}

let observer: ResizeObserver | undefined
onMounted(() => {
  viewport.value = scroller.value?.clientHeight ?? 0
  if (typeof ResizeObserver !== 'undefined' && scroller.value) {
    observer = new ResizeObserver(() => {
      viewport.value = scroller.value?.clientHeight ?? 0
      // A new width can rewrap every row: measure again
      heights.clear()
      version.value++
    })
    observer.observe(scroller.value)
  }
  nextTick(() => { measure(); checkEnd() })
})
onUpdated(measure)
onBeforeUnmount(() => observer?.disconnect())
watch(() => props.items.length, () => nextTick(checkEnd))

/** Scrolls so row `index` is in view: at the start (default), center or end of the list, or just enough (`auto`) */
function scrollToIndex(index: number, align: 'start' | 'center' | 'end' | 'auto' = 'start', behavior: ScrollBehavior = 'auto') {
  const el = scroller.value
  if (!el) return
  const i = Math.min(Math.max(0, index), props.items.length - 1)
  const base = topSpacer.value?.offsetTop ?? 0
  const rowTop = base + (tops.value[i] ?? 0)
  const rowBottom = base + (tops.value[i + 1] ?? rowTop)
  const view = el.clientHeight
  let to = rowTop
  if (align === 'center') to = (rowTop + rowBottom) / 2 - view / 2
  else if (align === 'end') to = rowBottom - view
  else if (align === 'auto') {
    if (rowTop >= el.scrollTop && rowBottom <= el.scrollTop + view) return
    to = rowTop < el.scrollTop ? rowTop : rowBottom - view
  }
  el.scrollTo({ top: Math.max(0, to), behavior })
}

defineExpose({ scrollToIndex })
const sliceKeys = shallowRef<(string | number)[]>([])
watch(slice, (s) => { sliceKeys.value = s.map((item, i) => keyOf(item, range.value.start + i)) }, { immediate: true })
</script>

<template>
  <div ref="scroller" class="m3-virtual-list" @scroll.passive="onScroll">
    <MList
      :dense="dense"
      :dividers="dividers"
      :segmented="segmented"
      :selectable="selectable"
      :selected="selected"
      :multi-select="multiSelect"
      :checked="checked"
      :selection-mode="selectionMode"
      :lines="lines"
      @update:selected="emit('update:selected', $event)"
      @update:checked="emit('update:checked', $event)"
      @update:selection-mode="emit('update:selectionMode', $event)"
    >
      <li ref="topSpacer" data-vl-spacer role="presentation" aria-hidden="true" class="shrink-0" :style="{ height: `${padTop}px` }" />
      <template v-for="(item, i) in slice" :key="sliceKeys[i]">
        <slot :item="item" :index="range.start + i" />
      </template>
      <li data-vl-spacer role="presentation" aria-hidden="true" class="shrink-0" :style="{ height: `${padBottom}px` }" />
    </MList>
    <slot name="footer" />
  </div>
</template>

<style>
@layer base {
  .m3-virtual-list {
    position: relative;
    display: block;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
}
</style>
