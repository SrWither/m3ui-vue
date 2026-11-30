<script setup lang="ts">
/**
 * Material 3's supporting pane layout: main content plus a narrower pane that supports it, like related videos
 * next to a player, a cart next to a product or comments next to a document. With room for two panes (840px and
 * up) the supporting pane sits beside the main one; on smaller screens it moves under it, or into a bottom
 * sheet with `single-pane="sheet"`. It measures its own width, not the window's. With `resizable`, a drag handle
 * between the panes resizes the supporting pane, settling to the closest anchor (M3's pane expansion).
 *
 * @slot main The main content
 * @slot supporting Content that supports the main pane: related items, a summary, details, tools
 * @slot extra An optional third pane, shown while `showExtra` is true: beside the other two from 1200px, in the supporting pane's place from 840px, alone below that. close() hides it
 * @event update:open Emitted when the sheet is dismissed, or closed because both panes fit again
 * @event update:showExtra Emitted with false when the extra slot calls close()
 * @event resize Emitted with the anchor a pane resize settled to
 */
import { computed, ref, useSlots, watch } from 'vue'
import MBottomSheet from './MBottomSheet.vue'
import MDragHandle from './MDragHandle.vue'
import { useWindowSizeClass } from '../composables/useWindowSizeClass'
import { usePaneResize, type PaneAnchor } from '../composables/_usePaneResize'
import { useLocale } from '../composables/useLocale'

/*
 * M3 supporting-pane canonical layout, after androidx SupportingPaneScaffold: from the
 * expanded width class (840px) up, the supporting pane sits beside the main one with a 24dp
 * spacer at its preferred width (360dp, 412dp from large). Below that, its default adapt
 * strategy is `Reflow(Main)`: it moves under the main pane ('below' here). 'sheet' follows
 * the `Levitate` bottom-sheet sample instead: hidden until opened, then in a bottom sheet.
 * Measured on the component itself, not the window.
 */
const props = withDefaults(defineProps<{
  /** Where the supporting pane goes when there's room for only one pane. */
  singlePane?: 'below' | 'sheet'
  /** With `singlePane="sheet"`: whether the sheet is open (v-model:open). */
  open?: boolean
  /** With `singlePane="sheet"`: the sheet's title. */
  sheetTitle?: string
  /** Whether the extra pane (`#extra`) is open. It takes the supporting pane's place with two panes, and the whole space with one. */
  showExtra?: boolean
  /** Extra pane width when it sits beside the others. Defaults to M3's 360px (412px from the large width class). */
  extraWidth?: string
  /** Supporting pane width in the two-pane layout. Defaults to M3's 360px (412px from the large width class). */
  supportingWidth?: string
  /** Two panes: a drag handle between them resizes the supporting pane, settling to the closest of `anchors`. */
  resizable?: boolean
  /** Supporting pane widths the resize settles to: px numbers or `'NN%'` of the space. 0 hides the supporting pane, `'100%'` the main one. Defaults to `[0, 360, 412, '50%', '100%']`. */
  anchors?: PaneAnchor[]
  /** Remembers the resized width in localStorage under this key. Without it, a resize lasts until the page reloads. */
  resizeKey?: string
}>(), { singlePane: 'below', open: false, showExtra: false, resizable: false })

const emit = defineEmits<{ 'update:open': [boolean]; 'update:showExtra': [boolean]; resize: [PaneAnchor] }>()

defineSlots<{
  main?: (props: { twoPane: boolean }) => unknown
  supporting?: (props: { twoPane: boolean }) => unknown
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
const width = computed(() => props.supportingWidth ?? preferred.value)
const closeExtra = () => emit('update:showExtra', false)

// The extra pane is shown while it's the current destination. Where it doesn't fit beside both
// others the supporting pane gives way (SupportingPaneScaffold's Hide adapt strategy); with one
// pane it takes the whole space.
const extraOpen = computed(() => props.showExtra && !!slots.extra)
const extraInRow = computed(() => extraOpen.value && partitions.value > 1)
const supportingOut = computed(() => extraOpen.value && partitions.value === 2)
const extraW = computed(() => props.extraWidth ?? preferred.value)
const rowWidth = computed(() => {
  if (!extraInRow.value) return rootWidth.value
  const w = /^[\d.]+px$/.test(extraW.value) ? parseFloat(extraW.value) : 360
  return Math.max(0, rootWidth.value - w - 24)
})
const resizing = computed(() => props.resizable && twoPane.value && !supportingOut.value)
const supportingEl = ref<HTMLElement>()
const handleEl = ref<HTMLElement>()
const t = useLocale()
const resize = usePaneResize({
  pane: supportingEl,
  handle: handleEl,
  enabled: () => resizing.value,
  side: 'end',
  width: rowWidth,
  anchors: () => props.anchors,
  initial: () => width.value,
  storageKey: () => props.resizeKey,
  onChange: (a) => emit('resize', a),
})
const supportingCollapsed = computed(() => resizing.value && resize.collapsed.value === 'pane')
const mainCollapsed = computed(() => resizing.value && resize.collapsed.value === 'other')
const inSheet = computed(() => !twoPane.value && props.singlePane === 'sheet')
// Once the pane fits beside the main one, an open sheet would pop back up on the next narrowing.
watch(twoPane, (two) => {
  if (two && props.open) emit('update:open', false)
})
</script>

<template>
  <div ref="root" class="flex" :class="[twoPane ? 'overflow-hidden' : 'flex-col overflow-y-auto', !resizing && 'gap-6']">
    <!--
      Two panes: each scrolls on its own (give the component a height). One pane, 'below': the
      whole thing scrolls as a single column.
    -->
    <div
      class="min-w-0"
      :class="twoPane ? ['min-h-0 flex-1 overflow-auto', mainCollapsed && 'invisible'] : ['shrink-0', extraOpen && 'hidden']"
      :inert="mainCollapsed || undefined"
      :aria-hidden="mainCollapsed || undefined"
    >
      <slot name="main" :two-pane="twoPane" />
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
      v-if="!inSheet"
      ref="supportingEl"
      :class="twoPane ? ['min-h-0 shrink-0 overflow-auto', supportingCollapsed && 'invisible', supportingOut && 'hidden'] : ['shrink-0', extraOpen && 'hidden']"
      :style="twoPane && !resizing ? { width } : undefined"
      :inert="supportingCollapsed || supportingOut || undefined"
      :aria-hidden="supportingCollapsed || supportingOut || undefined"
    >
      <slot name="supporting" :two-pane="twoPane" />
    </div>
    <MBottomSheet
      v-else
      :model-value="open"
      :title="sheetTitle"
      @update:model-value="emit('update:open', $event)"
    >
      <slot name="supporting" :two-pane="false" />
    </MBottomSheet>
    <template v-if="$slots.extra">
      <!-- With resizing the root has no gap: the handle is the first spacer, this the second -->
      <div v-if="extraInRow && resizing" class="w-6 shrink-0" aria-hidden="true" />
      <div
        v-show="extraOpen"
        :class="twoPane ? 'min-h-0 shrink-0 overflow-auto' : 'shrink-0'"
        :style="extraInRow ? { width: extraW } : undefined"
      >
        <slot name="extra" :two-pane="twoPane" :close="closeExtra" />
      </div>
    </template>
  </div>
</template>
