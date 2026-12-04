<script setup lang="ts">
/**
 * Renders any of the 15 Material 3 typography variants (or their 15 M3 Expressive `-emphasized` twins), with an
 * auto-selected semantic HTML tag.
 *
 * @slot default The text.
 */
import { computed } from 'vue'

type BaseTextVariant =
  | 'display-large' | 'display-medium' | 'display-small'
  | 'headline-large' | 'headline-medium' | 'headline-small'
  | 'title-large' | 'title-medium' | 'title-small'
  | 'body-large' | 'body-medium' | 'body-small'
  | 'label-large' | 'label-medium' | 'label-small'
/** A type-scale style, or its M3 Expressive emphasized twin (same size and tracking, heavier) */
export type TextVariant = BaseTextVariant | `${BaseTextVariant}-emphasized`

const props = withDefaults(
  defineProps<{
    /** Typography variant from the Material 3 type scale; add `-emphasized` for the M3 Expressive heavier twin */
    variant?: TextVariant
    /**
     * HTML tag to render (auto-selected based on variant — h1/h2/h3 for display/headline, p for title/body,
     * span for label)
     */
    tag?: string
    /** Text color */
    color?: 'on-surface' | 'on-surface-variant' | 'primary' | 'secondary' | 'tertiary' | 'error' | 'inherit'
    /** Text alignment */
    align?: 'left' | 'center' | 'right'
    /** Truncate text with ellipsis on overflow */
    truncate?: boolean
    /** Clamp text to a specific number of lines */
    lines?: 1 | 2 | 3 | 4 | 5 | 6
    /** Font weight override */
    weight?: 'regular' | 'medium' | 'bold'
  }>(),
  { variant: 'body-medium', color: 'inherit', align: 'left' },
)

const defaultTags: Record<string, string> = {
  'display-large': 'h1',
  'display-medium': 'h2',
  'display-small': 'h3',
  'headline-large': 'h1',
  'headline-medium': 'h2',
  'headline-small': 'h3',
  'title-large': 'p',
  'title-medium': 'p',
  'title-small': 'p',
  'body-large': 'p',
  'body-medium': 'p',
  'body-small': 'p',
  'label-large': 'span',
  'label-medium': 'span',
  'label-small': 'span',
}

const variantClasses: Record<string, string> = {
  'display-large': 'text-display-large',
  'display-medium': 'text-display-medium',
  'display-small': 'text-display-small',
  'headline-large': 'text-headline-large',
  'headline-medium': 'text-headline-medium',
  'headline-small': 'text-headline-small',
  'title-large': 'text-title-large',
  'title-medium': 'text-title-medium',
  'title-small': 'text-title-small',
  'body-large': 'text-body-large',
  'body-medium': 'text-body-medium',
  'body-small': 'text-body-small',
  'label-large': 'text-label-large',
  'label-medium': 'text-label-medium',
  'label-small': 'text-label-small',
  // Written out (not built from the name) so Tailwind finds every class when it scans the library
  'display-large-emphasized': 'text-display-large-emphasized',
  'display-medium-emphasized': 'text-display-medium-emphasized',
  'display-small-emphasized': 'text-display-small-emphasized',
  'headline-large-emphasized': 'text-headline-large-emphasized',
  'headline-medium-emphasized': 'text-headline-medium-emphasized',
  'headline-small-emphasized': 'text-headline-small-emphasized',
  'title-large-emphasized': 'text-title-large-emphasized',
  'title-medium-emphasized': 'text-title-medium-emphasized',
  'title-small-emphasized': 'text-title-small-emphasized',
  'body-large-emphasized': 'text-body-large-emphasized',
  'body-medium-emphasized': 'text-body-medium-emphasized',
  'body-small-emphasized': 'text-body-small-emphasized',
  'label-large-emphasized': 'text-label-large-emphasized',
  'label-medium-emphasized': 'text-label-medium-emphasized',
  'label-small-emphasized': 'text-label-small-emphasized',
}

const colorClasses: Record<string, string> = {
  'on-surface': 'text-on-surface',
  'on-surface-variant': 'text-on-surface-variant',
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
  error: 'text-error',
  inherit: '',
}

const weightClasses: Record<string, string> = {
  regular: 'font-normal',
  medium: 'font-medium',
  bold: 'font-bold',
}

const alignClasses: Record<string, string> = {
  left: '',
  center: 'text-center',
  right: 'text-end',
}

const lineClasses: Record<number, string> = {
  1: 'line-clamp-1',
  2: 'line-clamp-2',
  3: 'line-clamp-3',
  4: 'line-clamp-4',
  5: 'line-clamp-5',
  6: 'line-clamp-6',
}

const resolvedTag = computed(() => props.tag || defaultTags[props.variant.replace(/-emphasized$/, '')])

const classes = computed(() => [
  variantClasses[props.variant],
  colorClasses[props.color],
  alignClasses[props.align],
  props.weight && weightClasses[props.weight],
  props.truncate && 'truncate',
  props.lines && lineClasses[props.lines],
])
</script>

<template>
  <component :is="resolvedTag" :class="classes">
    <slot />
  </component>
</template>
