<script setup lang="ts">
/**
 * Renders a Material Symbols Outlined glyph by name. Color follows the surrounding text color (set it with a
 * Tailwind text-* class). Decorative by default: hidden from assistive technology, which would otherwise read the
 * glyph's ligature text (its name, e.g. "arrow_drop_down"). Give it a `label` when the icon says something on its own.
 *
 * In a right-to-left layout (`dir="rtl"` on the page or any ancestor), icons that point along the reading
 * direction (`arrow_back`, `chevron_right`, `send`, `undo`…, see `MIRRORED_ICONS`) are drawn mirrored, as
 * Android's auto-mirrored icons are; `mirror` forces it on or off for one icon.
 */
import { computed } from 'vue'
import { MIRRORED_ICONS } from '../composables/_rtl'

const props = withDefaults(defineProps<{
  /** Material Symbol name (e.g. "settings", "favorite") */
  name: string
  /** Icon size in px */
  size?: number
  /** Filled glyph (the Material Symbols FILL axis), as M3 draws a selected icon */
  filled?: boolean
  /** What the icon means, when nothing next to it says so: makes it an image with this name instead of decoration */
  label?: string
  /** Mirror the glyph in a right-to-left layout. By default, only the directional icons in `MIRRORED_ICONS` are */
  mirror?: boolean
}>(), { size: 24, filled: false, mirror: undefined })

const mirrored = computed(() => props.mirror ?? MIRRORED_ICONS.has(props.name))
</script>

<template>
  <span
    class="material-symbols-outlined leading-none"
    :class="mirrored && 'm3-rtl:-scale-x-100'"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
    :style="{ fontSize: `${size}px`, fontVariationSettings: filled ? `'FILL' 1` : undefined }"
  >{{ name }}</span>
</template>
