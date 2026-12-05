<script lang="ts">
/** A symbol on an MSlotMachine's reels */
export interface SlotSymbol {
  /** What `spin()` takes and `end` gives back */
  id: string
  /** Accessible name (defaults to the id) */
  label?: string
  /** An emoji or short text drawn on the reel */
  text?: string
  /** A Material Symbols icon */
  icon?: string
  /** An image URL */
  image?: string
  /** Icon/text color: an M3 role or any CSS color */
  color?: string
  /** How often it shows up when the machine picks (default 1) */
  weight?: number
}
</script>

<script setup lang="ts">
/**
 * MSlotMachine — reels of symbols that spin and stop one after another, each with a small overshoot as it lands.
 * `spin(['cherry', 'cherry', 'seven'])` stops the reels on those symbols (on the middle row); without them each
 * reel picks by `weight` with `crypto.getRandomValues`. Whether that's a win is yours to decide: pass the winning
 * reels to `highlight` to light them. Symbols are emoji/text, Material Symbols icons or images, or anything
 * through `#symbol`.
 *
 * @slot symbol Draws a symbol (`{ symbol, reel, row }`)
 * @event spin-start Emitted with the ids the reels will stop on
 * @event reel-stop Emitted with the reel's index and its symbol's id as each reel lands
 * @event end Emitted with the ids on the middle row when the last reel stops
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import MIcon from './MIcon.vue'
import { formatMessage, useLocale } from '../composables/useLocale'
import { shouldReduceMotion } from '../composables/motion'
import { playSamples } from '../composables/_springAnimation'
import { animationDone, easeOutBack, easeSamples, pickWeighted, resolveColor } from '../composables/_gameMotion'

const props = withDefaults(
  defineProps<{
    /** The symbols the reels carry */
    symbols?: SlotSymbol[]
    /** How many reels */
    reels?: number
    /** Rows visible on each reel (the middle one is the payline) */
    rows?: number
    /** Height of a symbol's cell in px */
    symbolSize?: number
    /** Milliseconds until the first reel stops */
    duration?: number
    /** Milliseconds between one reel stopping and the next */
    stagger?: number
    /** Reels to light as winners (true = all); the payline cell glows */
    highlight?: boolean | number[]
    /** Draw the payline across the middle row */
    payline?: boolean
    /** Show the spin button under the reels */
    spinButton?: boolean
    disabled?: boolean
    /** Accessible name (defaults to the locale's) */
    label?: string
  }>(),
  { symbols: () => [], reels: 3, rows: 3, symbolSize: 72, duration: 1800, stagger: 450, highlight: false, payline: true, spinButton: true, disabled: false },
)

const emit = defineEmits<{
  'spin-start': [ids: string[]]
  'reel-stop': [reel: number, id: string]
  end: [ids: string[]]
}>()

const locale = useLocale()
const strips = ref<SlotSymbol[][]>([])
const reelEls = ref<HTMLElement[]>([])
const spinning = ref(false)
const stopped = ref<number[]>([])
const announcement = ref('')
const mid = computed(() => Math.floor(props.rows / 2))

const pick = () => props.symbols[pickWeighted(props.symbols.map((s) => s.weight ?? 1))]!
const byId = (id: string) => props.symbols.find((s) => s.id === id)

function fill() {
  if (!props.symbols.length) { strips.value = []; return }
  strips.value = Array.from({ length: props.reels }, (_, r) => strips.value[r]?.length === props.rows ? strips.value[r]! : Array.from({ length: props.rows }, pick))
}
watch(() => [props.reels, props.rows, props.symbols.length], fill, { immediate: true })

let anims: Animation[] = []
let current: Promise<string[]> | null = null

/** Spins every reel; they stop on `ids` (one per reel, on the middle row), or on symbols picked by weight */
function spin(ids?: string[]): Promise<string[]> {
  if (current) return current
  if (props.disabled || !props.symbols.length) return Promise.resolve([])
  const reduce = shouldReduceMotion()
  const targets = Array.from({ length: props.reels }, (_, r) => (ids?.[r] && byId(ids[r]!)) || pick())
  const h = props.symbolSize
  spinning.value = true
  stopped.value = []
  announcement.value = locale.gameSpinning
  emit('spin-start', targets.map((t) => t.id))

  // Each reel's new strip, top to bottom: the rows it stops on, fillers, then what shows now. It starts showing
  // the bottom (now) and slides down to the top (the result), so the symbols fall.
  const travel: number[] = []
  strips.value = strips.value.map((old, r) => {
    const fillers = reduce ? 0 : 14 + r * Math.round(props.stagger / 90)
    const final = Array.from({ length: props.rows }, (_, row) => (row === mid.value ? targets[r]! : pick()))
    travel[r] = (final.length + fillers) * h
    return [...final, ...Array.from({ length: fillers }, pick), ...old]
  })

  current = new Promise<string[]>((resolve) => {
    // Right after the new strips render, before a frame paints them at rest on the result
    nextTick(() => {
      anims = reelEls.value.map((el, r) => {
        const time = reduce ? 300 : props.duration + r * props.stagger
        const samples = easeSamples(-travel[r]!, 0, time, (t) => easeOutBack(t, reduce ? 0 : 0.9))
        el.style.transform = 'translateY(0px)'
        const a = playSamples(el, samples, (v) => ({ transform: `translateY(${v}px)` }))
        animationDone(a).then(() => {
          stopped.value = [...stopped.value, r]
          emit('reel-stop', r, targets[r]!.id)
        })
        return a
      }).filter((a): a is Animation => !!a)
      Promise.all(anims.map(animationDone)).then(() => {
        anims.forEach((a) => a.cancel())
        anims = []
        strips.value = strips.value.map((s) => s.slice(0, props.rows))
        spinning.value = false
        current = null
        const result = targets.map((t) => t.id)
        announcement.value = formatMessage(locale.gameResult, { result: targets.map((t) => t.label ?? t.id).join(', ') }, locale.lang)
        emit('end', result)
        resolve(result)
      })
    })
  })
  return current
}

onBeforeUnmount(() => anims.forEach((a) => a.cancel()))
defineExpose({ spin, spinning })

const lit = (r: number) => props.highlight === true || (Array.isArray(props.highlight) && props.highlight.includes(r))
</script>

<template>
  <div class="m3-slot-machine" role="group" :aria-label="label ?? locale.slotMachineLabel">
    <div class="flex gap-2 rounded-lg bg-surface-container-highest p-3 shadow-elevation-1">
      <div class="relative flex gap-1.5 overflow-hidden rounded-md">
        <div
          v-for="(strip, r) in strips"
          :key="r"
          class="relative overflow-hidden rounded-sm bg-surface-container-lowest"
          :style="{ width: `${symbolSize}px`, height: `${symbolSize * rows}px` }"
        >
          <div ref="reelEls" class="will-change-transform">
            <div
              v-for="(sym, row) in strip"
              :key="row"
              class="flex items-center justify-center"
              :style="{ height: `${symbolSize}px` }"
              :class="!spinning && row === mid && lit(r) && 'm3-slot-win'"
            >
              <slot name="symbol" :symbol="sym" :reel="r" :row="row">
                <img v-if="sym.image" :src="sym.image" :alt="''" class="max-h-[70%] max-w-[70%] object-contain" draggable="false" />
                <MIcon v-else-if="sym.icon" :name="sym.icon" :size="symbolSize * 0.55" :style="{ color: resolveColor(sym.color)?.fill }" />
                <span v-else class="leading-none" :style="{ fontSize: `${symbolSize * 0.5}px`, color: resolveColor(sym.color)?.fill }">{{ sym.text ?? sym.id }}</span>
              </slot>
            </div>
          </div>
          <!-- Curved-glass shading: the rows at the edges sink back -->
          <div class="pointer-events-none absolute inset-0 bg-linear-to-b from-black/25 via-transparent to-black/25" />
        </div>
        <div
          v-if="payline && rows > 1"
          class="pointer-events-none absolute inset-x-0 h-0.5 bg-error/70"
          :style="{ top: `${symbolSize * (mid + 0.5) - 1}px` }"
        />
      </div>
    </div>
    <button
      v-if="spinButton"
      type="button"
      class="mt-3 h-12 w-full rounded-full bg-primary px-6 text-label-large font-medium text-on-primary shadow-elevation-1 outline-offset-2 transition-[box-shadow,transform] enabled:hover:shadow-elevation-2 enabled:active:scale-[0.98] disabled:opacity-60 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary"
      :disabled="disabled || spinning"
      @click="spin()"
    >
      {{ locale.gameSpin }}
    </button>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<style>
@layer base {
  .m3-slot-machine {
    display: inline-block;
  }
}
.m3-slot-win {
  animation: m3-slot-win 900ms ease-in-out infinite alternate;
  background: color-mix(in srgb, var(--color-tertiary-container) 70%, transparent);
}
@keyframes m3-slot-win {
  to { background: color-mix(in srgb, var(--color-tertiary) 35%, transparent); }
}
@media (prefers-reduced-motion: reduce) {
  .m3-slot-win { animation: none; }
}
</style>
