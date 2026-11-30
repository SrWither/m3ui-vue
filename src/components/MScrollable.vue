<script setup lang="ts">
/**
 * A constrained scroll area — vertical, horizontal, or both directions. Shows the browser's scrollbar, or M3's
 * own: `scrollbar="indicator"` is the thin visual-only one (Compose's `Modifier.nonInteractiveScrollbar`),
 * `scrollbar="interactive"` the 8dp one you can drag or click to jump (`Modifier.interactiveScrollbar`). Both
 * appear while scrolling and fade out after; hovering the interactive one keeps it visible.
 *
 * @slot default The scrolling content.
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { fastOutSlowIn } from '../composables/_useSpring'

const props = withDefaults(
  defineProps<{
    /** Scroll direction */
    direction?: 'vertical' | 'horizontal' | 'both'
    /** Fixed height (CSS value) */
    height?: string
    /** Maximum height (CSS value) */
    maxHeight?: string
    /**
     * `native`: the browser's scrollbar. `indicator`: M3's thin scrollbar, visual only (scroll with the wheel,
     * touch or keys). `interactive`: M3's 8dp scrollbar; drag its thumb, or press the track to jump there.
     * `none`: no scrollbar at all.
     */
    scrollbar?: 'native' | 'indicator' | 'interactive' | 'none'
    /** With `scrollbar="indicator"` or `"interactive"`: show it only while scrolling, fading out after (false keeps it visible) */
    scrollbarFade?: boolean
  }>(),
  { direction: 'vertical', scrollbar: 'native', scrollbarFade: true },
)

const overflowClasses: Record<string, string> = {
  vertical: 'overflow-y-auto overflow-x-hidden',
  horizontal: 'overflow-x-auto overflow-y-hidden',
  both: 'overflow-auto',
}

const classes = computed(() => [
  overflowClasses[props.direction],
  props.scrollbar !== 'native' && 'm3-scrollable-hidden relative',
])

const style = computed(() => ({
  height: props.height,
  maxHeight: props.maxHeight,
}))

// ── M3 scrollbars: NonInteractiveScrollbarDefaults ('indicator') and InteractiveScrollbarDefaults ('interactive')
const MIN_LENGTH = 24
const MAX_FRACTION = 0.9
const MAIN_INSET = 2
const FADE_DELAY = 400
const FADE_DURATION = 250

const rootEl = ref<HTMLElement>()
const vTrack = ref<HTMLElement>()
const hTrack = ref<HTMLElement>()
const vThumb = ref<HTMLElement>()
const hThumb = ref<HTMLElement>()
const own = computed(() => props.scrollbar === 'indicator' || props.scrollbar === 'interactive')
const interactive = computed(() => props.scrollbar === 'interactive')
const showV = computed(() => own.value && props.direction !== 'horizontal')
const showH = computed(() => own.value && props.direction !== 'vertical')
const thickness = () => (interactive.value ? 8 : 4)
const crossInset = () => (interactive.value ? 2 : 0)

let alpha = props.scrollbarFade ? 0 : 1
let fadeTimer = 0
let fadeRaf = 0
let rtl = false
// Interactive: the pointer over a track keeps it visible; a captured pointer drags the thumb
const hovered = ref<'v' | 'h' | null>(null)
const thumbHover = ref<'v' | 'h' | null>(null)
const pressed = ref<'v' | 'h' | null>(null)

// One axis: track length, thumb length and the thumb's offset along the track
function thumb(viewport: number, content: number, offset: number) {
  if (content <= viewport || viewport === 0) return null
  const track = viewport - 2 * MAIN_INSET
  if (track <= 0 || track < MIN_LENGTH) return null
  const length = Math.min(Math.max(track * (viewport / content), MIN_LENGTH), Math.max(track * MAX_FRACTION, MIN_LENGTH))
  const max = content - viewport
  return { track, length, offset: max > 0 ? (offset / max) * (track - length) : 0 }
}

function draw() {
  const el = rootEl.value
  if (!el) return
  const { scrollTop, scrollHeight, clientHeight, clientWidth, scrollWidth } = el
  // scrollLeft is negative (or reversed) in RTL; work with the distance from the start
  const scrollLeft = Math.abs(el.scrollLeft)
  const thick = thickness()
  const cross = crossInset()
  if (vTrack.value && vThumb.value) {
    const t = thumb(clientHeight, scrollHeight, scrollTop)
    const s = vTrack.value.style
    s.display = t ? '' : 'none'
    if (t) {
      // The track lives in the scrolled content, so it's moved back by the scroll offset; it sits at the end edge
      const x = el.scrollLeft + (rtl ? cross : clientWidth - cross - thick)
      s.width = `${thick}px`
      s.height = `${t.track}px`
      s.transform = `translate(${x}px, ${scrollTop + MAIN_INSET}px)`
      s.opacity = String(alpha)
      vThumb.value.style.height = `${t.length}px`
      vThumb.value.style.transform = `translateY(${t.offset}px)`
    }
  }
  if (hTrack.value && hThumb.value) {
    const t = thumb(clientWidth, scrollWidth, scrollLeft)
    const s = hTrack.value.style
    s.display = t ? '' : 'none'
    if (t) {
      s.width = `${t.track}px`
      s.height = `${thick}px`
      s.transform = `translate(${el.scrollLeft + MAIN_INSET}px, ${scrollTop + clientHeight - cross - thick}px)`
      s.opacity = String(alpha)
      const start = rtl ? t.track - t.offset - t.length : t.offset
      hThumb.value.style.width = `${t.length}px`
      hThumb.value.style.transform = `translateX(${start}px)`
    }
  }
}

function show() {
  cancelAnimationFrame(fadeRaf)
  clearTimeout(fadeTimer)
  alpha = 1
}
// FADE_DELAY after the last scroll (and once no pointer is on or holding the scrollbar) it fades out
function scheduleFade() {
  if (!props.scrollbarFade || hovered.value || pressed.value) return
  clearTimeout(fadeTimer)
  fadeTimer = window.setTimeout(fadeOut, FADE_DELAY)
}

function onScroll() {
  if (!own.value) return
  if (props.scrollbarFade) {
    show()
    scheduleFade()
  }
  draw()
}

function fadeOut() {
  const start = performance.now()
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / FADE_DURATION)
    // tween()'s default easing
    alpha = 1 - fastOutSlowIn(t)
    draw()
    if (t < 1) fadeRaf = requestAnimationFrame(step)
  }
  fadeRaf = requestAnimationFrame(step)
}

// ── Interactive: pointer handling (InteractiveScrollbar.kt's onPointerEvent) ──
let grab = 0 // where along the thumb it was grabbed, px from its start
let pressAt = 0 // a track press: where, to start dragging only once the thumb is under it
let dragging = false

function axisPos(axis: 'v' | 'h', e: PointerEvent) {
  const track = (axis === 'v' ? vTrack : hTrack).value!
  const r = track.getBoundingClientRect()
  const p = axis === 'v' ? e.clientY - r.top : e.clientX - r.left
  return axis === 'h' && rtl ? r.width - p : p
}
function metrics(axis: 'v' | 'h') {
  const el = rootEl.value!
  return axis === 'v'
    ? { t: thumb(el.clientHeight, el.scrollHeight, el.scrollTop), max: el.scrollHeight - el.clientHeight }
    : { t: thumb(el.clientWidth, el.scrollWidth, Math.abs(el.scrollLeft)), max: el.scrollWidth - el.clientWidth }
}
function scrollToFraction(axis: 'v' | 'h', f: number) {
  const el = rootEl.value!
  const { max } = metrics(axis)
  if (axis === 'v') el.scrollTop = f * max
  else el.scrollLeft = (rtl ? -1 : 1) * f * max
}
function inThumb(axis: 'v' | 'h', pos: number) {
  const { t } = metrics(axis)
  return !!t && pos >= t.offset && pos <= t.offset + t.length
}

function onTrackDown(axis: 'v' | 'h', e: PointerEvent) {
  if (!interactive.value || e.button !== 0) return
  // Touch can't wake a faded-out scrollbar (no hover first)
  if (alpha === 0 && !hovered.value) return
  e.preventDefault()
  e.stopPropagation()
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  show()
  pressed.value = axis
  dragging = false
  const pos = axisPos(axis, e)
  const { t } = metrics(axis)
  if (!t) return
  if (inThumb(axis, pos)) {
    grab = Math.min(Math.max(pos - t.offset, 0), t.length)
    dragging = true
  } else {
    // Jump so the thumb centers on the press
    pressAt = pos
    const span = t.track - t.length
    const start = Math.min(Math.max(pos - t.length / 2, 0), span)
    scrollToFraction(axis, span > 0 ? start / span : 0)
  }
  draw()
}
function onTrackMove(axis: 'v' | 'h', e: PointerEvent) {
  if (pressed.value !== axis) {
    if (e.pointerType === 'mouse' && interactive.value) thumbHover.value = inThumb(axis, axisPos(axis, e)) ? axis : null
    return
  }
  const { t } = metrics(axis)
  if (!t) return
  if (!dragging) {
    // A track press drags only once the jump put the thumb under the press point
    if (!inThumb(axis, pressAt)) return
    grab = Math.min(Math.max(pressAt - t.offset, 0), t.length)
    dragging = true
  }
  const span = t.track - t.length
  const start = Math.min(Math.max(axisPos(axis, e) - grab, 0), span)
  scrollToFraction(axis, span > 0 ? start / span : 0)
}
function onTrackUp() {
  pressed.value = null
  dragging = false
  scheduleFade()
}
function onTrackEnter(axis: 'v' | 'h') {
  if (!interactive.value) return
  hovered.value = axis
  show()
  draw()
}
function onTrackLeave() {
  hovered.value = null
  thumbHover.value = null
  scheduleFade()
}
// InteractiveScrollbarDefaults: Outline at 70% idle, 80% hovered, 95% pressed or dragged
const thumbOpacity = (axis: 'v' | 'h') =>
  pressed.value === axis ? 95 : thumbHover.value === axis ? 80 : 70

let resizeObserver: ResizeObserver | undefined
onMounted(() => {
  if (!rootEl.value) return
  rtl = getComputedStyle(rootEl.value).direction === 'rtl'
  resizeObserver = new ResizeObserver(draw)
  resizeObserver.observe(rootEl.value)
  if (rootEl.value.firstElementChild) resizeObserver.observe(rootEl.value.firstElementChild)
  draw()
})
onUnmounted(() => {
  resizeObserver?.disconnect()
  clearTimeout(fadeTimer)
  cancelAnimationFrame(fadeRaf)
})
watch(() => [props.scrollbar, props.scrollbarFade, props.direction], () => {
  alpha = props.scrollbarFade ? 0 : 1
  requestAnimationFrame(draw)
})
</script>

<template>
  <div ref="rootEl" :class="classes" :style="style" @scroll.passive="onScroll">
    <slot />
    <span
      v-if="showV"
      ref="vTrack"
      aria-hidden="true"
      class="m3-scrollable-track"
      :class="interactive && 'm3-scrollable-track-interactive'"
      @pointerdown="onTrackDown('v', $event)"
      @pointermove="onTrackMove('v', $event)"
      @pointerup="onTrackUp"
      @pointercancel="onTrackUp"
      @pointerenter="onTrackEnter('v')"
      @pointerleave="onTrackLeave"
    >
      <span ref="vThumb" class="m3-scrollable-thumb" :style="interactive ? { '--m3-thumb-alpha': `${thumbOpacity('v')}%` } : undefined" />
    </span>
    <span
      v-if="showH"
      ref="hTrack"
      aria-hidden="true"
      class="m3-scrollable-track"
      :class="interactive && 'm3-scrollable-track-interactive'"
      @pointerdown="onTrackDown('h', $event)"
      @pointermove="onTrackMove('h', $event)"
      @pointerup="onTrackUp"
      @pointercancel="onTrackUp"
      @pointerenter="onTrackEnter('h')"
      @pointerleave="onTrackLeave"
    >
      <span ref="hThumb" class="m3-scrollable-thumb" :style="interactive ? { '--m3-thumb-alpha': `${thumbOpacity('h')}%` } : undefined" />
    </span>
  </div>
</template>

<style>
.m3-scrollable-hidden {
  scrollbar-width: none;
}
.m3-scrollable-hidden::-webkit-scrollbar {
  display: none;
}
.m3-scrollable-track {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
  opacity: 0;
  z-index: 1;
}
.m3-scrollable-track-interactive {
  pointer-events: auto;
  touch-action: none;
}
.m3-scrollable-thumb {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border-radius: 9999px;
  /* Outline at 70% (NonInteractiveScrollbarDefaults; the interactive one goes 80% hovered, 95% pressed) */
  background: color-mix(in srgb, var(--color-outline) var(--m3-thumb-alpha, 70%), transparent);
  transition: background-color 150ms linear;
}
</style>
