<script setup lang="ts">
/**
 * Emoji reactions under a message, a comment or a post: a chip per emoji with how many reacted, filled while
 * you're one of them, and a button that opens the quick reactions plus the full `MEmojiSelector`. Pressing a chip
 * or picking an emoji toggles your reaction. Use `v-model` and it counts for you, or listen to `react` and update
 * your own data. Not an M3 spec component: chips and a menu from M3.
 *
 * @event update:modelValue The reactions after one was toggled (v-model)
 * @event react An emoji was toggled, with whether you now react with it
 */
import { computed, ref } from 'vue'
import MMenu from './MMenu.vue'
import MIcon from './MIcon.vue'
import MEmojiSelector from './MEmojiSelector.vue'
import { useLocale, formatMessage } from '../composables/useLocale'
import { vRipple } from '../directives/vRipple'
import { vTooltip } from '../directives/vTooltip'

export interface Reaction {
  emoji: string
  count: number
  /** Whether the current user reacted with it */
  reacted?: boolean
  /** Who reacted, shown in the chip's tooltip ("Ana, Luis and 3 more" is up to you) */
  label?: string
}

const props = withDefaults(defineProps<{
  /** The reactions (v-model) */
  modelValue?: Reaction[]
  /** Offer to add a reaction: a button opening the quick reactions and the emoji picker */
  addable?: boolean
  /** One-tap reactions at the top of the picker */
  quick?: string[]
  /** Only show and toggle, no picker (a read-only list still shows the counts) */
  readonly?: boolean
  /** `small` chips (24px) for tight places like chat bubbles; `medium` is 32px */
  size?: 'small' | 'medium'
}>(), {
  modelValue: () => [],
  addable: true,
  quick: () => ['👍', '❤️', '😂', '😮', '😢', '🙏'],
  readonly: false,
  size: 'medium',
})

const emit = defineEmits<{
  'update:modelValue': [value: Reaction[]]
  react: [emoji: string, reacted: boolean]
}>()

const t = useLocale()
const menu = ref<InstanceType<typeof MMenu> | null>(null)
const list = computed(() => (Array.isArray(props.modelValue) ? props.modelValue : []))
const visible = computed(() => list.value.filter((r) => r.count > 0))

function toggle(emoji: string) {
  if (props.readonly) return
  const next = list.value.map((r) => ({ ...r }))
  const found = next.find((r) => r.emoji === emoji)
  let reacted: boolean
  if (found) {
    reacted = !found.reacted
    found.reacted = reacted
    found.count = Math.max(0, found.count + (reacted ? 1 : -1))
  } else {
    reacted = true
    next.push({ emoji, count: 1, reacted: true })
  }
  emit('react', emoji, reacted)
  emit('update:modelValue', next.filter((r) => r.count > 0))
}
function pick(emoji: string) {
  menu.value?.close()
  // Picking one you already reacted with keeps it (a picker never removes)
  if (list.value.find((r) => r.emoji === emoji)?.reacted) return
  toggle(emoji)
}
const chipLabel = (r: Reaction) => formatMessage(t.reactionCount, { emoji: r.emoji, count: String(r.count) }, t.lang)
</script>

<template>
  <div class="m3-reactions" role="group">
    <TransitionGroup name="m3-reaction">
      <button
        v-for="r in visible"
        :key="r.emoji"
        v-ripple="{ disabled: readonly }"
        v-tooltip="r.label"
        type="button"
        class="relative inline-flex shrink-0 items-center gap-1 rounded-full border text-label-large tabular-nums transition-colors outline-none focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary focus-visible:outline-offset-2"
        :class="[
          size === 'small' ? 'h-6 px-2 text-label-medium' : 'h-8 px-3',
          r.reacted
            ? 'border-transparent bg-secondary-container text-on-secondary-container'
            : 'border-outline-variant text-on-surface-variant',
          readonly ? 'cursor-default' : 'cursor-pointer hover:bg-on-surface/8 active:bg-on-surface/10',
        ]"
        :aria-pressed="readonly ? undefined : !!r.reacted"
        :aria-label="chipLabel(r)"
        :disabled="readonly"
        @click="toggle(r.emoji)"
      >
        <span aria-hidden="true" :class="size === 'small' ? 'text-sm' : 'text-base'">{{ r.emoji }}</span>
        <span aria-hidden="true">{{ r.count }}</span>
      </button>
    </TransitionGroup>

    <MMenu v-if="addable && !readonly" ref="menu" :max-height="520">
      <template #trigger>
        <button
          v-ripple
          v-tooltip="t.reactionAdd"
          type="button"
          class="relative inline-flex shrink-0 items-center justify-center rounded-full border border-outline-variant text-on-surface-variant outline-none hover:bg-on-surface/8 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary focus-visible:outline-offset-2 active:bg-on-surface/10"
          :class="size === 'small' ? 'h-6 w-8' : 'h-8 w-10'"
          :aria-label="t.reactionAdd"
        >
          <MIcon name="add_reaction" :size="size === 'small' ? 16 : 18" />
        </button>
      </template>
      <div class="w-[320px] max-w-[calc(100vw-16px)]">
        <div class="flex justify-between px-3 pt-1 pb-2">
          <button
            v-for="e in quick"
            :key="e"
            v-ripple
            type="button"
            class="relative flex h-11 w-11 items-center justify-center rounded-full text-2xl transition-transform outline-none hover:bg-on-surface/8 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary focus-visible:outline-offset-2 active:scale-90"
            :class="list.find((r) => r.emoji === e)?.reacted && 'bg-secondary-container'"
            :aria-label="e"
            @click="pick(e)"
          >{{ e }}</button>
        </div>
        <MEmojiSelector :preview="false" height="260px" @select="pick" />
      </div>
    </MMenu>
  </div>
</template>

<style>
@layer base {
  .m3-reactions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
}
.m3-reaction-enter-active {
  transition: opacity 150ms linear, transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.m3-reaction-leave-active {
  transition: opacity 100ms linear, transform 100ms ease-in;
}
.m3-reaction-enter-from,
.m3-reaction-leave-to {
  opacity: 0;
  transform: scale(0.6);
}
</style>
