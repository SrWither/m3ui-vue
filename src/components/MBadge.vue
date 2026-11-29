<script setup lang="ts">
/**
 * A small numeric or dot indicator overlaid on another element, such as an icon button or avatar.
 *
 * @slot default The element the badge sits on.
 */
import { computed } from 'vue'

export type BadgePosition =
  | 'top-end' | 'top-start' | 'bottom-end' | 'bottom-start'
  | 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'
export type BadgeOverlap = 'inside' | 'outside' | 'edge'

const props = withDefaults(
  defineProps<{
    /** Numeric badge value */
    count?: number
    /** Show a small dot instead of a number */
    dot?: boolean
    /** Badge color */
    color?: 'primary' | 'error' | 'secondary' | 'tertiary'
    /** Max value before showing "N+" */
    max?: number
    /** Corner where the badge is placed. `start`/`end` follow the reading direction (`top-end` is the top right, or the top left in a right-to-left page); `left`/`right` don't */
    position?: BadgePosition
    /** How much the badge overlaps the content */
    overlap?: BadgeOverlap
  }>(),
  {
    color: 'error',
    max: 99,
    position: 'top-end',
    overlap: 'edge',
  },
)

const show = computed(() => props.dot || (props.count !== undefined && props.count > 0))

const label = computed(() => {
  if (props.dot || props.count === undefined) return ''
  return props.count > props.max ? `${props.max}+` : String(props.count)
})

const colorMap: Record<string, string> = {
  primary: 'bg-primary text-on-primary',
  error: 'bg-error text-on-error',
  secondary: 'bg-secondary text-on-secondary',
  tertiary: 'bg-tertiary text-on-tertiary',
}

const positionStyle = computed(() => {
  const offsets: Record<BadgeOverlap, string> = {
    outside: '-25%',
    edge: '0%',
    inside: '25%',
  }
  const o = offsets[props.overlap]

  // The logical corners move by the reading direction's sign (--m3-dir, -1 right to left)
  const out = 'calc(50% * var(--m3-dir, 1))'
  const back = 'calc(-50% * var(--m3-dir, 1))'
  const map: Record<BadgePosition, Record<string, string>> = {
    'top-end':      { top: o, insetInlineEnd: o, translate: `${out} -50%` },
    'top-start':    { top: o, insetInlineStart: o, translate: `${back} -50%` },
    'bottom-end':   { bottom: o, insetInlineEnd: o, translate: `${out} 50%` },
    'bottom-start': { bottom: o, insetInlineStart: o, translate: `${back} 50%` },
    'top-right':    { top: o, right: o, translate: '50% -50%' },
    'top-left':     { top: o, left: o, translate: '-50% -50%' },
    'bottom-right': { bottom: o, right: o, translate: '50% 50%' },
    'bottom-left':  { bottom: o, left: o, translate: '-50% 50%' },
  }

  return map[props.position]
})
</script>

<template>
  <span class="relative inline-flex">
    <slot />
    <span
      v-if="show"
      class="absolute flex items-center justify-center rounded-full font-medium leading-none"
      :class="[
        colorMap[color],
        !label || dot ? 'h-1.5 w-1.5' : label.length > 2 ? 'h-4 min-w-4 px-1 text-label-small' : 'h-4 w-4 text-label-small',
      ]"
      :style="positionStyle"
    >
      <span v-if="!dot">{{ label }}</span>
    </span>
  </span>
</template>
