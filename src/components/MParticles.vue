<script setup lang="ts">
/**
 * Particles behind or inside any content, on tsParticles (optional peer dependencies `@tsparticles/engine` and
 * `@tsparticles/slim`; import from `@m3ui-vue/m3ui-vue/particles`). Presets drawn in the theme's colors that follow
 * dark mode and palette changes; fills its own box (give it a size or put it `absolute inset-0` in a `relative`
 * parent), or the page with `fullScreen`. Reduced motion pauses it on a still frame. Content in the default slot
 * sits above the particles.
 *
 * @slot default Content shown over the particles
 */
import { ref } from 'vue'
import type { ISourceOptions } from '@tsparticles/engine'
import { useParticles, type ParticlesPreset } from '../composables/useParticles'

const props = withDefaults(
  defineProps<{
    /** Starting look: `links` (dots joined by lines), `snow`, `bubbles`, `stars`, or `none` (only `options`) */
    preset?: ParticlesPreset
    /** tsParticles options, deeply merged over the preset */
    options?: ISourceOptions
    /** Particle color: a `--color-*` token name (`primary`, `on-surface`…) or any CSS color; a list gives each particle one of them */
    color?: string | string[]
    /** Line color for the `links` preset: token name or CSS color */
    linkColor?: string
    /** React to the pointer (grab or bubble on hover, push on click). Defaults to true for `links` */
    interactive?: boolean
    /** Cover the whole page, behind everything, instead of this element */
    fullScreen?: boolean
    /** Stop the animation */
    paused?: boolean
  }>(),
  { preset: 'links', color: 'primary', linkColor: 'primary', interactive: undefined },
)

const canvasEl = ref<HTMLElement>()
const { container, refresh, pause, play } = useParticles(canvasEl, () => ({ ...props }))

defineExpose({ container, refresh, pause, play })
</script>

<template>
  <div class="m3-particles">
    <div ref="canvasEl" class="absolute inset-0" aria-hidden="true" />
    <div v-if="$slots.default" class="relative">
      <slot />
    </div>
  </div>
</template>
