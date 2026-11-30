// Internal: what MCommentThread shares with its comments (_MComment), and the public comment types.
import type { InjectionKey, Ref } from 'vue'
import type { Reaction } from './MReactions.vue'
import type { MentionSource } from './MMentionField.vue'
import type { M3Locale } from '../composables/useLocale'

/** Who wrote a comment */
export interface CommentAuthor {
  name: string
  /** Photo URL; without it, initials */
  avatar?: string
}

/** One comment of an `MCommentThread`, with its replies */
export interface CommentItem {
  id: string | number
  author: CommentAuthor
  text: string
  /** When it was written: a Date, an ISO string or a timestamp */
  createdAt: Date | string | number
  /** Shows "edited" next to the time */
  edited?: boolean
  replies?: CommentItem[]
  reactions?: Reaction[]
  /** The current user wrote it: they can edit and delete it (see `canEdit`) */
  mine?: boolean
}

export interface CommentThreadContext {
  locale: M3Locale
  maxDepth: Ref<number>
  repliesShown: Ref<number>
  replies: Ref<boolean>
  reactions: Ref<boolean>
  mentionSources: Ref<MentionSource[] | undefined>
  replyTo: Ref<string | number | null>
  editing: Ref<string | number | null>
  canEdit: (c: CommentItem) => boolean
  relative: (date: Date | string | number) => string
  reply: (c: CommentItem, text: string) => void
  edit: (c: CommentItem, text: string) => void
  remove: (c: CommentItem) => void
  react: (c: CommentItem, reactions: Reaction[]) => void
}

export const COMMENT_THREAD_KEY: InjectionKey<CommentThreadContext> = Symbol('m-comment-thread')
