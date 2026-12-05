<script setup lang="ts">
// Internal (MCommentThread): one comment and, below it, its replies (recursively).
import { computed, inject, ref } from 'vue'
import MIconButton from './MIconButton.vue'
import MMenu from './MMenu.vue'
import MMenuItem from './MMenuItem.vue'
import MReactions from './MReactions.vue'
import CommentComposer from './_MCommentComposer.vue'
import { COMMENT_THREAD_KEY, type CommentItem } from './_commentThread'
import { vRipple } from '../directives/vRipple'
import { formatMessage } from '../composables/useLocale'

defineOptions({ name: 'MComment' })

const props = defineProps<{ comment: CommentItem; depth: number }>()
const ctx = inject(COMMENT_THREAD_KEY)!
const t = ctx.locale

const replies = computed(() => props.comment.replies ?? [])
// Replies show right away up to a couple; more wait behind "View N replies" (YouTube, Google Docs)
const expanded = ref(replies.value.length <= ctx.repliesShown.value)
const replying = computed(() => ctx.replyTo.value === props.comment.id)
const editing = computed(() => ctx.editing.value === props.comment.id)
const canEdit = computed(() => ctx.canEdit(props.comment))
const size = computed(() => (props.depth === 0 ? 40 : 32))
// Past maxDepth, replies stay at the deepest indentation instead of drifting right
const nests = computed(() => props.depth + 1 < ctx.maxDepth.value)

const COLORS = ['bg-primary-container text-on-primary-container', 'bg-secondary-container text-on-secondary-container', 'bg-tertiary-container text-on-tertiary-container']
const avatarColor = computed(() => {
  let h = 0
  for (const c of props.comment.author.name) h = (h * 31 + c.charCodeAt(0)) | 0
  return COLORS[Math.abs(h) % COLORS.length]
})
const initials = computed(() => {
  const parts = props.comment.author.name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1]![0] : '')).toUpperCase()
})
// @mentions in the text stand out
const pieces = computed(() => props.comment.text.split(/(@[\p{L}\p{N}_.-]+)/u).map((text) => ({ text, mention: text.startsWith('@') })))
const showRepliesLabel = computed(() =>
  replies.value.length === 1 ? t.commentShowReply : formatMessage(t.commentShowReplies, { count: String(replies.value.length) }, t.lang),
)

function startReply() {
  ctx.editing.value = null
  ctx.replyTo.value = props.comment.id
  expanded.value = true
}
</script>

<template>
  <div class="flex gap-3" :data-comment-id="comment.id">
    <div class="flex shrink-0 flex-col items-center">
      <img v-if="comment.author.avatar" :src="comment.author.avatar" :alt="comment.author.name" class="rounded-full object-cover" :style="{ width: `${size}px`, height: `${size}px` }">
      <span
        v-else
        class="flex items-center justify-center rounded-full font-medium"
        :class="avatarColor"
        :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.4)}px` }"
        aria-hidden="true"
      >{{ initials }}</span>
      <!-- The thread line, down to the replies -->
      <span v-if="replies.length && expanded" class="mt-1 w-0.5 flex-1 rounded-full bg-outline-variant" aria-hidden="true" />
    </div>

    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <span class="truncate text-title-small text-on-surface">{{ comment.author.name }}</span>
        <time class="shrink-0 text-body-small text-on-surface-variant" :datetime="new Date(comment.createdAt).toISOString()">{{ ctx.relative(comment.createdAt) }}</time>
        <span v-if="comment.edited" class="shrink-0 text-body-small text-on-surface-variant">· {{ t.commentEdited }}</span>
        <span class="flex-1" />
        <MMenu v-if="canEdit && !editing" align="end">
          <template #trigger>
            <MIconButton icon="more_vert" :label="t.commentActions" size="xs" class="-my-2 shrink-0" />
          </template>
          <MMenuItem icon="edit" @click="ctx.replyTo.value = null; ctx.editing.value = comment.id">{{ t.commentEdit }}</MMenuItem>
          <MMenuItem icon="delete" @click="ctx.remove(comment)">{{ t.commentDelete }}</MMenuItem>
        </MMenu>
      </div>

      <CommentComposer
        v-if="editing"
        class="mt-2"
        :label="t.commentEdit"
        :initial="comment.text"
        :submit-label="t.commentSave"
        :mention-sources="ctx.mentionSources.value"
        cancelable
        autofocus
        @submit="(text) => { ctx.edit(comment, text); ctx.editing.value = null }"
        @cancel="ctx.editing.value = null"
      />
      <p v-else class="mt-0.5 text-body-medium break-words whitespace-pre-line text-on-surface">
        <template v-for="(p, i) in pieces" :key="i"><span v-if="p.mention" class="font-medium text-primary">{{ p.text }}</span><template v-else>{{ p.text }}</template></template>
      </p>

      <div v-if="!editing" class="mt-1 flex flex-wrap items-center gap-2">
        <button
          v-if="ctx.replies.value"
          v-ripple
          type="button"
          class="relative -ms-2 rounded-full px-2 py-1 text-label-large text-on-surface-variant outline-none hover:bg-on-surface/8 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary focus-visible:outline-offset-2 active:bg-on-surface/10"
          @click="startReply"
        >{{ t.commentReply }}</button>
        <MReactions
          v-if="ctx.reactions.value"
          size="small"
          :model-value="comment.reactions ?? []"
          @update:model-value="(list) => ctx.react(comment, list)"
        />
      </div>

      <CommentComposer
        v-if="replying"
        class="mt-2"
        :label="formatMessage(t.commentReplyTo, { name: comment.author.name }, t.lang)"
        :submit-label="t.commentSend"
        :mention-sources="ctx.mentionSources.value"
        cancelable
        autofocus
        @submit="(text) => { ctx.reply(comment, text); ctx.replyTo.value = null }"
        @cancel="ctx.replyTo.value = null"
      />

      <template v-if="replies.length">
        <button
          v-ripple
          type="button"
          class="relative -ms-2 mt-1 inline-flex items-center gap-1 rounded-full px-2 py-1 text-label-large text-primary outline-none hover:bg-primary/8 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary focus-visible:outline-offset-2 active:bg-primary/10"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          <span class="material-symbols-outlined text-[18px] transition-transform" :class="expanded && 'rotate-180'" aria-hidden="true">expand_more</span>
          {{ expanded ? t.commentHideReplies : showRepliesLabel }}
        </button>
        <div v-if="expanded" class="mt-3 flex flex-col gap-4" :class="!nests && '-ms-11'">
          <MComment v-for="r in replies" :key="r.id" :comment="r" :depth="nests ? depth + 1 : depth" />
        </div>
      </template>
    </div>
  </div>
</template>
