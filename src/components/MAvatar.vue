<script setup lang="ts">
/**
 * A circular avatar: a photo (`src`), an icon, or the initials of a name. A photo that fails to load falls back to
 * the icon or the initials, so a broken URL never shows a broken image.
 *
 * @slot default Replaces the content (an image of your own, an SVG, a status glyph…), clipped to the circle
 */
import { computed, ref, watch } from 'vue'
import MIcon from './MIcon.vue'

const props = withDefaults(defineProps<{
  /** Full name — initials are extracted automatically (first + last). Takes priority over fallback */
  name?: string
  /** Custom text shown when name is not provided (e.g. 'AJ'). Falls back to '?' if neither is set */
  fallback?: string
  /** Avatar size in px — also scales the font size proportionally (40%) */
  size?: number
  /** Photo URL. Shown instead of the initials; if it fails to load, the icon or initials show instead */
  src?: string
  /** Alternative text for the photo. Defaults to `name`; an avatar without either is treated as decoration */
  alt?: string
  /** Material Symbol shown instead of the initials (e.g. `person`, `group`), when there's no photo */
  icon?: string
}>(), { size: 40 })

const initials = computed(() => {
  if (props.name) {
    const parts = props.name.trim().split(/\s+/).filter(Boolean)
    const first = parts[0]?.[0] ?? ''
    const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
    return (first + last).toUpperCase() || props.fallback || '?'
  }
  return props.fallback || '?'
})

const failed = ref(false)
watch(() => props.src, () => { failed.value = false })
const showImage = computed(() => !!props.src && !failed.value)
const label = computed(() => props.alt ?? props.name)
</script>

<template>
  <div
    class="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-container font-medium text-on-primary-container"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.4)}px` }"
    :role="!showImage && label ? 'img' : undefined"
    :aria-label="!showImage && label ? label : undefined"
  >
    <slot>
      <img
        v-if="showImage"
        :src="src"
        :alt="label ?? ''"
        class="size-full object-cover"
        draggable="false"
        @error="failed = true"
      />
      <MIcon v-else-if="icon" :name="icon" :size="Math.round(size * 0.6)" aria-hidden="true" />
      <span v-else :aria-hidden="label ? 'true' : undefined">{{ initials }}</span>
    </slot>
  </div>
</template>
