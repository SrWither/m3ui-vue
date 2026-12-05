<script setup lang="ts">
/**
 * Page navigation. By default previous/next buttons with an automatically computed range label; `variant="pages"`
 * shows the page numbers instead (1 … 4 5 6 … 20), the current one highlighted. Its texts (“1–10 of 25”, “Page 1 of
 * 3” and the buttons’ labels) come from the app’s locale.
 *
 * @event update:page Emitted when a page button is clicked — drive page with it for v-model-style two-way binding
 */
import { computed } from 'vue'
import MIconButton from './MIconButton.vue'
import { useLocale, formatMessage } from '../composables/useLocale'

const props = withDefaults(defineProps<{
  /** Current page (1-based) */
  page: number
  /** Items per page */
  perPage: number
  /** Total number of items */
  total: number
  /** `simple`: range label + previous/next. `pages`: the page numbers between previous and next */
  variant?: 'simple' | 'pages'
  /** With `pages`: how many pages show on each side of the current one before a gap (…) */
  siblings?: number
  /** Adds first-page and last-page buttons at the ends */
  showFirstLast?: boolean
  /** With `pages`: also show the range label (“1–10 of 25”) */
  showRange?: boolean
}>(), { variant: 'simple', siblings: 1, showFirstLast: false, showRange: false })
const emit = defineEmits<{ 'update:page': [number] }>()
const t = useLocale()

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.perPage)))

const rangeLabel = computed(() => {
  if (props.total === 0) return t.noResults
  const from = (props.page - 1) * props.perPage + 1
  const to = Math.min(props.page * props.perPage, props.total)
  return formatMessage(t.paginationRange, { from: String(from), to: String(to), total: String(props.total) }, t.lang)
})
const pageLabel = computed(() => formatMessage(t.paginationPage, { page: String(props.page), pages: String(totalPages.value) }, t.lang))

/**
 * The page numbers to show, with `'gap'` where pages are left out. Always the first and last, the current one with
 * `siblings` on each side, and a gap only where it hides two or more pages (a gap for one page would take the same
 * room as the number), so the bar keeps the same width while paging through the middle.
 */
const items = computed<(number | 'gap')[]>(() => {
  const total = totalPages.value
  const current = Math.min(Math.max(1, props.page), total)
  const sib = Math.max(0, props.siblings)
  // first + last + current + 2 siblings + 2 gaps
  const slots = sib * 2 + 5
  if (total <= slots) return Array.from({ length: total }, (_, i) => i + 1)
  // Same shape as MUI's usePagination: the window slides between 3 and total - 2, and the slot next to each end is
  // either a gap or the single page it would hide
  const start = Math.max(Math.min(current - sib, total - sib * 2 - 2), 3)
  const end = Math.min(Math.max(current + sib, sib * 2 + 3), total - 2)
  const out: (number | 'gap')[] = [1, start > 3 ? 'gap' : 2]
  for (let p = start; p <= end; p++) out.push(p)
  out.push(end < total - 2 ? 'gap' : total - 1, total)
  return out
})

function go(p: number) {
  const target = Math.min(Math.max(1, p), totalPages.value)
  if (target !== props.page) emit('update:page', target)
}
</script>

<template>
  <div
    v-if="variant === 'simple'"
    class="flex flex-wrap items-center justify-between gap-4 text-body-medium text-on-surface-variant"
  >
    <span>{{ rangeLabel }}</span>
    <div class="flex items-center gap-2">
      <span>{{ pageLabel }}</span>
      <MIconButton v-if="showFirstLast" icon="first_page" :label="t.firstPage" :disabled="page <= 1" @click="go(1)" />
      <MIconButton
        icon="chevron_left"
        :label="t.previousPage"
        :disabled="page <= 1"
        @click="go(page - 1)"
      />
      <MIconButton
        icon="chevron_right"
        :label="t.nextPage"
        :disabled="page >= totalPages"
        @click="go(page + 1)"
      />
      <MIconButton v-if="showFirstLast" icon="last_page" :label="t.lastPage" :disabled="page >= totalPages" @click="go(totalPages)" />
    </div>
  </div>
  <nav
    v-else
    :aria-label="t.pagination"
    class="flex flex-wrap items-center justify-between gap-4 text-body-medium text-on-surface-variant"
  >
    <span v-if="showRange">{{ rangeLabel }}</span>
    <ul class="m-0 flex list-none items-center gap-1 p-0" :class="showRange ? '' : 'mx-auto'">
      <li v-if="showFirstLast">
        <MIconButton icon="first_page" :label="t.firstPage" :disabled="page <= 1" @click="go(1)" />
      </li>
      <li>
        <MIconButton icon="chevron_left" :label="t.previousPage" :disabled="page <= 1" @click="go(page - 1)" />
      </li>
      <li v-for="(item, i) in items" :key="item === 'gap' ? `gap-${i}` : item">
        <span v-if="item === 'gap'" class="flex h-10 w-6 items-center justify-center select-none" aria-hidden="true">…</span>
        <button
          v-else
          type="button"
          class="m3-pagination-page relative flex h-10 min-w-10 cursor-pointer items-center justify-center rounded-full px-2 text-label-large tabular-nums outline-none transition-colors duration-150 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary focus-visible:outline-offset-2"
          :class="
            item === page
              ? 'bg-secondary-container text-on-secondary-container'
              : 'text-on-surface-variant hover:bg-on-surface/8 active:bg-on-surface/10'
          "
          :aria-label="formatMessage(t.goToPage, { page: String(item) }, t.lang)"
          :aria-current="item === page ? 'page' : undefined"
          @click="go(item)"
        >
          {{ item }}
        </button>
      </li>
      <li>
        <MIconButton icon="chevron_right" :label="t.nextPage" :disabled="page >= totalPages" @click="go(page + 1)" />
      </li>
      <li v-if="showFirstLast">
        <MIconButton icon="last_page" :label="t.lastPage" :disabled="page >= totalPages" @click="go(totalPages)" />
      </li>
    </ul>
  </nav>
</template>
