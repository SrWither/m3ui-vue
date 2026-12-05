<script setup lang="ts">
/**
 * MBetChip — a casino chip with its value, colored by denomination (1 white, 5 red, 25 green, 100 black, 500
 * purple, 1000 orange, 5000 gray-blue, like most casinos) or by `color`. `stack` draws a pile; `selected` lifts it
 * with a primary ring, for a chip rack where the player picks the value to bet. Clickable chips are buttons.
 *
 * @event click Emitted when a clickable chip is pressed
 */
import { computed, useAttrs } from 'vue'
import { useLocale } from '../composables/useLocale'
import { resolveColor } from '../composables/_gameMotion'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** The chip's value */
    value: number
    /** Fill: an M3 role or any CSS color; unset, the denomination's color */
    color?: string
    /** Diameter in px */
    size?: number
    /** Chips piled under it (1 = a single chip) */
    stack?: number
    /** Lifted, with a primary ring */
    selected?: boolean
    /** A button (also when it has a click listener) */
    clickable?: boolean
    disabled?: boolean
    /** Text on the chip; unset, the value in compact form (1K, 2.5K) */
    text?: string
  }>(),
  { size: 48, stack: 1, selected: false, clickable: false, disabled: false },
)

const attrs = useAttrs()
const locale = useLocale()

const DENOMINATIONS: [number, string, string][] = [
  [5000, '#5c6b8a', '#ffffff'],
  [1000, '#ef6c00', '#ffffff'],
  [500, '#6a1b9a', '#ffffff'],
  [100, '#212121', '#ffffff'],
  [25, '#2e7d32', '#ffffff'],
  [5, '#c62828', '#ffffff'],
  [0, '#f5f5f5', '#212121'],
]

const colors = computed(() => {
  const own = resolveColor(props.color)
  if (own) return own
  const d = DENOMINATIONS.find(([min]) => props.value >= min) ?? DENOMINATIONS[DENOMINATIONS.length - 1]!
  return { fill: d[1], text: d[2] }
})
const shown = computed(() => props.text ?? new Intl.NumberFormat(locale.lang, { notation: 'compact', maximumFractionDigits: 1 }).format(props.value))
const asButton = computed(() => props.clickable || 'onClick' in attrs)
const layers = computed(() => Math.max(1, Math.min(12, Math.round(props.stack))))
const ariaLabel = computed(() => new Intl.NumberFormat(locale.lang).format(props.value))
</script>

<template>
  <component
    :is="asButton ? 'button' : 'span'"
    v-bind="$attrs"
    :type="asButton ? 'button' : undefined"
    :disabled="asButton && disabled ? true : undefined"
    :aria-pressed="asButton && selected ? 'true' : asButton ? 'false' : undefined"
    :aria-label="ariaLabel"
    :role="asButton ? undefined : 'img'"
    class="m3-bet-chip rounded-full outline-offset-2 transition-transform duration-200 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary"
    :class="[
      selected && '-translate-y-1',
      asButton && !disabled && 'cursor-pointer hover:-translate-y-0.5 active:translate-y-0',
      disabled && 'opacity-38',
    ]"
    :style="{ width: `${size}px`, height: `${size + (layers - 1) * size * 0.08}px` }"
  >
    <svg
      v-for="k in layers"
      :key="k"
      viewBox="-50 -50 100 100"
      class="absolute start-0 block overflow-visible"
      :style="{ width: `${size}px`, height: `${size}px`, bottom: `${(k - 1) * size * 0.08}px` }"
      aria-hidden="true"
    >
      <circle r="49" :fill="colors.fill" stroke="rgb(0 0 0 / 0.35)" stroke-width="1.5" />
      <g v-for="i in 6" :key="i" :transform="`rotate(${i * 60})`">
        <rect x="-7" y="-49" width="14" height="13" rx="2" :fill="colors.text" fill-opacity="0.9" />
      </g>
      <template v-if="k === layers">
        <circle r="33" fill="none" :stroke="colors.text" stroke-width="2" stroke-dasharray="4 4" stroke-opacity="0.7" />
        <circle r="29" :fill="colors.fill" />
        <text
          text-anchor="middle"
          dominant-baseline="central"
          :fill="colors.text"
          :font-size="shown.length > 3 ? 20 : 26"
          font-weight="700"
        >{{ shown }}</text>
      </template>
    </svg>
    <span
      v-if="selected"
      class="pointer-events-none absolute start-0 top-0 rounded-full ring-3 ring-primary"
      :style="{ width: `${size}px`, height: `${size}px` }"
    />
  </component>
</template>

<style>
@layer base {
  .m3-bet-chip {
    position: relative;
    display: inline-block;
    flex-shrink: 0;
    padding: 0;
    border: 0;
    background: none;
  }
}
</style>
