<script lang="ts">
/** One slice of an MSpinWheel */
export interface SpinWheelSegment {
  /** Text on the slice */
  label: string
  /** A Material Symbols icon drawn before the label (nearer the center) */
  icon?: string
  /** Fill: an M3 role (`'primary-container'`) or any CSS color. Unset, the slices cycle through the containers */
  color?: string
  /** Text color; unset, the role's on-color (or black/white for a CSS color) */
  textColor?: string
  /** Chance of winning when `spin()` picks the result itself (default 1); never used when you pass the result */
  weight?: number
  /** Relative size of the slice when `sizeByWeight` is on (defaults to its weight) */
  size?: number
}
</script>

<script setup lang="ts">
/**
 * MSpinWheel — a prize wheel: slices with a label (and icon) that spin and stop under the pointer on a result. The
 * result comes from you (`spin(index)`, e.g. from your server, for anything that matters) or, without one, is
 * picked by slice `weight` with `crypto.getRandomValues`. The stop is a friction-like deceleration played by the
 * compositor, landing somewhere inside the slice rather than dead center; the pointer flaps at each slice it passes
 * (`tick`, for a sound). Keyboard and screen readers: the center is a button, and the result is announced.
 *
 * @slot center Replaces the center button's content (`{ spinning }`)
 * @slot pointer Replaces the pointer
 * @event spin-start Emitted with the result's index when a spin starts
 * @event tick Emitted with the index of each slice that passes under the pointer
 * @event end Emitted with the result's index (and its segment) when the wheel stops
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import MIcon from './MIcon.vue'
import { formatMessage, useLocale } from '../composables/useLocale'
import { shouldReduceMotion } from '../composables/motion'
import { playSamples } from '../composables/_springAnimation'
import { animationDone, easeSamples, followSamples, mod, pickWeighted, randomUnit, resolveColor } from '../composables/_gameMotion'

const props = withDefaults(
  defineProps<{
    /** The slices, clockwise from the top */
    segments?: SpinWheelSegment[]
    /** Diameter in px; unset, 320px (or the width a class gives it) */
    size?: number
    /** Milliseconds a spin lasts */
    duration?: number
    /** Whole turns before it stops (at least) */
    turns?: number
    /** Where the pointer sits */
    pointer?: 'top' | 'right' | 'bottom' | 'left'
    /** Slices sized by `size` (or `weight`) instead of equal */
    sizeByWeight?: boolean
    /** Show the center button, which spins the wheel */
    centerButton?: boolean
    /** How far from the slice's middle it may stop, 0 (always the middle) to 1 (up to the edge) */
    landSpread?: number
    /** No spinning (the center button is disabled; `spin()` does nothing) */
    disabled?: boolean
    /** Accessible name of the wheel (defaults to the locale's) */
    label?: string
  }>(),
  { segments: () => [], duration: 5000, turns: 5, pointer: 'top', sizeByWeight: false, centerButton: true, landSpread: 0.7, disabled: false },
)

const emit = defineEmits<{
  'spin-start': [index: number]
  tick: [index: number]
  end: [index: number, segment: SpinWheelSegment]
}>()

const locale = useLocale()
const disc = ref<SVGGElement>()
const flapper = ref<HTMLElement>()
const spinning = ref(false)
const announcement = ref('')

const DEFAULT_COLORS = ['primary-container', 'secondary-container', 'tertiary-container', 'surface-container-highest']
const POINTER_ANGLE = { top: 0, right: 90, bottom: 180, left: 270 } as const

/** Each slice's start/end angle (degrees clockwise from the top, wheel frame) */
const slices = computed(() => {
  const sizes = props.segments.map((s) => (props.sizeByWeight ? Math.max(0, s.size ?? s.weight ?? 1) : 1))
  const total = sizes.reduce((a, b) => a + b, 0) || 1
  let at = 0
  const n = props.segments.length
  return props.segments.map((seg, i) => {
    const sweep = (sizes[i]! / total) * 360
    // An odd count would put two default colors side by side at the seam: the last one takes the third color
    const fallback = DEFAULT_COLORS[(n % DEFAULT_COLORS.length === 1 && i === n - 1 ? 2 : i) % DEFAULT_COLORS.length]
    const color = resolveColor(seg.color ?? fallback, seg.textColor)!
    const s = { seg, i, start: at, end: at + sweep, mid: at + sweep / 2, sweep, ...color }
    at += sweep
    return s
  })
})

const R = 100
const point = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180
  return `${(r * Math.sin(a)).toFixed(3)} ${(-r * Math.cos(a)).toFixed(3)}`
}
const slicePath = (start: number, end: number) =>
  end - start >= 359.999
    ? `M 0 ${-R} A ${R} ${R} 0 1 1 0 ${R} A ${R} ${R} 0 1 1 0 ${-R} Z`
    : `M 0 0 L ${point(start, R)} A ${R} ${R} 0 ${end - start > 180 ? 1 : 0} 1 ${point(end, R)} Z`
const fontSize = computed(() => {
  const n = Math.max(1, props.segments.length)
  return Math.max(5, Math.min(11, 70 / n + 3))
})
// Labels run from near the center to the rim: shrink one that wouldn't fit its length, or its slice's width
const LABEL_IN = 0.36, LABEL_OUT = 0.92
function labelSize(s: { seg: SpinWheelSegment; sweep: number }) {
  const chars = [...s.seg.label].length * 0.56 + (s.seg.icon ? 1.7 : 0)
  const byLength = ((LABEL_OUT - LABEL_IN) * R) / Math.max(1, chars)
  const byWidth = 2 * R * 0.62 * Math.sin((Math.min(s.sweep, 180) * Math.PI) / 360) * 0.75
  return Math.max(3.5, Math.min(fontSize.value, byLength, byWidth))
}

// Rotation in degrees (clockwise); kept between spins so the next starts from where this one stopped
let rotation = 0
let current: Promise<number> | null = null
let stopFollow = () => {}
let anim: Animation | null = null

function write() {
  disc.value?.setAttribute('transform', `rotate(${rotation})`)
}
onMounted(write)

/** The slice under the pointer at rotation `rot` */
function sliceAt(rot: number) {
  const a = mod(POINTER_ANGLE[props.pointer] - rot, 360)
  return slices.value.findIndex((s) => a >= s.start && a < s.end)
}

function flap() {
  flapper.value?.animate?.(
    [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-18deg)', offset: 0.25 }, { transform: 'rotate(0deg)' }],
    { duration: 140, easing: 'ease-out' },
  )
}

/**
 * Spins to the slice `index` (or one picked by weight when left out) and resolves with it when the wheel stops.
 * While a spin runs, calling again returns that spin.
 */
function spin(index?: number): Promise<number> {
  if (current) return current
  const n = props.segments.length
  if (props.disabled || !n) return Promise.resolve(-1)
  const target = index != null && index >= 0 && index < n ? index : pickWeighted(props.segments.map((s) => s.weight ?? 1))
  const slice = slices.value[target]!
  const jitter = (randomUnit() * 2 - 1) * (slice.sweep / 2) * Math.min(1, Math.max(0, props.landSpread))
  const land = POINTER_ANGLE[props.pointer] - (slice.mid + jitter)
  const reduce = shouldReduceMotion()
  const from = rotation
  const to = from + (reduce ? 0 : Math.max(0, props.turns) * 360) + mod(land - from, 360)
  const samples = easeSamples(from, to === from ? from + 360 : to, reduce ? 500 : props.duration)
  rotation = samples[samples.length - 1]!
  spinning.value = true
  announcement.value = locale.gameSpinning
  emit('spin-start', target)
  write()
  anim = playSamples(disc.value, samples, (v) => ({ transform: `rotate(${v}deg)` }))
  let last = sliceAt(from)
  stopFollow = followSamples(anim, samples, (v) => {
    const now = sliceAt(v)
    if (now !== last) {
      last = now
      emit('tick', now)
      if (!reduce) flap()
    }
  })
  current = animationDone(anim).then(() => {
    stopFollow()
    rotation = mod(rotation, 360)
    write()
    anim?.cancel()
    anim = null
    spinning.value = false
    current = null
    announcement.value = formatMessage(locale.gameResult, { result: slice.seg.label }, locale.lang)
    emit('end', target, slice.seg)
    return target
  })
  return current
}

/** Puts the wheel back to its starting angle, stopping a spin */
function reset() {
  anim?.cancel()
  stopFollow()
  rotation = 0
  write()
  spinning.value = false
  current = null
}

onBeforeUnmount(() => { stopFollow(); anim?.cancel() })

defineExpose({ spin, reset, spinning })

const pointerRotation = computed(() => POINTER_ANGLE[props.pointer])
</script>

<template>
  <div
    class="m3-spin-wheel"
    role="group"
    :aria-label="label ?? locale.spinWheelLabel"
    :aria-roledescription="locale.spinWheelLabel"
    :style="size ? { width: `${size}px` } : undefined"
  >
    <svg viewBox="-104 -104 208 208" class="block size-full overflow-visible" aria-hidden="true">
      <circle r="103" class="fill-surface-container-highest" />
      <g ref="disc">
        <g v-for="s in slices" :key="s.i">
          <path :d="slicePath(s.start, s.end)" :style="{ fill: s.fill }" class="stroke-surface" stroke-width="0.8" />
          <text
            :transform="`rotate(${s.mid - 90}) translate(${R * LABEL_OUT} 0)`"
            text-anchor="end"
            dominant-baseline="central"
            :font-size="labelSize(s)"
            :style="{ fill: s.text }"
            class="font-medium"
          >
            <tspan v-if="s.seg.icon" class="material-symbols-outlined" :font-size="labelSize(s) * 1.3">{{ s.seg.icon }}</tspan>
            <tspan :dx="s.seg.icon ? 2 : 0">{{ s.seg.label }}</tspan>
          </text>
        </g>
      </g>
      <circle r="100" fill="none" class="stroke-outline-variant" stroke-width="1.5" />
    </svg>

    <div class="m3-spin-wheel-pointer pointer-events-none absolute inset-0" :style="{ transform: `rotate(${pointerRotation}deg)` }">
      <div ref="flapper" class="absolute start-1/2 top-0 -ms-3 origin-[50%_30%]" style="margin-top: -6px">
        <slot name="pointer">
          <svg width="24" height="30" viewBox="0 0 24 30" aria-hidden="true" class="drop-shadow-sm">
            <path d="M12 30 L1 6 A11 11 0 1 1 23 6 Z" class="fill-error" />
            <circle cx="12" cy="9" r="4" class="fill-on-error" />
          </svg>
        </slot>
      </div>
    </div>

    <div v-if="centerButton" class="absolute inset-0 flex items-center justify-center">
      <button
        type="button"
        class="relative flex aspect-square w-[22%] min-w-12 items-center justify-center overflow-hidden rounded-full bg-primary text-label-large font-medium text-on-primary shadow-elevation-2 outline-offset-2 transition-[transform,box-shadow] duration-200 enabled:hover:shadow-elevation-3 enabled:active:scale-95 disabled:opacity-80 focus-visible:outline-2 focus-visible:outline-secondary"
        :disabled="disabled || spinning"
        :aria-label="locale.gameSpin"
        @click="spin()"
      >
        <slot name="center" :spinning="spinning">
          <MIcon v-if="spinning" name="autorenew" :size="22" class="animate-spin" />
          <span v-else>{{ locale.gameSpin }}</span>
        </slot>
      </button>
    </div>

    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<style>
/* Root defaults in the base layer, so any class the consumer gives (w-full, absolute…) wins */
@layer base {
  .m3-spin-wheel {
    position: relative;
    display: inline-block;
    width: 20rem;
    max-width: 100%;
    aspect-ratio: 1;
  }
}
</style>
