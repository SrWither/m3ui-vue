<script setup lang="ts">
/**
 * A comment section: comments with their replies nested under a thread line, a box to write a new one, and on
 * each comment Reply, emoji reactions (`MReactions`) and, on your own (`mine`), Edit and Delete. Long reply
 * chains collapse behind "View N replies"; past `maxDepth` levels replies stop indenting. With `mention-sources`
 * the boxes take @mentions (`MMentionField`) and mentions stand out in the text. The thread doesn't change your
 * data: it emits what the user did, and you update `comments`. Not an M3 spec component.
 *
 * @event comment A new top-level comment, with its text
 * @event reply A reply, with the comment replied to and the text
 * @event edit An edit, with the comment and its new text
 * @event delete Delete was chosen on a comment
 * @event react A reaction was toggled on a comment, with the comment's new reactions to store
 */
import { computed, provide, ref, toRef } from 'vue'
import CommentItemView from './_MComment.vue'
import CommentComposer from './_MCommentComposer.vue'
import type { MentionSource } from './MMentionField.vue'
import type { Reaction } from './MReactions.vue'
import { useLocale } from '../composables/useLocale'
import { COMMENT_THREAD_KEY, type CommentItem } from './_commentThread'

const props = withDefaults(defineProps<{
  /** The comments, oldest first (each with its `replies`) */
  comments: CommentItem[]
  /** The box for a new comment: above the comments, below them, or none */
  composer?: 'top' | 'bottom' | false
  /** Levels of replies that indent; deeper ones stay at the last level */
  maxDepth?: number
  /** Replies shown without asking; more collapse behind "View N replies" */
  repliesShown?: number
  /** Offer Reply on each comment */
  replies?: boolean
  /** Emoji reactions on each comment */
  reactions?: boolean
  /** @mention sources for the boxes (see `MMentionField`) */
  mentionSources?: MentionSource[]
  /** Who may edit and delete a comment; defaults to the ones marked `mine` */
  canEdit?: (comment: CommentItem) => boolean
}>(), { composer: 'top', maxDepth: 3, repliesShown: 2, replies: true, reactions: true })

const emit = defineEmits<{
  comment: [text: string]
  reply: [comment: CommentItem, text: string]
  edit: [comment: CommentItem, text: string]
  delete: [comment: CommentItem]
  react: [comment: CommentItem, reactions: Reaction[]]
}>()

const t = useLocale()
const replyTo = ref<string | number | null>(null)
const editing = ref<string | number | null>(null)

// "3 minutes ago", "yesterday", in the app's language; a date past a week
function relative(value: Date | string | number) {
  const date = new Date(value)
  const seconds = (date.getTime() - Date.now()) / 1000
  const abs = Math.abs(seconds)
  const lang = t.lang || undefined
  if (abs >= 7 * 86400) return date.toLocaleDateString(lang, { day: 'numeric', month: 'short', year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto', style: 'short' })
  if (abs < 60) return rtf.format(0, 'second')
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), 'hour')
  return rtf.format(Math.round(seconds / 86400), 'day')
}

provide(COMMENT_THREAD_KEY, {
  locale: t,
  maxDepth: toRef(props, 'maxDepth'),
  repliesShown: toRef(props, 'repliesShown'),
  replies: toRef(props, 'replies'),
  reactions: toRef(props, 'reactions'),
  mentionSources: toRef(props, 'mentionSources'),
  replyTo,
  editing,
  canEdit: (c) => (props.canEdit ? props.canEdit(c) : !!c.mine),
  relative,
  reply: (c, text) => emit('reply', c, text),
  edit: (c, text) => emit('edit', c, text),
  remove: (c) => emit('delete', c),
  react: (c, list) => emit('react', c, list),
})

const composerBox = computed(() => props.composer)
</script>

<template>
  <section class="m3-comment-thread">
    <CommentComposer
      v-if="composerBox === 'top'"
      :label="t.commentPlaceholder"
      :submit-label="t.commentSend"
      :mention-sources="mentionSources"
      @submit="(text) => emit('comment', text)"
    />
    <TransitionGroup name="m3-comment" tag="div" class="flex flex-col gap-5">
      <CommentItemView v-for="c in comments" :key="c.id" :comment="c" :depth="0" />
    </TransitionGroup>
    <CommentComposer
      v-if="composerBox === 'bottom'"
      :label="t.commentPlaceholder"
      :submit-label="t.commentSend"
      :mention-sources="mentionSources"
      @submit="(text) => emit('comment', text)"
    />
  </section>
</template>

<style>
@layer base {
  .m3-comment-thread {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
}
.m3-comment-enter-active {
  transition: opacity 200ms linear, transform 400ms cubic-bezier(0.2, 0, 0, 1);
}
.m3-comment-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.m3-comment-leave-active {
  transition: opacity 150ms linear;
}
.m3-comment-leave-to {
  opacity: 0;
}
</style>
