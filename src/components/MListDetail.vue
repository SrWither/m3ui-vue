<script setup lang="ts">
/**
 * Material 3's list-detail layout: a list of items and the details of the selected one. When there's room
 * (840px and up, the expanded width class) both panes sit side by side; on smaller screens only one shows, the
 * detail sliding in over the list when you open an item and back out on `back()`. It measures its own width, so
 * it adapts inside a column or a dialog too. Both panes stay mounted, so the list keeps its scroll position. It
 * has no default size: give it a height so each pane scrolls on its own. With `resizable`, a drag handle between
 * the panes resizes the list, settling to the closest anchor (M3's pane expansion).
 *
 * @slot list The list pane. Scrolls on its own and keeps its scroll position while the detail is open
 * @slot detail The detail pane. back() returns to the list; show a back button only when !twoPane
 * @slot extra An optional third pane with supplementary content (a task list, a mini calendar…), shown while `showExtra` is true: beside the other two from 1200px, beside the detail from 840px, alone below that. close() hides it
 * @event update:showDetail Emitted with false when the detail slot calls back()
 * @event update:showExtra Emitted with false when the extra slot calls close()
 * @event resize Emitted with the anchor a pane resize settled to
 */
import { computed, ref, useSlots } from 'vue'
import MDragHandle from './MDragHandle.vue'
import { useWindowSizeClass } from '../composables/useWindowSizeClass'
import { usePaneResize, type PaneAnchor } from '../composables/_usePaneResize'
import { useLocale } from '../composables/useLocale'

/*
 * M3 list-detail canonical layout, after androidx ListDetailPaneScaffold +
 * calculatePaneScaffoldDirective: from the expanded width class (840px) up, list and detail
 * sit side by side with a 24dp spacer and the list at its preferred width (360dp, 412dp from
 * large); below that only one pane shows, the detail when it's the current destination
 * (`showDetail`), the list otherwise. Measured on the component itself, not the window.
 */
const props = withDefaults(defineProps<{
  /** Whether the detail is the current destination. One-pane layouts show it instead of the list. */
  showDetail?: boolean
  /** Whether the extra pane (`#extra`) is open. It takes the list's place with two panes, and the whole space with one. */
  showExtra?: boolean
  /** Extra pane width when it sits beside the others. Defaults to M3's 360px (412px from the large width class). */
  extraWidth?: string
  /** List pane width in the two-pane layout. Defaults to M3's 360px (412px from the large width class). */
  listWidth?: string
  /** Two panes: a drag handle between them resizes the list, settling to the closest of `anchors`. */
  resizable?: boolean
  /** List widths the resize settles to: px numbers or `'NN%'` of the space. 0 hides the list, `'100%'` the detail. Defaults to `[0, 360, 412, '50%', '100%']`. */
  anchors?: PaneAnchor[]
  /** Remembers the resized width in localStorage under this key. Without it, a resize lasts until the page reloads. */
  resizeKey?: string
}>(), { showDetail: false, showExtra: false, resizable: false })

const emit = defineEmits<{ 'update:showDetail': [boolean]; 'update:showExtra': [boolean]; resize: [PaneAnchor] }>()

defineSlots<{
  list?: (props: { twoPane: boolean }) => unknown
  /** `back()` returns to the list (sets `showDetail` to false). */
  detail?: (props: { twoPane: boolean; back: () => void }) => unknown
  /** `close()` hides the extra pane (sets `showExtra` to false). */
  extra?: (props: { twoPane: boolean; close: () => void }) => unknown
}>()
const slots = useSlots()

const root = ref<HTMLElement>()
const { widthClass, width: rootWidth } = useWindowSizeClass(root)
const twoPane = computed(() => widthClass.value !== 'compact' && widthClass.value !== 'medium')
// PaneScaffoldDirective's maxHorizontalPartitions: 1 below expanded, 2 at expanded, 3 from large
const partitions = computed(() => (!twoPane.value ? 1 : widthClass.value === 'expanded' ? 2 : 3))
const preferred = computed(() => (partitions.value === 3 ? '412px' : '360px'))
const width = computed(() => props.listWidth ?? preferred.value)
const back = () => emit('update:showDetail', false)
const closeExtra = () => emit('update:showExtra', false)

// The extra pane is shown while it's the current destination. Where it doesn't fit beside both
// others, the list gives way first (ListDetailPaneScaffold's Hide adapt strategy); with one pane,
// it takes the whole space.
const extraOpen = computed(() => props.showExtra && !!slots.extra)
const extraInRow = computed(() => extraOpen.value && partitions.value > 1)
const listOut = computed(() => extraOpen.value && partitions.value === 2)
const extraW = computed(() => props.extraWidth ?? preferred.value)
const rowWidth = computed(() => {
  if (!extraInRow.value) return rootWidth.value
  const w = /^[\d.]+px$/.test(extraW.value) ? parseFloat(extraW.value) : 360
  return Math.max(0, rootWidth.value - w - 24)
})

const resizing = computed(() => props.resizable && twoPane.value && !listOut.value)
const listEl = ref<HTMLElement>()
const handleEl = ref<HTMLElement>()
const t = useLocale()
const resize = usePaneResize({
  pane: listEl,
  handle: handleEl,
  enabled: () => resizing.value,
  side: 'start',
  width: rowWidth,
  anchors: () => props.anchors,
  initial: () => width.value,
  storageKey: () => props.resizeKey,
  onChange: (a) => emit('resize', a),
})
const listCollapsed = computed(() => resizing.value && resize.collapsed.value === 'pane')
const detailCollapsed = computed(() => resizing.value && resize.collapsed.value === 'other')

// One pane: both stay mounted (the list keeps its scroll position and the detail its state),
// the hidden one is moved aside, made invisible and `inert`.
const listHidden = computed(() => (!twoPane.value && (props.showDetail || extraOpen.value)) || listOut.value || listCollapsed.value)
const detailHidden = computed(() => (!twoPane.value && (!props.showDetail || extraOpen.value)) || detailCollapsed.value)
</script>

<template>
  <div ref="root" class="relative flex overflow-hidden" :class="twoPane && !resizing ? 'gap-6' : ''">
    <!-- No default size: give it a height so each pane scrolls on its own. -->
    <div
      ref="listEl"
      class="min-h-0 overflow-auto"
      :class="twoPane ? ['shrink-0', listCollapsed && 'invisible', listOut && 'invisible absolute inset-y-0 start-0'] : ['m3-ld-pane absolute inset-0', listHidden && 'm3-ld-list-hidden']"
      :style="twoPane && !resizing ? { width } : undefined"
      :inert="listHidden || undefined"
      :aria-hidden="listHidden || undefined"
    >
      <slot name="list" :two-pane="twoPane" />
    </div>
    <div
      v-if="resizing"
      ref="handleEl"
      role="separator"
      tabindex="0"
      aria-orientation="vertical"
      :aria-label="t.paneResize"
      :aria-valuenow="resize.position.value"
      aria-valuemin="0"
      aria-valuemax="100"
      class="group flex w-6 shrink-0 cursor-col-resize items-center justify-center outline-none"
      style="touch-action: none"
      v-on="resize.handlers"
    >
      <MDragHandle
        :dragging="resize.dragging.value"
        class="group-focus-visible:[&>span]:outline-2 group-focus-visible:[&>span]:outline-offset-2 group-focus-visible:[&>span]:outline-secondary"
      />
    </div>
    <div
      class="min-h-0 min-w-0 flex-1 overflow-auto"
      :class="twoPane ? detailCollapsed && 'invisible' : ['m3-ld-pane absolute inset-0', detailHidden && 'm3-ld-detail-hidden']"
      :inert="detailHidden || undefined"
      :aria-hidden="detailHidden || undefined"
    >
      <slot name="detail" :two-pane="twoPane" :back="back" />
    </div>
    <template v-if="$slots.extra">
      <!-- With resizing the root has no gap: the handle is the first spacer, this the second -->
      <div v-if="extraInRow && resizing" class="w-6 shrink-0" aria-hidden="true" />
      <div
        class="min-h-0 overflow-auto"
        :class="twoPane ? ['shrink-0', !extraOpen && 'hidden'] : ['m3-ld-pane absolute inset-0', !extraOpen && 'm3-ld-detail-hidden']"
        :style="extraInRow ? { width: extraW } : undefined"
        :inert="!extraOpen || undefined"
        :aria-hidden="!extraOpen || undefined"
      >
        <slot name="extra" :two-pane="twoPane" :close="closeExtra" />
      </div>
    </template>
  </div>
</template>

<style scoped>
/* Visibility flips at the end of a hide (and at the start of a show) so the pane fades out first. */
.m3-ld-pane {
  transition:
    transform 0.4s cubic-bezier(0.2, 0, 0, 1),
    opacity 0.2s linear,
    visibility 0s;
}
.m3-ld-list-hidden {
  transform: translateX(calc(-12% * var(--m3-dir, 1)));
  opacity: 0;
  visibility: hidden;
  transition:
    transform 0.4s cubic-bezier(0.2, 0, 0, 1),
    opacity 0.2s linear,
    visibility 0s 0.4s;
}
.m3-ld-detail-hidden {
  transform: translateX(calc(100% * var(--m3-dir, 1)));
  opacity: 0;
  visibility: hidden;
  transition:
    transform 0.4s cubic-bezier(0.2, 0, 0, 1),
    opacity 0.2s linear 0.2s,
    visibility 0s 0.4s;
}
@media (prefers-reduced-motion: reduce) {
  .m3-ld-pane,
  .m3-ld-list-hidden,
  .m3-ld-detail-hidden {
    transition: visibility 0s;
  }
}
/* createM3UI({ reducedMotion: 'always' }) */
:root[data-m3-motion='reduce'] .m3-ld-pane,
:root[data-m3-motion='reduce'] .m3-ld-list-hidden,
:root[data-m3-motion='reduce'] .m3-ld-detail-hidden {
  transition: visibility 0s;
}

</style>
