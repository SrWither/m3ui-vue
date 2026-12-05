<script setup lang="ts">
/**
 * MRouletteTable — a roulette betting layout. Tapping a number, the line between two numbers (split), the corner of
 * four, the bottom edge of a column (street) or between two of them (line), or an outside box puts a chip of
 * `chipValue` there; bets live in `v-model` as `RouletteBet[]` (numbers covered and amount), which
 * `settleRoulette(bets, number)` pays out. A secondary click (right click, long press) takes a chip back. With
 * `highlight` the winning number and every bet that covers it light up. Horizontal, or vertical for phones.
 *
 * @event bet Emitted with the bet a chip was added to (or taken from, with a negative amount) and that amount
 */
import { computed, ref } from 'vue'
import MBetChip from './MBetChip.vue'
import { formatMessage, useLocale } from '../composables/useLocale'
import {
  outsideNumbers, rouletteBetKey, rouletteColor, type RouletteBet, type RouletteBetKind, type RouletteNumber, type RouletteVariant,
} from '../composables/roulette'

const props = withDefaults(
  defineProps<{
    /** The bets on the table (v-model) */
    modelValue?: RouletteBet[]
    /** Single zero or double zero (adds the 00 box and its bets) */
    variant?: RouletteVariant
    /** What one tap bets */
    chipValue?: number
    /** Most that one spot may hold */
    maxBet?: number
    /** Allow splits, corners, streets and lines (the tap zones between numbers) */
    insideBets?: boolean
    /** The winning number: lights it and every bet covering it */
    highlight?: RouletteNumber | null
    /** No betting (while the wheel spins) */
    disabled?: boolean
    /** Horizontal (12 columns across) or vertical (12 rows down, for phones) */
    orientation?: 'horizontal' | 'vertical'
    /** Pocket colors, as in MRoulette */
    colors?: Partial<Record<'red' | 'black' | 'green', string>>
  }>(),
  { modelValue: () => [], variant: 'european', chipValue: 1, insideBets: true, highlight: null, disabled: false, orientation: 'horizontal' },
)

const emit = defineEmits<{
  'update:modelValue': [bets: RouletteBet[]]
  bet: [bet: RouletteBet, amount: number]
}>()

const locale = useLocale()
const fills = computed(() => ({ red: '#c62828', black: '#212121', green: '#1b7a3d', ...props.colors }))

interface Spot { key: string; kind: RouletteBetKind; numbers: RouletteNumber[]; x: number; y: number; w: number; h: number; label?: string; fill?: string; zone?: boolean }

// Layout in horizontal units: zero column x 0–1, numbers x 1–13 (3 rows, 3s on top), "2 to 1" x 13–14;
// dozens y 3–3.6, even-money boxes y 3.6–4.2
const W = 14, H = 4.2
const rowOf = (n: number) => (n % 3 === 0 ? 0 : n % 3 === 2 ? 1 : 2)
const numAt = (c: number, r: number) => c * 3 - r // column 1–12, row 0–2

const spots = computed<Spot[]>(() => {
  const out: Spot[] = []
  const add = (kind: RouletteBetKind, numbers: RouletteNumber[], x: number, y: number, w: number, h: number, extra: Partial<Spot> = {}) =>
    out.push({ key: rouletteBetKey({ kind, numbers }), kind, numbers, x, y, w, h, ...extra })
  const american = props.variant === 'american'

  if (american) {
    add('straight', ['00'], 0, 0, 1, 1.5, { label: '00', fill: 'green' })
    add('straight', [0], 0, 1.5, 1, 1.5, { label: '0', fill: 'green' })
  } else add('straight', [0], 0, 0, 1, 3, { label: '0', fill: 'green' })

  for (let n = 1; n <= 36; n++) add('straight', [n], Math.ceil(n / 3), rowOf(n), 1, 1, { label: String(n), fill: rouletteColor(n) })
  for (let r = 0; r < 3; r++) add('column', outsideNumbers('column', 2 - r), 13, r, 1, 1, { label: locale.rouletteColumn })
  for (let d = 0; d < 3; d++) add('dozen', outsideNumbers('dozen', d), 1 + d * 4, 3, 4, 0.6, { label: [locale.rouletteDozen1, locale.rouletteDozen2, locale.rouletteDozen3][d] })
  const even: [RouletteBetKind, string, string?][] = [
    ['low', locale.rouletteLow], ['even', locale.rouletteEven], ['red', '', 'red'], ['black', '', 'black'], ['odd', locale.rouletteOdd], ['high', locale.rouletteHigh],
  ]
  even.forEach(([kind, label, fill], i) => add(kind, outsideNumbers(kind as 'low'), 1 + i * 2, 3.6, 2, 0.6, { label, fill }))

  if (props.insideBets) {
    const Z = 0.34 // tap zone size
    const zone = (kind: RouletteBetKind, numbers: RouletteNumber[], cx: number, cy: number) =>
      add(kind, numbers, cx - Z / 2, cy - Z / 2, Z, Z, { zone: true })
    for (let c = 1; c <= 12; c++) {
      for (let r = 0; r < 2; r++) zone('split', [numAt(c, r + 1), numAt(c, r)], c + 0.5, r + 1)
      zone('street', [numAt(c, 2), numAt(c, 1), numAt(c, 0)], c + 0.5, 3)
      if (c < 12) {
        for (let r = 0; r < 3; r++) zone('split', [numAt(c, r), numAt(c + 1, r)], c + 1, r + 0.5)
        for (let r = 0; r < 2; r++) zone('corner', [numAt(c, r + 1), numAt(c, r), numAt(c + 1, r + 1), numAt(c + 1, r)], c + 1, r + 1)
        zone('line', [numAt(c, 2), numAt(c, 1), numAt(c, 0), numAt(c + 1, 2), numAt(c + 1, 1), numAt(c + 1, 0)], c + 1, 3)
      }
    }
    if (american) {
      zone('split', ['00', 3], 1, 0.5)
      zone('split', ['00', 2], 1, 1.1)
      zone('trio', [0, '00', 2], 1, 1.5)
      zone('split', [0, 2], 1, 1.9)
      zone('split', [0, 1], 1, 2.5)
      zone('top-line', [0, '00', 1, 2, 3], 1, 3)
    } else {
      zone('split', [0, 3], 1, 0.5)
      zone('trio', [0, 2, 3], 1, 1)
      zone('split', [0, 2], 1, 1.5)
      zone('trio', [0, 1, 2], 1, 2)
      zone('split', [0, 1], 1, 2.5)
      zone('first-four', [0, 1, 2, 3], 1, 3)
    }
  }
  return out
})

/** A spot's box in % of the table, rotated for vertical (zero on top, 1 on the left, outside bets on the left) */
function box(s: Spot) {
  const v = props.orientation === 'vertical'
  const [x, y, w, h, tw, th] = v ? [H - (s.y + s.h), s.x, s.h, s.w, H, W] : [s.x, s.y, s.w, s.h, W, H]
  return { left: `${(x / tw) * 100}%`, top: `${(y / th) * 100}%`, width: `${(w / tw) * 100}%`, height: `${(h / th) * 100}%` }
}

const amounts = computed(() => {
  const m = new Map<string, number>()
  for (const b of props.modelValue) m.set(rouletteBetKey(b), (m.get(rouletteBetKey(b)) ?? 0) + b.amount)
  return m
})
const covers = (s: Spot) => props.highlight != null && s.numbers.some((n) => String(n) === String(props.highlight))


function place(s: Spot, sign: 1 | -1) {
  if (props.disabled) return
  const bets = props.modelValue.map((b) => ({ ...b }))
  const i = bets.findIndex((b) => rouletteBetKey(b) === s.key)
  const have = i >= 0 ? bets[i]!.amount : 0
  let next = sign > 0 ? have + props.chipValue : Math.max(0, have - props.chipValue)
  if (props.maxBet != null) next = Math.min(next, props.maxBet)
  if (next === have) return
  if (i >= 0) {
    if (next > 0) bets[i]!.amount = next
    else bets.splice(i, 1)
  } else bets.push({ kind: s.kind, numbers: [...s.numbers], amount: next })
  emit('update:modelValue', bets)
  emit('bet', { kind: s.kind, numbers: [...s.numbers], amount: next }, next - have)
}

// Long press takes a chip back on touch (contextmenu fires for it on Android but not iOS)
let pressTimer: ReturnType<typeof setTimeout> | undefined
const longPressed = ref(false)
function onPointerDown(s: Spot, e: PointerEvent) {
  longPressed.value = false
  if (e.pointerType !== 'touch') return
  clearTimeout(pressTimer)
  pressTimer = setTimeout(() => { longPressed.value = true; place(s, -1) }, 500)
}
const cancelPress = () => clearTimeout(pressTimer)
function onClick(s: Spot) {
  if (longPressed.value) { longPressed.value = false; return }
  place(s, 1)
}

function spotName(s: Spot) {
  // Ascending, with 0 and 00 first
  const nums = [...s.numbers].sort((a, b) => (a === '00' ? 0.5 : a) - (b === '00' ? 0.5 : b)).join(', ')
  if (s.kind === 'straight') return String(s.numbers[0])
  if (s.zone) return nums
  if (s.kind === 'red') return locale.rouletteRed
  if (s.kind === 'black') return locale.rouletteBlack
  return `${s.label ?? ''}`
}
function ariaFor(s: Spot) {
  const on = amounts.value.get(s.key)
  return on ? `${spotName(s)}, ${formatMessage(locale.rouletteOnSpot, { amount: new Intl.NumberFormat(locale.lang).format(on) }, locale.lang)}` : spotName(s)
}

/** Takes every chip off the table */
function clear() {
  if (props.modelValue.length) emit('update:modelValue', [])
}
defineExpose({ clear })

const chipSize = 26
</script>

<template>
  <div
    class="m3-roulette-table select-none rounded-md bg-[#0f5132] p-2 text-white"
    :class="disabled && 'opacity-90'"
    role="group"
    :aria-label="locale.rouletteTableLabel"
    :aria-disabled="disabled || undefined"
  >
    <div class="relative" :style="{ aspectRatio: orientation === 'vertical' ? `${H} / ${W}` : `${W} / ${H}` }">
      <button
        v-for="s in spots"
        :key="s.key"
        type="button"
        class="absolute flex items-center justify-center outline-offset-[-2px] focus-visible:z-20 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-white"
        :class="[
          s.zone
            ? 'z-10 rounded-full hover:bg-white/30'
            : 'border border-white/60 text-[clamp(9px,2.2cqw,15px)] font-medium hover:brightness-125',
          !s.zone && covers(s) && highlight != null && 'm3-roulette-win',
          disabled ? 'cursor-default' : 'cursor-pointer',
        ]"
        :style="{ ...box(s), background: s.zone ? undefined : s.fill && s.kind === 'straight' ? fills[s.fill as 'red'] : undefined }"
        :aria-label="ariaFor(s)"
        :aria-disabled="disabled || undefined"
        @click="onClick(s)"
        @contextmenu.prevent="place(s, -1)"
        @pointerdown="onPointerDown(s, $event)"
        @pointerup="cancelPress"
        @pointerleave="cancelPress"
        @pointercancel="cancelPress"
      >
        <template v-if="!s.zone">
          <span
            v-if="s.kind === 'red' || s.kind === 'black'"
            class="block h-[55%] w-[34%] rotate-45 rounded-[2px] border border-white/60"
            :style="{ background: fills[s.kind] }"
          />
          <span v-else>{{ s.label }}</span>
        </template>
        <MBetChip
          v-if="amounts.get(s.key)"
          :value="amounts.get(s.key)!"
          :size="chipSize"
          class="pointer-events-none absolute start-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 drop-shadow-md m3-rtl:translate-x-1/2"
          :class="covers(s) && 'm3-roulette-chip-win'"
        />
      </button>
    </div>
  </div>
</template>

<style>
@layer base {
  .m3-roulette-table {
    display: block;
    container-type: inline-size;
  }
}
.m3-roulette-win {
  box-shadow: inset 0 0 0 3px #ffd54f, 0 0 12px 2px rgb(255 213 79 / 0.7);
  z-index: 5;
}
.m3-roulette-chip-win {
  filter: drop-shadow(0 0 6px #ffd54f);
}
</style>
