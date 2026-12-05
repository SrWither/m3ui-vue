<script setup lang="ts">
/**
 * The M3 slider — vertical bar thumb, rounded track with gap, standard/centered/range variants, horizontal or
 * vertical.
 *
 * @event update:modelValue Emitted while dragging and on key presses, with the new value (a `[low, high]` pair
 *   for the range variant).
 * @event blur Emitted when focus leaves the slider (both thumbs, for a range)
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useFieldValidation, useFocusLeave } from '../composables/_useFieldValidation'
import type { ValidateOn, ValidationRule } from '../composables/validation'
import MIcon from './MIcon.vue'
import { isRtl } from '../composables/_rtl'
import { useLocale } from '../composables/useLocale'

const props = withDefaults(
  defineProps<{
    /** Current value — a tuple when variant is range */
    modelValue: number | [number, number]
    /** Minimum value */
    min?: number
    /** Maximum value */
    max?: number
    /** Step increment: the values emitted snap to it; while dragging (without stops) the thumb still follows the pointer smoothly and settles on its step when released */
    step?: number
    /** Disables the slider */
    disabled?: boolean
    /** Label text */
    label?: string
    /** Error state. A string is also the message */
    error?: boolean | string
    /** Error message shown when `error` is true */
    errorLabel?: string
    /** Marks it as required (asterisk); a slider always has a value, so use `rules` (e.g. `min(1)`) for limits */
    required?: boolean
    /** Validation rules (functions or a Standard Schema); see `MForm` */
    rules?: ValidationRule | ValidationRule[]
    /** When the rules are checked and shown: on leaving it (default), on change, or only on submit */
    validateOn?: ValidateOn
    /** Wait this long (ms) after the value stops changing before re-checking (one request for an async rule, not one per key). Defaults to its `MForm`'s */
    validateDebounce?: number
    /** The key of this field in its `MForm` */
    name?: string
    /** Show current value beside label */
    showValue?: boolean
    /** Show value tooltip while dragging */
    showTooltip?: boolean
    /** Slider orientation */
    orientation?: 'horizontal' | 'vertical'
    /** Track and thumb size */
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
    /** Standard, centered (from middle), or range (two thumbs) */
    variant?: 'standard' | 'centered' | 'range'
    /** Show stop dots at each step (max 30 visible), and make a dragged thumb snap from step to step instead of following the pointer smoothly (a discrete slider) */
    stops?: boolean
    /** Material Symbol icon shown before the slider — hides once the fill reaches it */
    icon?: string
    /** Base color — used for the fill and thumb unless overridden by fillColor/thumbColor */
    color?: 'primary' | 'secondary' | 'tertiary' | 'error'
    /** Custom color (hex, rgb(), a CSS var, etc.) for the filled/active portion of the track and the corner dot. Defaults to `color`'s M3 token. */
    fillColor?: string
    /** Replaces the draggable bar thumb with an icon. */
    thumbIcon?: string
    /** Custom color (hex, rgb(), a CSS var, etc.) for the thumb (bar or icon). Defaults to `color`'s M3 token. */
    thumbColor?: string
  }>(),
  {
    min: 0,
    max: 100,
    step: 1,
    disabled: false,
    showValue: false,
    showTooltip: false,
    orientation: 'horizontal',
    size: 'xs',
    variant: 'standard',
    stops: false,
    color: 'primary',
  },
)

const emit = defineEmits<{ 'update:modelValue': [number | [number, number]]; blur: [] }>()

const t = useLocale()
const trackEl = ref<HTMLElement>()
const thumbEls = ref<HTMLElement[]>([])
const rootEl = ref<HTMLElement | null>(null)

const validation = useFieldValidation({
  value: () => props.modelValue,
  rules: () => props.rules,
  required: () => props.required,
  error: () => props.error,
  errorLabel: () => props.errorLabel,
  name: () => props.name,
  validateOn: () => props.validateOn,
  validateDebounce: () => props.validateDebounce,
  disabled: () => props.disabled,
  focus: () => { (isRange.value ? thumbEls.value[0] : trackEl.value)?.focus() },
  el: () => rootEl.value,
  setValue: (v) => emit('update:modelValue', v as number | [number, number]),
})
/** Its own `disabled` or its MForm's */
const isDisabled = validation.disabled
const { hasError, message: errorMessage, messageId } = validation
const onFocusOut = useFocusLeave(() => rootEl.value, () => {
  validation.onBlur()
  emit('blur')
})
// Range: 0 = the start (low) thumb, 1 = the end (high) one
const dragging = ref<false | 'single' | 0 | 1>(false)
const focused = ref(false)
const focusedThumb = ref<0 | 1 | null>(null)
// Range: a press focuses the thumb it moves (so the arrows move that one next), from script, which browsers take as
// :focus-visible. The ring is ours instead: only for focus from the keyboard, or once the keys are used after a press
const keyboardThumb = ref<0 | 1 | null>(null)
let focusingFromPointer = false
function focusThumb(idx: 0 | 1) {
  focusingFromPointer = true
  thumbEls.value[idx]?.focus({ preventScroll: true })
  focusingFromPointer = false
}
function onThumbFocus(idx: 0 | 1) {
  focusedThumb.value = idx
  keyboardThumb.value = focusingFromPointer ? null : idx
}
function onThumbBlur() {
  focusedThumb.value = null
  keyboardThumb.value = null
}
const isVertical = computed(() => props.orientation === 'vertical')
const isRange = computed(() => props.variant === 'range')
const isCentered = computed(() => props.variant === 'centered')

const val = computed(() => {
  if (isRange.value) {
    const v = props.modelValue as [number, number]
    return { lo: Math.min(v[0], v[1]), hi: Math.max(v[0], v[1]) }
  }
  return { lo: props.modelValue as number, hi: props.modelValue as number }
})

function toPct(v: number) {
  const range = props.max - props.min
  return range === 0 ? 0 : ((v - props.min) / range) * 100
}

// Where the pointer is along the track (0–1) while dragging. Without stops the dragged thumb follows it smoothly
// instead of jumping from step to step (the value emitted still snaps to `step`) and settles on its step when
// released; with stops it snaps as it goes, like Compose's discrete slider
const pointerRatio = ref<number | null>(null)
const freePct = computed(() => (!props.stops && dragging.value !== false && pointerRatio.value !== null ? pointerRatio.value * 100 : null))
const pctLo = computed(() => {
  const f = freePct.value
  if (f !== null && (dragging.value === 'single' || dragging.value === 0)) return isRange.value ? Math.min(f, toPct(val.value.hi)) : f
  return toPct(val.value.lo)
})
const pctHi = computed(() => {
  const f = freePct.value
  if (f !== null && dragging.value === 1) return Math.max(f, toPct(val.value.lo))
  return toPct(val.value.hi)
})
const centerPct = computed(() => toPct(0))

// Start/end anchor dots hide once the fill has actually covered their spot —
// visible while that corner is still "unreached" track, hidden once passed.
// Standard never gets a start indicator at all (matches the official M3
// slider: only the far/unreached end is ever marked).
const startDotHidden = computed(() => {
  if (startLen.value < s.value.dotInset + s.value.dot / 2) return true
  if (props.variant === 'centered') return Math.min(pctLo.value, centerPct.value) <= 0
  if (props.variant === 'range') return pctLo.value <= 0
  return true
})
const endDotHidden = computed(() => {
  if (endLen.value < s.value.dotInset + s.value.dot / 2) return true
  if (props.variant === 'centered') return Math.max(pctLo.value, centerPct.value) >= 100
  if (props.variant === 'range') return pctHi.value >= 100
  return pctLo.value >= 100
})

// Near the ends, the inactive piece between a thumb and the track's end gets shorter than its own corner: like
// Compose's Slider (drawTrack only draws an inactive piece longer than its corner radius, with its stop indicator),
// it goes, and the dot goes as soon as it no longer fits inside it (it was left floating in the thumb's gap).
// Needs the track's length in px, measured; before that (server render) both behave as before.
const trackLen = ref(0)
let resizeObserver: ResizeObserver | undefined
const measureTrack = () => {
  const el = trackEl.value
  if (el) trackLen.value = isVertical.value ? el.offsetHeight : el.offsetWidth
}
onMounted(() => {
  measureTrack()
  if (typeof ResizeObserver === 'undefined' || !trackEl.value) return
  resizeObserver = new ResizeObserver(measureTrack)
  resizeObserver.observe(trackEl.value)
})
onBeforeUnmount(() => resizeObserver?.disconnect())
/** A thumb's clamped position (clampedPos) in px from the start */
const posPx = (pct: number) => {
  const inset = s.value.thumbInset
  return Math.min(Math.max((pct / 100) * trackLen.value, inset), trackLen.value - inset)
}
// Length of the inactive piece at each end that a thumb bounds (Infinity where no thumb does, or before measuring)
const startLen = computed(() => {
  if (!trackLen.value) return Infinity
  if (props.variant === 'range') return posPx(pctLo.value) - gap.value
  if (props.variant === 'centered' && pctLo.value <= centerPct.value) return posPx(pctLo.value) - gap.value
  return Infinity
})
const endLen = computed(() => {
  if (!trackLen.value) return Infinity
  if (props.variant === 'range') return trackLen.value - posPx(pctHi.value) - gap.value
  if (props.variant === 'centered' && pctLo.value < centerPct.value) return Infinity
  return trackLen.value - posPx(pctLo.value) - gap.value
})
const startPieceHidden = computed(() => startLen.value <= fullR.value)
const endPieceHidden = computed(() => endLen.value <= fullR.value)

const sizeMap = {
  // thumbH 44 matches SliderTokens.HandleHeight exactly — hitArea bumped from
  // 38 to 46 to keep containing it (was sized for the old 32px handle).
  xs: { track: 16, thumbW: 4, thumbH: 44, dot: 4, gap: 6, hitArea: 46, radius: 6, dotInset: 12, thumbInset: 5, iconSize: 14, thumbIconSize: 22 },
  sm: { track: 28, thumbW: 4, thumbH: 40, dot: 5, gap: 7, hitArea: 46, radius: 8, dotInset: 13, thumbInset: 6, iconSize: 16, thumbIconSize: 28 },
  md: { track: 54, thumbW: 5, thumbH: 62, dot: 5, gap: 8, hitArea: 66, radius: 12, dotInset: 15, thumbInset: 7, iconSize: 20, thumbIconSize: 42 },
  lg: { track: 72, thumbW: 5, thumbH: 78, dot: 6, gap: 10, hitArea: 82, radius: 14, dotInset: 17, thumbInset: 8, iconSize: 24, thumbIconSize: 52 },
  xl: { track: 96, thumbW: 6, thumbH: 98, dot: 7, gap: 10, hitArea: 100, radius: 18, dotInset: 19, thumbInset: 9, iconSize: 28, thumbIconSize: 66 },
}

const s = computed(() => sizeMap[props.size] ?? sizeMap.xs)

// The corner `icon` is much bigger than the plain dot, so dotInset alone
// isn't enough clearance from the thumb's resting spot — it reads as jammed
// into the corner right at 0%/100%. Give it its own, thumb-aware inset. This
// only meaningfully changes the "not yet reached" look; once the thumb has
// moved past, it's already far away regardless of the exact inset.
const iconInset = computed(() => s.value.thumbInset + s.value.thumbW / 2 + s.value.iconSize / 2 + 3)

// A thumbIcon is much wider along the travel axis than the plain bar, so the
// fixed track gap isn't enough to clear it — it'd visually touch the fill on
// both sides. Widen the gap to the icon's own half-width when thumbIcon is set.
const gap = computed(() => {
  if (!props.thumbIcon) return s.value.gap
  return Math.max(s.value.gap, s.value.thumbIconSize / 2 + 4)
})

const activeColorMap: Record<string, string> = {
  primary: 'var(--color-primary)',
  secondary: 'var(--color-secondary)',
  tertiary: 'var(--color-tertiary)',
  error: 'var(--color-error)',
}
// `fillColor`/`thumbColor` accept a custom CSS color (hex, rgb(), a var, …) —
// not just an M3 role — that's the point of a "custom color" prop, otherwise
// it'd just duplicate `color`. A known role name still works as a shortcut.
function resolveActive(custom: string | undefined, base: 'primary' | 'secondary' | 'tertiary' | 'error') {
  const value = custom ?? base
  return activeColorMap[value] ?? value
}

// M3's SliderTokens fix the inactive track/stop-indicator color to
// secondary-container regardless of the active track's color (Inactive/Focus/
// Pressed TrackColor are all SecondaryContainer) — never derived from the
// active hue the way MCheckbox/MChip's containers are. Disabled state also
// isn't a single blanket opacity: DisabledActiveTrackOpacity/DisabledHandleOpacity
// = 38% on-surface, DisabledInactiveTrackOpacity = 12% on-surface.
const DISABLED_ACTIVE = 'color-mix(in srgb, var(--color-on-surface) 38%, transparent)'
const DISABLED_INACTIVE = 'color-mix(in srgb, var(--color-on-surface) 12%, transparent)'

// `ct` (fill + corner dot) and `thumbCt` (thumb bar/icon) each fall back to the
// base `color` prop, but can be overridden independently via `fillColor`/`thumbColor`.
const ct = computed(() => isDisabled.value
  ? { active: DISABLED_ACTIVE, inactive: DISABLED_INACTIVE }
  : { active: resolveActive(props.fillColor, props.color), inactive: 'var(--color-secondary-container)' })
const thumbCt = computed(() => isDisabled.value
  ? { active: DISABLED_ACTIVE, inactive: DISABLED_INACTIVE }
  : { active: resolveActive(props.thumbColor, props.color), inactive: 'var(--color-secondary-container)' })

function clamp(v: number) {
  const stepped = Math.round((v - props.min) / props.step) * props.step + props.min
  return Math.max(props.min, Math.min(props.max, +stepped.toFixed(10)))
}

function ratioFromEvent(e: PointerEvent) {
  if (!trackEl.value) return 0
  const rect = trackEl.value.getBoundingClientRect()
  if (isVertical.value) return 1 - Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
  // Right to left, the horizontal track is drawn mirrored (m3-rtl:-scale-x-100), so its minimum is at the right
  const x = isRtl(trackEl.value) ? rect.right - e.clientX : e.clientX - rect.left
  return Math.max(0, Math.min(1, x / rect.width))
}

function valueFromEvent(e: PointerEvent) {
  return clamp(props.min + ratioFromEvent(e) * (props.max - props.min))
}

// Range: like Compose's RangeSlider, a thumb never passes the other (start ∈ [min, end], end ∈ [start, max]), so
// the emitted pair is always [low, high]. A press takes the thumb on its side; on two overlapping thumbs, the
// first move's direction picks one (Compose's fix for taps and drags when thumbs overlap).
let overlapPress = false
function rangeValue(idx: 0 | 1, v: number): [number, number] {
  const { lo, hi } = val.value
  return idx === 0 ? [Math.min(v, hi), hi] : [lo, Math.max(v, lo)]
}

function onPointerDown(e: PointerEvent) {
  if (isDisabled.value) return
  e.preventDefault()
  const v = valueFromEvent(e)
  if (isRange.value) {
    const { lo, hi } = val.value
    overlapPress = false
    let idx: 0 | 1
    if (v <= lo && v < hi) idx = 0
    else if (v >= hi && v > lo) idx = 1
    else if (lo === hi) {
      // Right on two overlapping thumbs: wait for the drag's direction
      idx = 0
      overlapPress = true
    } else idx = Math.abs(v - lo) <= Math.abs(v - hi) ? 0 : 1
    dragging.value = idx
    focusThumb(idx)
    if (!overlapPress) emit('update:modelValue', rangeValue(idx, v))
  } else {
    dragging.value = 'single'
    emit('update:modelValue', v)
  }
  // Two overlapping thumbs follow the pointer only once its direction has picked one
  pointerRatio.value = overlapPress ? null : ratioFromEvent(e)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
}

function onPointerMove(e: PointerEvent) {
  if (dragging.value === false) return
  const v = valueFromEvent(e)
  if (isRange.value) {
    if (overlapPress) {
      if (v === val.value.lo) return
      overlapPress = false
      dragging.value = v > val.value.lo ? 1 : 0
      focusThumb(dragging.value)
    }
    pointerRatio.value = ratioFromEvent(e)
    emit('update:modelValue', rangeValue(dragging.value as 0 | 1, v))
  } else {
    pointerRatio.value = ratioFromEvent(e)
    emit('update:modelValue', v)
  }
}

function onPointerUp() {
  dragging.value = false
  pointerRatio.value = null
  overlapPress = false
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerUp)
}

const KEY_DELTA: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }

/** Step for a key: left and right swap on a mirrored (right-to-left) horizontal track, as in Compose's Slider */
function keyDelta(e: KeyboardEvent): number | undefined {
  const d = KEY_DELTA[e.key]
  if (d === undefined) return undefined
  return (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !isVertical.value && isRtl(trackEl.value) ? -d : d
}

function onKeyDown(e: KeyboardEvent) {
  if (isDisabled.value) return
  const delta = keyDelta(e)
  if (delta !== undefined) {
    e.preventDefault()
    emit('update:modelValue', clamp((props.modelValue as number) + delta * props.step))
  }
  if (e.key === 'Home') { e.preventDefault(); emit('update:modelValue', props.min) }
  if (e.key === 'End') { e.preventDefault(); emit('update:modelValue', props.max) }
}

// Range: each thumb is a slider of its own, moved by its keys within the other thumb
function onThumbKeyDown(idx: 0 | 1, e: KeyboardEvent) {
  if (isDisabled.value) return
  const { lo, hi } = val.value
  const cur = idx === 0 ? lo : hi
  const delta = keyDelta(e)
  let next: number | undefined
  if (delta !== undefined) next = clamp(cur + delta * props.step)
  else if (e.key === 'Home') next = idx === 0 ? props.min : lo
  else if (e.key === 'End') next = idx === 0 ? hi : props.max
  if (next === undefined) return
  e.preventDefault()
  keyboardThumb.value = idx
  emit('update:modelValue', rangeValue(idx, next))
}

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerUp)
})

const stopPositions = computed(() => {
  if (!props.stops) return []
  const positions: number[] = []
  const range = props.max - props.min
  const iconClearPct = props.icon ? (s.value.iconSize + s.value.radius) / 2 : 0
  for (let v = props.min + props.step; v < props.max; v += props.step) {
    const pct = ((v - props.min) / range) * 100
    if (props.icon && pct < iconClearPct) continue
    positions.push(pct)
  }
  return positions.length <= 28 ? positions : []
})

// Standard variant: the fill pill always keeps a gap on the side facing the
// thumb, even at 0%/100% — matches the official M3 slider, which never lets
// the track touch the handle.
// Standard variant fill edges must track the thumb's *clamped* position, not
// the raw pct — otherwise, near 0%/100% where the thumb is pinned by
// thumbInset, the pill (still sized off the raw value) creeps past the pinned
// thumb and swallows the gap that's supposed to stay visible there.
function fillActiveSize(pct: number) {
  return `calc(${clampedPos(pct)} - ${gap.value}px)`
}
function fillInactiveSize(pct: number) {
  if (endPieceHidden.value) return '0px'
  return `calc(100% - ${clampedPos(pct)} - ${gap.value}px)`
}

// Range & centered variants: same fix as above — any fill edge that sits at a
// real draggable thumb must anchor to its clamped (thumbInset-aware) position,
// not the raw pct, or the fill creeps past a thumb pinned near 0%/100% and
// swallows the gap that's supposed to stay visible there.

// Range: both pctLo and pctHi are thumbs.
function rangeInactiveBeforeSize() {
  if (startPieceHidden.value) return '0px'
  return `calc(${clampedPos(pctLo.value)} - ${gap.value}px)`
}
function rangeActiveStart() {
  return `calc(${clampedPos(pctLo.value)} + ${gap.value}px)`
}
function rangeActiveSize() {
  return `calc(${clampedPos(pctHi.value)} - ${clampedPos(pctLo.value)} - ${gap.value * 2}px)`
}
function rangeInactiveAfterSize() {
  if (endPieceHidden.value) return '0px'
  return `calc(100% - ${clampedPos(pctHi.value)} - ${gap.value}px)`
}

// Centered: only pctLo is a thumb — centerPct is a fixed anchor, never inset.
function centeredActiveStart() {
  return pctLo.value >= centerPct.value
    ? `${centerPct.value}%`
    : `calc(${clampedPos(pctLo.value)} + ${gap.value}px)`
}
function centeredActiveSize() {
  return pctLo.value >= centerPct.value
    ? `calc(${clampedPos(pctLo.value)} - ${centerPct.value}% - ${gap.value}px)`
    : `calc(${centerPct.value}% - ${clampedPos(pctLo.value)} - ${gap.value}px)`
}
function centeredFarInactiveSize() {
  if (endPieceHidden.value) return '0px'
  return pctLo.value >= centerPct.value
    ? `calc(100% - ${clampedPos(pctLo.value)} - ${gap.value}px)`
    : `calc(100% - ${centerPct.value}% - ${gap.value}px)`
}
function centeredNearInactiveSize() {
  if (startPieceHidden.value) return '0px'
  return pctLo.value <= centerPct.value
    ? `calc(${clampedPos(pctLo.value)} - ${gap.value}px)`
    : `calc(${centerPct.value}% - ${gap.value}px)`
}

const r = computed(() => s.value.radius)
const smallR = computed(() => Math.max(2, r.value / 4))
// Outer track-end corners: the original `r` shape-scale token, just a touch
// softer/rounder than the plain token value.
const fullR = computed(() => r.value * 1.3)

// A segment bounded by a gap on *both* sides — range's middle (active)
// segment between the two thumbs, and centered's active segment (its far
// side sits at the fixed center junction, its near side at the thumb gap;
// it never touches a real track end since the near/far inactive segments
// always cover those) — goes square on every corner, never a rounded cap.
function pillRadiusSquareBoth() {
  return `${smallR.value}px`
}

// The pill's outer end (away from the thumb/gap) stays a full stadium cap;
// the end facing a thumb-gap goes square, matching the official M3 slider's
// track segments.
function pillRadiusOuterStart() {
  return isVertical.value
    ? `${smallR.value}px ${smallR.value}px ${fullR.value}px ${fullR.value}px`
    : `${fullR.value}px ${smallR.value}px ${smallR.value}px ${fullR.value}px`
}
function pillRadiusOuterEnd() {
  return isVertical.value
    ? `${fullR.value}px ${fullR.value}px ${smallR.value}px ${smallR.value}px`
    : `${smallR.value}px ${fullR.value}px ${fullR.value}px ${smallR.value}px`
}
const nd = computed(() => dragging.value === false)
const tr = computed(() => nd.value ? '75ms ease' : '0s')

// Keeps the thumb from ever touching the very ends of the track. Sits closer
// to the edge than the corner dot (dot stays visible further in, toward
// center) — only bites near 0%/100%; elsewhere it's a no-op (thumb still
// tracks pct% exactly, staying flush with the fill edge as always).
function clampedPos(pct: number) {
  const inset = s.value.thumbInset
  return `clamp(${inset}px, ${pct}%, calc(100% - ${inset}px))`
}

function thumbPos(pct: number, idx: 0 | 1 = 0) {
  const tw = isVertical.value ? s.value.thumbH : s.value.thumbW
  const th = isVertical.value ? s.value.thumbW : s.value.thumbH
  const br = Math.min(tw, th) / 2
  const isDragging = dragging.value !== false
  const base: Record<string, string> = {
    position: 'absolute',
    width: `${tw}px`,
    height: `${th}px`,
    borderRadius: `${br}px`,
    backgroundColor: thumbCt.value.active,
    // The keyboard focus ring takes the thumb's color (color, thumbColor), not a fixed primary
    '--tw-ring-color': thumbCt.value.active,
    zIndex: '2',
    transition: nd.value ? 'left 75ms ease, bottom 75ms ease, transform 80ms ease' : 'transform 80ms ease',
  }
  // Pressed state pinches the thumb thinner along the travel axis (like the
  // official M3 slider handle) while slightly growing the cross axis. Exact
  // ratio matches SliderTokens.PressedHandleWidth/FocusHandleWidth = 2dp,
  // i.e. half of the base 4dp width — applies on keyboard focus too, not
  // just an active pointer drag (Compose's isFocused covers both).
  const isNarrowed = isRange.value ? dragging.value === idx || focusedThumb.value === idx : isDragging || focused.value
  const grow = (isRange.value ? dragging.value === idx : isDragging) ? 1.08 : 1
  const narrow = isNarrowed ? 0.5 : 1
  if (isVertical.value) {
    base.left = '50%'
    base.bottom = clampedPos(pct)
    base.transform = `translateX(-50%) translateY(50%) scaleX(${grow}) scaleY(${narrow})`
  } else {
    base.left = clampedPos(pct)
    base.top = '50%'
    base.transform = `translateX(-50%) translateY(-50%) scaleY(${grow}) scaleX(${narrow})`
  }
  return base
}

// Icon-thumb variant: same clamped position, but grows slightly on press
// instead of pinching thin (an icon can't sensibly narrow).
function thumbIconPos(pct: number) {
  const isDragging = dragging.value !== false
  const scale = isDragging ? 1.15 : 1
  const base: Record<string, string> = {
    position: 'absolute',
    color: thumbCt.value.active,
    '--tw-ring-color': thumbCt.value.active,
    zIndex: '2',
    transition: nd.value ? 'left 75ms ease, bottom 75ms ease, transform 80ms ease' : 'transform 80ms ease',
  }
  if (isVertical.value) {
    base.left = '50%'
    base.bottom = clampedPos(pct)
    base.transform = `translateX(-50%) translateY(50%) scale(${scale})`
  } else {
    base.left = clampedPos(pct)
    base.top = '50%'
    base.transform = `translateX(-50%) translateY(-50%) scale(${scale})`
  }
  return base
}

function tooltipPos(pct: number) {
  const offsetH = s.value.track / 2 + 36
  const offsetV = s.value.track / 2 + 40
  if (isVertical.value) {
    return { left: `calc(50% - ${offsetV}px)`, bottom: clampedPos(pct), transform: 'translateY(50%)', transition: nd.value ? 'bottom ' + tr.value : 'none' }
  }
  return { left: clampedPos(pct), top: `calc(50% - ${offsetH}px)`, transform: 'translateX(-50%)', transition: nd.value ? 'left ' + tr.value : 'none' }
}

const displayValue = computed(() => {
  if (isRange.value) return `${val.value.lo} – ${val.value.hi}`
  return String(props.modelValue)
})

const tooltipValue = computed(() => {
  if (isRange.value && typeof dragging.value === 'number')
    return dragging.value === 0 ? val.value.lo : val.value.hi
  return props.modelValue
})

const tooltipPct = computed(() => {
  if (isRange.value && typeof dragging.value === 'number')
    return dragging.value === 0 ? pctLo.value : pctHi.value
  return pctLo.value
})

defineExpose({
  /** Checks its rules and shows the result; resolves to whether they pass */
  validate: validation.validate,
  /** Hides its validation error (until the next check) */
  resetValidation: validation.resetValidation,
})
</script>

<template>
  <div ref="rootEl" class="flex select-none" :class="isVertical ? 'h-full flex-col items-center' : 'flex-col gap-1'" @focusout="onFocusOut">
    <div v-if="label || showValue" class="flex items-center justify-between">
      <span v-if="label" class="text-label-large" :class="hasError ? 'text-error' : 'text-on-surface'">{{ label }}<span v-if="required" class="text-error">&nbsp;*</span></span>
      <span v-if="showValue" class="tabular-nums text-label-large text-on-surface-variant">{{ displayValue }}</span>
    </div>

    <div class="flex items-center" :class="isVertical ? 'flex-1 flex-col' : ''">
      <!-- Track area -->
      <div
        ref="trackEl"
        :role="isRange ? 'group' : 'slider'"
        :tabindex="isRange ? undefined : 0"
        :aria-label="isRange ? label : undefined"
        :aria-valuenow="isRange ? undefined : (modelValue as number)"
        :aria-valuemin="isRange ? undefined : min"
        :aria-valuemax="isRange ? undefined : max"
        :aria-disabled="isDisabled || undefined"
        :aria-invalid="hasError || undefined"
        :aria-describedby="errorMessage ? messageId : undefined"
        :aria-orientation="isRange ? undefined : orientation"
        class="group relative touch-none cursor-pointer outline-none"
        :class="[isDisabled && 'cursor-not-allowed', !isVertical && 'm3-rtl:-scale-x-100']"
        :style="isVertical
          ? { width: `${s.hitArea}px`, minHeight: '160px', height: '100%' }
          : { height: `${s.hitArea}px`, width: '100%' }
        "
        @pointerdown="onPointerDown"
        @keydown="!isRange && onKeyDown($event)"
        @focus="focused = !isRange"
        @blur="focused = false"
      >
        <!-- Track container -->
        <div
          class="absolute"
          :style="isVertical
            ? { left: '50%', top: '0', bottom: '0', width: `${s.track}px`, transform: 'translateX(-50%)', borderRadius: `${fullR}px` }
            : { top: '50%', left: '0', right: '0', height: `${s.track}px`, transform: 'translateY(-50%)', borderRadius: `${fullR}px` }
          "
        >
          <!-- Standard: active from left/bottom -->
          <template v-if="variant === 'standard'">
            <div class="absolute" :style="{
              ...(isVertical
                ? { left: 0, right: 0, bottom: 0, height: fillActiveSize(pctLo) }
                : { top: 0, bottom: 0, left: 0, width: fillActiveSize(pctLo) }
              ),
              borderRadius: pillRadiusOuterStart(), backgroundColor: ct.active, transition: `all ${tr}`,
            }" />
            <div class="absolute" :style="{
              ...(isVertical
                ? { left: 0, right: 0, top: 0, height: fillInactiveSize(pctLo) }
                : { top: 0, bottom: 0, right: 0, width: fillInactiveSize(pctLo) }
              ),
              borderRadius: pillRadiusOuterEnd(), backgroundColor: ct.inactive, transition: `all ${tr}`,
            }" />
          </template>

          <!-- Centered: active from center -->
          <template v-else-if="variant === 'centered'">
            <!-- Active: from center to thumb (thumb edge uses its clamped position) -->
            <div class="absolute" :style="{
              ...(isVertical
                ? { left: 0, right: 0, bottom: centeredActiveStart(), height: centeredActiveSize() }
                : { top: 0, bottom: 0, left: centeredActiveStart(), width: centeredActiveSize() }
              ),
              borderRadius: pillRadiusSquareBoth(), backgroundColor: ct.active, transition: `all ${tr}`,
            }" />
            <!-- Inactive: above/right of thumb -->
            <div class="absolute" :style="{
              ...(isVertical
                ? { left: 0, right: 0, top: 0, height: centeredFarInactiveSize() }
                : { top: 0, bottom: 0, right: 0, width: centeredFarInactiveSize() }
              ),
              borderRadius: pillRadiusOuterEnd(), backgroundColor: ct.inactive, transition: `all ${tr}`,
            }" />
            <!-- Inactive: below/left of thumb -->
            <div class="absolute" :style="{
              ...(isVertical
                ? { left: 0, right: 0, bottom: 0, height: centeredNearInactiveSize() }
                : { top: 0, bottom: 0, left: 0, width: centeredNearInactiveSize() }
              ),
              borderRadius: pillRadiusOuterStart(), backgroundColor: ct.inactive, transition: `all ${tr}`,
            }" />
          </template>

          <!-- Range: active between thumbs (both edges use their clamped position) -->
          <template v-else-if="variant === 'range'">
            <div class="absolute" :style="{
              ...(isVertical
                ? { left: 0, right: 0, bottom: 0, height: rangeInactiveBeforeSize() }
                : { top: 0, bottom: 0, left: 0, width: rangeInactiveBeforeSize() }
              ),
              borderRadius: pillRadiusOuterStart(), backgroundColor: ct.inactive, transition: `all ${tr}`,
            }" />
            <div class="absolute" :style="{
              ...(isVertical
                ? { left: 0, right: 0, bottom: rangeActiveStart(), height: rangeActiveSize() }
                : { top: 0, bottom: 0, left: rangeActiveStart(), width: rangeActiveSize() }
              ),
              borderRadius: pillRadiusSquareBoth(), backgroundColor: ct.active, transition: `all ${tr}`,
            }" />
            <div class="absolute" :style="{
              ...(isVertical
                ? { left: 0, right: 0, top: 0, height: rangeInactiveAfterSize() }
                : { top: 0, bottom: 0, right: 0, width: rangeInactiveAfterSize() }
              ),
              borderRadius: pillRadiusOuterEnd(), backgroundColor: ct.inactive, transition: `all ${tr}`,
            }" />
          </template>

          <!-- Start dot / icon -->
          <MIcon
            v-if="icon"
            :name="icon"
            :size="s.iconSize"
            class="absolute z-[1]"
            :style="{
              color: (variant === 'standard' && pctLo > 0) || (variant === 'range' && pctLo > 0) ? ct.inactive : ct.active,
              ...(isVertical
                ? { left: '50%', bottom: `${iconInset}px`, transform: 'translateX(-50%)' }
                : { top: '50%', left: `${iconInset}px`, transform: 'translateY(-50%)' }
              ),
              transition: 'color 150ms ease',
            }"
          />
          <div
            v-else-if="!stops"
            class="absolute rounded-full"
            :style="{
              width: `${s.dot}px`, height: `${s.dot}px`,
              backgroundColor: ct.active,
              opacity: startDotHidden ? 0 : 1,
              ...(isVertical
                ? { left: '50%', bottom: `${s.dotInset}px`, transform: 'translateX(-50%)' }
                : { top: '50%', left: `${s.dotInset}px`, transform: 'translateY(-50%)' }
              ),
              transition: 'opacity 150ms ease',
            }"
          />
          <!-- End dot -->
          <div
            v-if="!stops"
            class="absolute rounded-full"
            :style="{
              width: `${s.dot}px`, height: `${s.dot}px`,
              backgroundColor: ct.active,
              opacity: endDotHidden ? 0 : 1,
              ...(isVertical
                ? { left: '50%', top: `${s.dotInset}px`, transform: 'translateX(-50%)' }
                : { top: '50%', right: `${s.dotInset}px`, transform: 'translateY(-50%)' }
              ),
              transition: 'opacity 150ms ease',
            }"
          />

          <!-- Stops (skip first and last to avoid duplicating end dots) -->
          <template v-if="stops">
            <div
              v-for="(pos, i) in stopPositions"
              :key="i"
              class="absolute rounded-full"
              :style="{
                width: `${s.dot}px`, height: `${s.dot}px`,
                backgroundColor: pos <= pctLo ? ct.inactive : ct.active,
                opacity: Math.abs(pos - pctLo) < 0.01 || (isRange && Math.abs(pos - pctHi) < 0.01) ? 0 : 1,
                ...(isVertical
                  ? { left: '50%', bottom: `${pos}%`, transform: 'translateX(-50%) translateY(50%)' }
                  : { top: '50%', left: `${pos}%`, transform: 'translateX(-50%) translateY(-50%)' }
                ),
              }"
            />
          </template>
        </div>

        <!-- Thumb(s). Standard/centered: the track is the slider and its focus rings the thumb. Range: each thumb
             is a slider of its own (Compose's two semantics nodes), focusable, with its own keys and ring. -->
        <template v-if="!isRange">
          <MIcon v-if="thumbIcon" :name="thumbIcon" :size="s.thumbIconSize" class="pointer-events-none rounded-full group-focus-visible:outline-3 group-focus-visible:outline-solid group-focus-visible:outline-secondary group-focus-visible:outline-offset-2" :style="thumbIconPos(pctLo)" />
          <div v-else class="pointer-events-none group-focus-visible:outline-3 group-focus-visible:outline-solid group-focus-visible:outline-secondary group-focus-visible:outline-offset-2" :style="thumbPos(pctLo)" />
        </template>
        <template v-else>
          <div
            v-for="idx in ([0, 1] as const)"
            :key="idx"
            :ref="(el) => { if (el) thumbEls[idx] = el as HTMLElement }"
            role="slider"
            :tabindex="disabled ? -1 : 0"
            :aria-label="idx === 0 ? t.sliderRangeStart : t.sliderRangeEnd"
            :aria-valuenow="idx === 0 ? val.lo : val.hi"
            :aria-valuemin="idx === 0 ? min : val.lo"
            :aria-valuemax="idx === 0 ? val.hi : max"
            :aria-disabled="disabled || undefined"
            :aria-orientation="orientation"
            class="pointer-events-none flex items-center justify-center rounded-full outline-none"
            :class="keyboardThumb === idx && 'ring-2 ring-offset-2 ring-offset-surface'"
            :style="thumbIcon ? thumbIconPos(idx === 0 ? pctLo : pctHi) : thumbPos(idx === 0 ? pctLo : pctHi, idx)"
            @keydown="onThumbKeyDown(idx, $event)"
            @focus="onThumbFocus(idx)"
            @blur="onThumbBlur"
          >
            <MIcon v-if="thumbIcon" :name="thumbIcon" :size="s.thumbIconSize" />
          </div>
        </template>

        <!-- Tooltip -->
        <Transition
          enter-active-class="transition-opacity duration-100"
          enter-from-class="opacity-0"
          leave-active-class="transition-opacity duration-75"
          leave-to-class="opacity-0"
        >
          <div
            v-if="showTooltip && dragging !== false"
            class="pointer-events-none absolute z-10 flex h-7 min-w-7 items-center justify-center rounded-full bg-inverse-surface px-2 text-label-small tabular-nums text-inverse-on-surface"
            :style="tooltipPos(tooltipPct)"
          >
            <span class="inline-block" :class="!isVertical && 'm3-rtl:-scale-x-100'">{{ tooltipValue }}</span>
          </div>
        </Transition>
      </div>
    </div>
    <!-- M3's slider has no error state: only the message says so -->
    <p v-if="errorMessage" :id="messageId" role="alert" class="text-body-small text-error">{{ errorMessage }}</p>
  </div>
</template>
