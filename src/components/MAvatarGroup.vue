<script setup lang="ts">
/**
 * A stack of overlapping avatars for the people on something (a document's editors, a chat's members, who's
 * here now), with an optional presence dot on each and a "+N" for the rest. Hovering or focusing the stack spreads
 * it out; each avatar names its person in a tooltip. Not an M3 spec component: built from M3's avatar and badge
 * pieces.
 *
 * @slot avatar Draws one avatar instead of the photo or initials: `{ item, size }`
 * @event more The "+N" was pressed, with the people it stands for
 */
import { computed } from 'vue'
import { useLocale, formatMessage } from '../composables/useLocale'
import { vTooltip } from '../directives/vTooltip'

export interface AvatarGroupItem {
  /** The person's name: the tooltip, the initials without a photo, and the alt text */
  name: string
  /** Photo URL; without it, initials */
  src?: string
  /** Presence dot: online (green), away, busy (red) or offline */
  status?: 'online' | 'away' | 'busy' | 'offline'
  /** Container color of the initials (defaults to one picked from the name) */
  color?: 'primary' | 'secondary' | 'tertiary'
}

const props = withDefaults(defineProps<{
  /** The people, front of the stack first */
  items: AvatarGroupItem[]
  /** Most avatars shown; the rest collapse into "+N" */
  max?: number
  /** Avatar diameter in px */
  size?: number
  /** Spread the stack out on hover and focus */
  spread?: boolean
  /** Color of the ring that separates overlapping avatars: the surface they sit on (defaults to surface) */
  ringColor?: string
}>(), { max: 4, size: 40, spread: true })

const emit = defineEmits<{ more: [items: AvatarGroupItem[]] }>()

const t = useLocale()
const shown = computed(() => (props.items.length > props.max ? props.items.slice(0, Math.max(1, props.max - 1)) : props.items))
const rest = computed(() => props.items.slice(shown.value.length))
const COLORS = ['primary', 'secondary', 'tertiary'] as const
const colorClass: Record<string, string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary-container text-on-secondary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
}
function colorOf(item: AvatarGroupItem) {
  if (item.color) return colorClass[item.color]
  let h = 0
  for (const c of item.name) h = (h * 31 + c.charCodeAt(0)) | 0
  return colorClass[COLORS[Math.abs(h) % COLORS.length]!]
}
function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1]![0] : '')).toUpperCase()
}
const statusClass: Record<string, string> = {
  online: 'bg-success',
  away: 'bg-tertiary',
  busy: 'bg-error',
  offline: 'bg-outline',
}
// Overlap by a quarter of the size at rest, a small gap when spread
const overlap = computed(() => Math.round(props.size * 0.25))
const dot = computed(() => Math.max(8, Math.round(props.size * 0.28)))
const moreLabel = computed(() => formatMessage(t.avatarGroupMore, { count: String(rest.value.length) }, t.lang))
</script>

<template>
  <div
    class="m3-avatar-group"
    :class="spread && 'm3-avatar-group-spread'"
    role="group"
    :style="{ '--m3-avatar-overlap': `${overlap}px`, '--m3-avatar-ring': ringColor ?? 'var(--color-surface)' }"
  >
    <span
      v-for="(item, i) in shown"
      :key="`${item.name}-${i}`"
      v-tooltip="item.name"
      class="m3-avatar-group-item relative inline-flex shrink-0 rounded-full"
      :style="{ width: `${size}px`, height: `${size}px`, zIndex: shown.length - i + 1 }"
      tabindex="0"
      :aria-label="item.name"
    >
      <slot name="avatar" :item="item" :size="size">
        <img v-if="item.src" :src="item.src" :alt="item.name" class="h-full w-full rounded-full object-cover">
        <span
          v-else
          class="flex h-full w-full items-center justify-center rounded-full font-medium"
          :class="colorOf(item)"
          :style="{ fontSize: `${Math.round(size * 0.4)}px` }"
          aria-hidden="true"
        >{{ initials(item.name) }}</span>
      </slot>
      <span
        v-if="item.status"
        class="absolute bottom-0 end-0 rounded-full"
        :class="statusClass[item.status]"
        :style="{ width: `${dot}px`, height: `${dot}px`, boxShadow: '0 0 0 2px var(--m3-avatar-ring)' }"
        aria-hidden="true"
      />
    </span>
    <button
      v-if="rest.length"
      v-tooltip="rest.map((r) => r.name).join(', ')"
      type="button"
      class="m3-avatar-group-item relative inline-flex shrink-0 items-center justify-center rounded-full bg-surface-container-highest font-medium text-on-surface-variant outline-none hover:bg-surface-container-high focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary focus-visible:outline-offset-2"
      :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.35)}px`, zIndex: 1 }"
      :aria-label="moreLabel"
      @click="emit('more', rest)"
    >+{{ rest.length }}</button>
  </div>
</template>

<style>
@layer base {
  .m3-avatar-group {
    display: inline-flex;
    align-items: center;
  }
}
/* The ring cuts each avatar out of the one behind it */
.m3-avatar-group-item {
  box-shadow: 0 0 0 2px var(--m3-avatar-ring);
  transition: margin 300ms cubic-bezier(0.34, 1.4, 0.64, 1);
}
.m3-avatar-group-item:not(:first-child) {
  margin-inline-start: calc(var(--m3-avatar-overlap) * -1);
}
.m3-avatar-group-item:focus-visible {
  outline: 3px solid var(--color-secondary);
  outline-offset: 2px;
}
@media (hover: hover) {
  .m3-avatar-group-spread:hover .m3-avatar-group-item:not(:first-child) {
    margin-inline-start: 4px;
  }
}
.m3-avatar-group-spread:focus-within .m3-avatar-group-item:not(:first-child) {
  margin-inline-start: 4px;
}
@media (prefers-reduced-motion: reduce) {
  .m3-avatar-group-item {
    transition: none;
  }
}
/* createM3UI({ reducedMotion: 'always' }) */
:root[data-m3-motion='reduce'] .m3-avatar-group-item {
  transition: none;
}

</style>
