<script setup lang="ts">
/**
 * M3's app frame (Compose's `Scaffold`): a top app bar, the scrolling content, a bottom bar, a floating action
 * button and a snackbar host, each in its place. The content scrolls on its own between the bars, and its element
 * is handed to the `#topBar` slot as `scrollTarget`, so an `MTopAppBar` can react to it (`scroll-behavior`). The FAB
 * sits 16dp above the bottom bar (or over it with `fab-position="end-overlay"`). Snackbars shown with
 * `showSnackbar()` (a template ref) appear one at a time just above the bottom bar, and the FAB moves up out of
 * their way, as in Gmail. It has no size of its own: give it one (`class="h-dvh"`).
 *
 * @slot topBar The top app bar: `{ scrollTarget }`, the scrolling content element
 * @slot default The content, which scrolls between the bars: `{ scrollTarget }`
 * @slot bottomBar A bottom app bar, navigation bar or toolbar
 * @slot fab The floating action button
 * @event snackbar Emitted when a snackbar closes, with how: `'action'` or `'dismissed'`
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import MIconButton from './MIconButton.vue'
import { useLocale } from '../composables/useLocale'
import { vRipple } from '../directives/vRipple'

export interface ScaffoldSnackbarOptions {
  /** A text button on the snackbar; pressing it resolves `showSnackbar()` with `'action'` */
  actionLabel?: string
  /** A close (✕) button */
  withDismissAction?: boolean
  /** `'short'` (4s), `'long'` (10s), `'indefinite'` (until acted on or dismissed) or ms. Defaults to short, or indefinite with an action */
  duration?: 'short' | 'long' | 'indefinite' | number
}
export type ScaffoldSnackbarResult = 'action' | 'dismissed'

const props = withDefaults(defineProps<{
  /** Where the FAB sits: start, center or end 16dp above the bottom bar, or `end-overlay`, over the bottom bar */
  fabPosition?: 'start' | 'center' | 'end' | 'end-overlay'
}>(), { fabPosition: 'end' })

const emit = defineEmits<{ snackbar: [result: ScaffoldSnackbarResult] }>()

defineSlots<{
  topBar?: (props: { scrollTarget: HTMLElement | null }) => unknown
  default?: (props: { scrollTarget: HTMLElement | null }) => unknown
  bottomBar?: () => unknown
  fab?: () => unknown
}>()

const t = useLocale()
const scrollEl = ref<HTMLElement | null>(null)
const bottomBarEl = ref<HTMLElement | null>(null)
const fabEl = ref<HTMLElement | null>(null)
const bottomBarHeight = ref(0)

// Scaffold.kt: FabSpacing 16dp above the bottom bar (or the bottom, overlaying it). Departure: Compose stacks the
// snackbar on top of the FAB; Android apps like Gmail (CoordinatorLayout) keep it just above the bottom bar and
// move the FAB up out of its way, which is what this does.
const FAB_SPACING = 16
const SNACKBAR_MARGIN = 12
const snackbarEl = ref<HTMLElement | null>(null)
const snackbarHeight = ref(0)
const fabBottom = computed(() => (props.fabPosition === 'end-overlay' ? 0 : bottomBarHeight.value) + FAB_SPACING)
// How far the FAB moves up while a snackbar shows: to 16dp above the snackbar
const fabLift = computed(() => {
  if (!snackbarHeight.value) return 0
  const top = bottomBarHeight.value + SNACKBAR_MARGIN + snackbarHeight.value
  return Math.max(0, top + FAB_SPACING - fabBottom.value)
})

// The bottom bar can come and go (a navigation bar only on phones): follow whichever element is there
let observer: ResizeObserver | undefined
onMounted(() => {
  if (typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(() => { bottomBarHeight.value = bottomBarEl.value?.offsetHeight ?? 0 })
  watch(bottomBarEl, (el, old) => {
    if (old) observer?.unobserve(old)
    if (el) observer?.observe(el)
    bottomBarHeight.value = el?.offsetHeight ?? 0
  }, { immediate: true, flush: 'post' })
})

// ── Snackbars (SnackbarHostState): one at a time, the rest wait their turn ──
interface Shown extends ScaffoldSnackbarOptions { id: number; message: string; resolve: (r: ScaffoldSnackbarResult) => void }
const current = shallowRef<Shown | null>(null)
const queue: Shown[] = []
let nextId = 1
let timer: ReturnType<typeof setTimeout> | undefined

function durationMs(s: Shown) {
  const d = s.duration ?? (s.actionLabel ? 'indefinite' : 'short')
  if (typeof d === 'number') return d
  return d === 'short' ? 4000 : d === 'long' ? 10000 : 0
}
function showNext() {
  if (current.value || !queue.length) return
  const next = queue.shift()!
  current.value = next
  nextTick(() => { snackbarHeight.value = snackbarEl.value?.offsetHeight ?? 0 })
  const ms = durationMs(next)
  if (ms > 0) timer = setTimeout(() => close('dismissed'), ms)
}
function close(result: ScaffoldSnackbarResult) {
  const s = current.value
  if (!s) return
  clearTimeout(timer)
  current.value = null
  snackbarHeight.value = 0
  s.resolve(result)
  emit('snackbar', result)
  // The next one waits for this one's 75ms fade out (Compose fades one out before the next comes in)
  setTimeout(showNext, 100)
}

/** Shows a snackbar (after any already showing); resolves with how it closed */
function showSnackbar(message: string, options: ScaffoldSnackbarOptions = {}): Promise<ScaffoldSnackbarResult> {
  return new Promise((resolve) => {
    queue.push({ ...options, id: nextId++, message, resolve })
    showNext()
  })
}
/** Closes the snackbar on screen (it resolves with `'dismissed'`) */
function dismissSnackbar() { close('dismissed') }

onBeforeUnmount(() => {
  observer?.disconnect()
  clearTimeout(timer)
  current.value?.resolve('dismissed')
  queue.splice(0).forEach((s) => s.resolve('dismissed'))
})

defineExpose({ showSnackbar, dismissSnackbar })
</script>

<template>
  <div class="m3-scaffold">
    <slot name="topBar" :scroll-target="scrollEl" />
    <div class="relative min-h-0 flex-1">
      <div ref="scrollEl" class="absolute inset-0 overflow-y-auto overscroll-contain">
        <slot :scroll-target="scrollEl" />
      </div>
    </div>
    <div v-if="$slots.bottomBar" ref="bottomBarEl" class="relative z-1 shrink-0">
      <slot name="bottomBar" />
    </div>

    <div
      v-if="$slots.fab"
      ref="fabEl"
      class="m3-scaffold-fab absolute z-2"
      :class="fabPosition === 'start' ? 'start-4' : fabPosition === 'center' ? 'left-1/2 -translate-x-1/2' : 'end-4'"
      :style="{ bottom: `${fabBottom}px`, transform: `translateY(${-fabLift}px)` }"
    >
      <slot name="fab" />
    </div>

    <!-- SnackbarTokens: inverse-surface, 4dp corners, elevation 3; 48dp single line, 68dp two lines -->
    <div
      class="pointer-events-none absolute inset-x-0 z-3 flex justify-center p-3"
      :style="{ bottom: `${bottomBarHeight}px` }"
      aria-live="polite"
    >
      <Transition name="m3-scaffold-snackbar">
        <div
          v-if="current"
          ref="snackbarEl"
          :key="current.id"
          class="pointer-events-auto flex min-h-12 w-full max-w-[600px] items-center gap-2 rounded-xs bg-inverse-surface py-1 ps-4 pe-2 text-inverse-on-surface shadow-elevation-3"
          role="status"
        >
          <span class="min-w-0 flex-1 py-2.5 text-body-medium">{{ current.message }}</span>
          <button
            v-if="current.actionLabel"
            v-ripple
            type="button"
            class="relative shrink-0 rounded-full px-3 py-2.5 text-label-large text-inverse-primary hover:bg-inverse-primary/8 focus-visible:bg-inverse-primary/10 focus-visible:outline-none active:bg-inverse-primary/10"
            @click="close('action')"
          >{{ current.actionLabel }}</button>
          <MIconButton
            v-if="current.withDismissAction"
            icon="close"
            :label="t.close"
            class="shrink-0 text-inverse-on-surface"
            @click="close('dismissed')"
          />
        </div>
      </Transition>
    </div>
  </div>
</template>

<style>
@layer base {
  /* Defaults a consumer's utilities override (no size of its own: give it a height) */
  .m3-scaffold {
    position: relative;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background-color: var(--color-surface);
  }
}
/* The FAB makes way for a snackbar with the emphasized easing; on its way down it waits for the fade out */
.m3-scaffold-fab {
  transition: transform 300ms cubic-bezier(0.2, 0, 0, 1);
}
/* SnackbarHost's FadeInFadeOut: in over 150ms from 80% scale, out over 75ms */
.m3-scaffold-snackbar-enter-active {
  transition: opacity 150ms linear, transform 150ms cubic-bezier(0.2, 0, 0, 1);
}
.m3-scaffold-snackbar-leave-active {
  transition: opacity 75ms linear;
}
.m3-scaffold-snackbar-enter-from {
  opacity: 0;
  transform: scale(0.8);
}
.m3-scaffold-snackbar-leave-to {
  opacity: 0;
}
</style>
