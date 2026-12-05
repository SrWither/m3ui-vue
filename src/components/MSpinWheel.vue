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
    /**
     * How labels sit on the slices: `'upright'` (icon at the rim, label across the slice under it, in up to two
     * lines), `'radial'` (along the slice, hub to rim) or `'auto'` (upright where labels fit that way: all slices
     * together when they're equal, each on its own with `sizeByWeight`)
     */
    labels?: 'auto' | 'upright' | 'radial'
    /** After a spin, dim the other slices so the result stands out (until the next spin) */
    highlightResult?: boolean
  }>(),
  { segments: () => [], duration: 5000, turns: 5, pointer: 'top', sizeByWeight: false, centerButton: true, landSpread: 0.7, disabled: false, labels: 'auto', highlightResult: true },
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
/** The last result, highlighted until the next spin (-1: none) */
const winner = ref(-1)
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

// Geometry in viewBox units (the wheel is 208 across): a tonal rim, slices with rounded corners and a gap
// between them, starting clear of the hub
const R = 95, RIM = 103, PEG_R = 99, GAP = 1.6, CORNER = 4
const r0 = computed(() => (props.centerButton ? 34 : 14))
const rad = (deg: number) => (deg * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI
const fx = (n: number) => n.toFixed(3)
const point = (a: number, r: number) => `${fx(r * Math.sin(rad(a)))} ${fx(-r * Math.cos(rad(a)))}`
/** A point on the radial edge at angle `a`, shifted sideways by `off` (clockwise positive), `t` from the center */
const edge = (a: number, off: number, t: number) => {
  const A = rad(a)
  return `${fx(t * Math.sin(A) + off * Math.cos(A))} ${fx(-t * Math.cos(A) + off * Math.sin(A))}`
}
function slicePath(start: number, end: number) {
  const ri = r0.value
  if (end - start >= 359.999) return `M 0 ${-R} A ${R} ${R} 0 1 1 0 ${R} A ${R} ${R} 0 1 1 0 ${-R} Z M 0 ${-ri} A ${ri} ${ri} 0 1 0 0 ${ri} A ${ri} ${ri} 0 1 0 0 ${-ri} Z`
  const d = GAP / 2
  const outSpan = end - start - 2 * deg(Math.asin(d / R)), inSpan = end - start - 2 * deg(Math.asin(Math.min(1, d / ri)))
  // Corners shrink on thin slices so the rounding never runs past the slice's own arc or edge
  const co = Math.max(0, Math.min(CORNER, (rad(outSpan) * R) / 2.2, (R - ri) / 3))
  const ci = Math.max(0, Math.min(CORNER * 0.75, (rad(Math.max(0, inSpan)) * ri) / 2.2, (R - ri) / 3))
  const tO = Math.sqrt(R * R - d * d), tI = Math.sqrt(Math.max(0, ri * ri - d * d))
  const a1o = start + deg(Math.asin(d / R)), a2o = end - deg(Math.asin(d / R))
  const a1i = start + deg(Math.asin(Math.min(1, d / ri))), a2i = end - deg(Math.asin(Math.min(1, d / ri)))
  const large = (span: number) => (span > 180 ? 1 : 0)
  return [
    `M ${edge(start, d, tO - co)}`,
    `Q ${edge(start, d, tO)} ${point(a1o + deg(co / R), R)}`,
    `A ${R} ${R} 0 ${large(outSpan)} 1 ${point(a2o - deg(co / R), R)}`,
    `Q ${edge(end, -d, tO)} ${edge(end, -d, tO - co)}`,
    `L ${edge(end, -d, tI + ci)}`,
    inSpan > 0
      ? `Q ${edge(end, -d, tI)} ${point(a2i - deg(ci / ri), ri)} A ${ri} ${ri} 0 ${large(inSpan)} 0 ${point(a1i + deg(ci / ri), ri)} Q ${edge(start, d, tI)} ${edge(start, d, tI + ci)}`
      : `L ${edge(start, d, tI + ci)}`,
    'Z',
  ].join(' ')
}

// Labels. Upright: icon at the rim and the label under it, across the slice (one or two lines), like most prize
// wheels. Radial: along the slice, from the hub to the rim, for wheels with too many slices for that
const CHAR = 0.56, MAX_FONT = 10, MIN_UPRIGHT = 5.5
const textWidth = (t: string, fs: number) => [...t].length * CHAR * fs
interface Upright { fs: number; icon: number; iconY: number; lines: { text: string; y: number }[] }
function uprightLayout(s: { seg: SpinWheelSegment; sweep: number }): Upright {
  const half = rad(Math.min(s.sweep, 180) / 2)
  const width = (r: number) => Math.min(72, Math.max(0, 2 * (r * Math.sin(half) - GAP / 2) - 6))
  const top = R - 7
  const icon = s.seg.icon ? Math.max(7, Math.min(14, width(top - 6) * 0.55)) : 0
  const below = top - icon - (icon ? 3 : 0)
  const fit = (lines: string[]) => {
    // Tall enough to stay clear of the hub, and as wide as the slice where its lowest line sits (the narrowest)
    let fs = Math.min(MAX_FONT, (below - r0.value - 4) / (lines.length * 1.15))
    for (let k = 0; k < 3; k++) {
      const rLow = below - fs * (lines.length - 0.5) * 1.15
      fs = Math.min(fs, ...lines.map((l) => width(rLow) / Math.max(1, textWidth(l, 1))))
    }
    return Math.max(0, fs)
  }
  const words = s.seg.label.split(/\s+/).filter(Boolean)
  let lines = [s.seg.label]
  let fs = fit(lines)
  if (words.length > 1 && fs < MAX_FONT) {
    // Best two-line split: the one with the shorter longer line
    let best: string[] = []
    for (let i = 1; i < words.length; i++) {
      const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
      if (!best.length || Math.max(...pair.map((l) => l.length)) < Math.max(...best.map((l) => l.length))) best = pair
    }
    const fs2 = fit(best)
    if (fs2 > fs * 1.15) { lines = best; fs = fs2 }
  }
  return {
    fs, icon, iconY: -(top - icon / 2),
    lines: lines.map((text, i) => ({ text, y: -(below - fs * (i + 0.5) * 1.15) })),
  }
}
// Radial: shrink a label that wouldn't fit its length, or its slice's width
function radialSize(s: { seg: SpinWheelSegment; sweep: number }) {
  const chars = [...s.seg.label].length * CHAR + (s.seg.icon ? 1.6 : 0)
  const byLength = (R - 8 - r0.value - 4) / Math.max(1, chars)
  const byWidth = 2 * (R * 0.62) * Math.sin(rad(Math.min(s.sweep, 180) / 2)) * 0.75
  return Math.max(3.5, Math.min(MAX_FONT, byLength, byWidth))
}
const layout = computed(() => {
  const up = slices.value.map(uprightLayout)
  const fits = up.map((l) => l.fs >= MIN_UPRIGHT)
  // Equal slices decide together (one long label doesn't turn only its own slice); slices of different sizes
  // each decide, so a thin one goes radial without shrinking the big ones' labels
  const equal = slices.value.every((s) => Math.abs(s.sweep - slices.value[0]!.sweep) < 0.01)
  const upright = props.labels === 'auto'
    ? (equal ? fits.map(() => fits.every(Boolean)) : fits)
    : fits.map(() => props.labels === 'upright')
  return { upright, up, radial: slices.value.map(radialSize) }
})
const ICON_FONT = "'Material Symbols Outlined'"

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
    [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-16deg)', offset: 0.2 }, { transform: 'rotate(0deg)' }],
    { duration: 160, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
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
  winner.value = -1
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
    winner.value = target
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
  winner.value = -1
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
      <circle :r="RIM" class="m3-spin-wheel-rim fill-surface-container-high" />
      <g ref="disc">
        <g
          v-for="(s, k) in slices"
          :key="s.i"
          class="m3-spin-wheel-slice"
          :class="{ 'm3-spin-wheel-dim': highlightResult && winner >= 0 && winner !== s.i }"
        >
          <path :d="slicePath(s.start, s.end)" :style="{ fill: s.fill }" />
          <g v-if="layout.upright[k]" :transform="`rotate(${s.mid})`" :style="{ fill: s.text }">
            <text
              v-if="s.seg.icon"
              :y="layout.up[k]!.iconY"
              text-anchor="middle"
              dominant-baseline="central"
              class="m3-spin-wheel-icon"
              :style="{ fontFamily: ICON_FONT, fontSize: `${layout.up[k]!.icon}px` }"
            >{{ s.seg.icon }}</text>
            <text
              v-for="line in layout.up[k]!.lines"
              :key="line.y"
              :y="line.y"
              text-anchor="middle"
              dominant-baseline="central"
              class="font-medium"
              :style="{ fontSize: `${layout.up[k]!.fs}px` }"
            >{{ line.text }}</text>
          </g>
          <text
            v-else
            :transform="`rotate(${s.mid - 90}) translate(${R - 7} 0)`"
            text-anchor="end"
            dominant-baseline="central"
            class="font-medium"
            :style="{ fill: s.text, fontSize: `${layout.radial[k]}px` }"
          >
            <tspan>{{ s.seg.label }}</tspan>
            <tspan
              v-if="s.seg.icon"
              dx="2"
              class="m3-spin-wheel-icon"
              :style="{ fontFamily: ICON_FONT, fontSize: `${layout.radial[k]! * 1.25}px` }"
            >{{ s.seg.icon }}</tspan>
          </text>
        </g>
        <!-- Pegs on the rim, one per slice boundary: what the pointer flaps against -->
        <circle
          v-for="s in slices.length > 1 ? slices : []"
          :key="`peg${s.i}`"
          :cx="PEG_R * Math.sin(rad(s.start))"
          :cy="-PEG_R * Math.cos(rad(s.start))"
          r="1.6"
          class="fill-outline"
        />
      </g>
      <template v-if="!centerButton">
        <circle r="10" class="fill-surface-container-high" />
        <circle r="3.5" class="fill-outline" />
      </template>
    </svg>

    <div class="m3-spin-wheel-pointer pointer-events-none absolute inset-0" :style="{ transform: `rotate(${pointerRotation}deg)` }">
      <div ref="flapper" class="absolute start-1/2 top-0 -ms-3.5 origin-[50%_25%]" style="margin-top: -8px">
        <slot name="pointer">
          <svg width="28" height="32" viewBox="0 0 28 32" aria-hidden="true" class="m3-spin-wheel-pointer-shape block overflow-visible">
            <path
              d="M7 3 H21 Q26.5 3 24 8 L16.4 27 Q14 31 11.6 27 L4 8 Q1.5 3 7 3 Z"
              class="fill-primary stroke-surface-container-high"
              stroke-width="2.5"
              stroke-linejoin="round"
              paint-order="stroke"
            />
            <circle cx="14" cy="9.5" r="3" class="fill-on-primary" />
          </svg>
        </slot>
      </div>
    </div>

    <div v-if="centerButton" class="pointer-events-none absolute inset-0 flex items-center justify-center">
      <div class="flex aspect-square w-[31%] min-w-14 items-center justify-center rounded-full bg-surface-container-high">
        <button
          type="button"
          class="pointer-events-auto relative flex aspect-square w-[80%] min-w-12 items-center justify-center overflow-hidden rounded-full bg-primary text-label-large font-medium text-on-primary shadow-elevation-1 outline-offset-2 transition-[transform,box-shadow,opacity] duration-200 enabled:hover:shadow-elevation-2 enabled:active:scale-95 disabled:opacity-90 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary"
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
.m3-spin-wheel-rim {
  filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.3)) drop-shadow(0 1px 3px rgb(0 0 0 / 0.15));
}
.m3-spin-wheel-slice {
  transition: opacity 300ms cubic-bezier(0.2, 0, 0, 1);
}
.m3-spin-wheel-dim {
  opacity: 0.38;
}
.m3-spin-wheel-icon {
  font-weight: normal;
  font-variation-settings: 'FILL' 1, 'wght' 500;
  font-feature-settings: 'liga';
}
.m3-spin-wheel-pointer-shape {
  filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.3));
}
</style>
