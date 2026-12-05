<script setup lang="ts">
/**
 * A WYSIWYG editor built on tiptap, with a formatting toolbar covering text styles, lists, alignment, links,
 * and images.
 *
 * @event update:modelValue Emitted with the editor HTML on every content change — powers v-model
 * @event blur Emitted when focus leaves the editor (toolbar and dialogs included)
 */
import { ref, watch, onMounted, onBeforeUnmount, shallowRef, computed } from 'vue'
import { useFieldValidation, useFocusLeave } from '../composables/_useFieldValidation'
import type { ValidateOn, ValidationRule } from '../composables/validation'
import MIcon from './MIcon.vue'
import { vTooltip } from '../directives/vTooltip'
import MMenu from './MMenu.vue'
import MMenuItem from './MMenuItem.vue'
import MDialog from './MDialog.vue'
import MTextField from './MTextField.vue'
import MButton from './MButton.vue'
import { useLocale } from '../composables/useLocale'

export interface RichTextEditorLabels {
  bold?: string
  italic?: string
  underline?: string
  strikethrough?: string
  highlight?: string
  bulletList?: string
  orderedList?: string
  blockquote?: string
  code?: string
  alignLeft?: string
  alignCenter?: string
  alignRight?: string
  undo?: string
  redo?: string
  link?: string
  image?: string
  paragraph?: string
  heading1?: string
  heading2?: string
  heading3?: string
  insertLink?: string
  insertImage?: string
  imageUrlLabel?: string
  cancel?: string
  insert?: string
}

const locale = useLocale()

const props = withDefaults(
  defineProps<{
    /** HTML content (v-model) */
    modelValue: string
    /** Placeholder text shown on an empty document */
    placeholder?: string
    /** Disables editing */
    disabled?: boolean
    /** Error state. A string is also the message */
    error?: boolean | string
    /** Error message shown when `error` is true */
    errorLabel?: string
    /** Inside an `MForm` or with `rules`, the document must have some text (or an image) */
    required?: boolean
    /** Validation rules (functions or a Standard Schema); see `MForm` */
    rules?: ValidationRule | ValidationRule[]
    /** When the rules are checked and shown: on leaving it (default), on change, or only on submit */
    validateOn?: ValidateOn
    /** Wait this long (ms) after the value stops changing before re-checking (one request for an async rule, not one per key). Defaults to its `MForm`'s */
    validateDebounce?: number
    /** The key of this field in its `MForm` */
    name?: string
    /** Minimum height of the text area (not used with `fill`) */
    minHeight?: string
    /**
     * Fills the height you give the editor (`class="h-full"`, `flex-1`…): the toolbar stays put and the text
     * scrolls inside, instead of the editor growing with its content
     */
    fill?: boolean
    /**
     * Object with all toolbar/dialog label overrides for i18n (see `RichTextEditorLabels`) — defaults come from
     * useLocale()
     */
    labels?: RichTextEditorLabels
  }>(),
  { disabled: false, minHeight: '200px', fill: false },
)

const l = computed<Required<RichTextEditorLabels>>(() => ({
  bold: locale.bold,
  italic: locale.italic,
  underline: locale.underline,
  strikethrough: locale.strikethrough,
  highlight: locale.highlight,
  bulletList: locale.bulletList,
  orderedList: locale.orderedList,
  blockquote: locale.blockquote,
  code: locale.code,
  alignLeft: locale.alignLeft,
  alignCenter: locale.alignCenter,
  alignRight: locale.alignRight,
  undo: locale.undo,
  redo: locale.redo,
  link: locale.link,
  image: locale.image,
  paragraph: locale.paragraph,
  heading1: locale.heading1,
  heading2: locale.heading2,
  heading3: locale.heading3,
  insertLink: locale.insertLink,
  insertImage: locale.insertImage,
  imageUrlLabel: locale.imageUrlLabel,
  cancel: locale.cancel,
  insert: locale.insert,
  ...props.labels,
}))

// Editor + its message: attributes go on the editor
defineOptions({ inheritAttrs: false })

const emit = defineEmits<{ 'update:modelValue': [string]; blur: [] }>()

/** An empty document is still HTML (`<p></p>`): empty means no text and no image */
const isBlankHtml = (v: unknown) => !/<(img|hr|iframe|video)\b/i.test(String(v ?? '')) && !String(v ?? '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim()
const rootEl = ref<HTMLElement | null>(null)

const ready = ref(false)
const editorRef = shallowRef<any>(null)
const editorContainer = ref<HTMLElement | null>(null)

const validation = useFieldValidation({
  value: () => props.modelValue,
  rules: () => props.rules,
  required: () => props.required,
  error: () => props.error,
  errorLabel: () => props.errorLabel,
  name: () => props.name,
  validateOn: () => props.validateOn,
  validateDebounce: () => props.validateDebounce,
  disabled: () => props.disabled,
  focus: () => { editorRef.value?.commands.focus() },
  el: () => rootEl.value,
  setValue: (v) => emit('update:modelValue', v as string),
  isEmpty: isBlankHtml
})
/** Its own `disabled` or its MForm's */
const isDisabled = validation.disabled
const { hasError, message: errorMessage, messageId } = validation
const onFocusOut = useFocusLeave(() => rootEl.value, () => {
  validation.onBlur()
  emit('blur')
})

interface ToolBtn {
  icon: string
  label: string
  action: () => void
  active?: () => boolean
}

const toolGroups = ref<ToolBtn[][]>([])

onMounted(async () => {
  const [
    { Editor },
    { default: StarterKit },
    { default: Underline },
    { default: TextAlign },
    { default: Link },
    { default: Image },
    { default: Highlight },
    { default: Placeholder },
    { TextStyle },
    { default: Color },
  ] = await Promise.all([
    import('@tiptap/vue-3'),
    import('@tiptap/starter-kit'),
    import('@tiptap/extension-underline'),
    import('@tiptap/extension-text-align'),
    import('@tiptap/extension-link'),
    import('@tiptap/extension-image'),
    import('@tiptap/extension-highlight'),
    import('@tiptap/extension-placeholder'),
    import('@tiptap/extension-text-style'),
    import('@tiptap/extension-color'),
  ])

  const editor = new Editor({
    element: editorContainer.value!,
    content: props.modelValue,
    editable: !isDisabled.value,
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Link.configure({ openOnClick: false }),
      Image,
      Highlight.configure({ multicolor: true }),
      Placeholder.configure({ placeholder: () => props.placeholder ?? locale.editorPlaceholder }),
      TextStyle,
      Color,
    ],
    onUpdate: ({ editor: e }) => emit('update:modelValue', e.getHTML()),
  })

  editorRef.value = editor

  toolGroups.value = [
    [
      { icon: 'format_bold', label: l.value.bold, action: () => editor.chain().focus().toggleBold().run(), active: () => !!editor.isActive('bold') },
      { icon: 'format_italic', label: l.value.italic, action: () => editor.chain().focus().toggleItalic().run(), active: () => !!editor.isActive('italic') },
      { icon: 'format_underlined', label: l.value.underline, action: () => editor.chain().focus().toggleUnderline().run(), active: () => !!editor.isActive('underline') },
      { icon: 'format_strikethrough', label: l.value.strikethrough, action: () => editor.chain().focus().toggleStrike().run(), active: () => !!editor.isActive('strike') },
      { icon: 'ink_highlighter', label: l.value.highlight, action: () => editor.chain().focus().toggleHighlight().run(), active: () => !!editor.isActive('highlight') },
    ],
    [
      { icon: 'format_list_bulleted', label: l.value.bulletList, action: () => editor.chain().focus().toggleBulletList().run(), active: () => !!editor.isActive('bulletList') },
      { icon: 'format_list_numbered', label: l.value.orderedList, action: () => editor.chain().focus().toggleOrderedList().run(), active: () => !!editor.isActive('orderedList') },
      { icon: 'format_quote', label: l.value.blockquote, action: () => editor.chain().focus().toggleBlockquote().run(), active: () => !!editor.isActive('blockquote') },
      { icon: 'code', label: l.value.code, action: () => editor.chain().focus().toggleCode().run(), active: () => !!editor.isActive('code') },
    ],
    [
      { icon: 'format_align_left', label: l.value.alignLeft, action: () => editor.chain().focus().setTextAlign('left').run(), active: () => !!editor.isActive({ textAlign: 'left' }) },
      { icon: 'format_align_center', label: l.value.alignCenter, action: () => editor.chain().focus().setTextAlign('center').run(), active: () => !!editor.isActive({ textAlign: 'center' }) },
      { icon: 'format_align_right', label: l.value.alignRight, action: () => editor.chain().focus().setTextAlign('right').run(), active: () => !!editor.isActive({ textAlign: 'right' }) },
    ],
    [
      { icon: 'undo', label: l.value.undo, action: () => editor.chain().focus().undo().run() },
      { icon: 'redo', label: l.value.redo, action: () => editor.chain().focus().redo().run() },
    ],
  ]

  onBeforeUnmount(() => editor.destroy())

  watch(() => props.modelValue, (val) => {
    if (editor.getHTML() !== val) editor.commands.setContent(val)
  })

  watch(() => isDisabled.value, (v) => editor.setEditable(!v))

  ready.value = true
})

const linkDialogOpen = ref(false)
const linkUrl = ref('')
const imageDialogOpen = ref(false)
const imageUrl = ref('')

const headingLabel = computed(() => {
  const e = editorRef.value
  if (!e) return l.value.paragraph
  if (e.isActive('heading', { level: 1 })) return l.value.heading1
  if (e.isActive('heading', { level: 2 })) return l.value.heading2
  if (e.isActive('heading', { level: 3 })) return l.value.heading3
  return l.value.paragraph
})

function setHeading(level: 0 | 1 | 2 | 3) {
  if (level === 0) editorRef.value?.chain().focus().setParagraph().run()
  else editorRef.value?.chain().focus().toggleHeading({ level }).run()
}

function openLinkDialog() {
  linkUrl.value = ''
  linkDialogOpen.value = true
}

function confirmLink() {
  if (linkUrl.value) editorRef.value?.chain().focus().setLink({ href: linkUrl.value }).run()
  linkDialogOpen.value = false
}

function openImageDialog() {
  imageUrl.value = ''
  imageDialogOpen.value = true
}

function confirmImage() {
  if (imageUrl.value) editorRef.value?.chain().focus().setImage({ src: imageUrl.value }).run()
  imageDialogOpen.value = false
}

defineExpose({
  /** Checks its rules and shows the result; resolves to whether they pass */
  validate: validation.validate,
  /** Hides its validation error (until the next check) */
  resetValidation: validation.resetValidation,
})
</script>

<template>
  <div
    ref="rootEl"
    v-bind="$attrs"
    class="overflow-hidden rounded-lg border transition-colors duration-150"
    :aria-invalid="hasError || undefined"
    :aria-describedby="errorMessage ? messageId : undefined"
    @focusout="onFocusOut"
    :class="[
      isDisabled ? 'border-outline-variant/50 opacity-60' : hasError ? 'border-error' : 'border-outline-variant focus-within:border-primary',
      { 'flex flex-col': fill },
    ]"
  >
    <!-- Toolbar -->
    <div v-if="ready" class="flex shrink-0 flex-wrap items-center gap-0.5 border-b border-outline-variant bg-surface-container px-2 py-1.5">
      <!-- Heading menu -->
      <MMenu align="start">
        <template #trigger>
          <button
            type="button"
            class="flex h-8 cursor-pointer items-center gap-1 rounded px-2 text-label-large text-on-surface-variant hover:bg-on-surface/8"
          >
            {{ headingLabel }}
            <MIcon name="arrow_drop_down" :size="20" />
          </button>
        </template>
        <MMenuItem @click="setHeading(0)">{{ l.paragraph }}</MMenuItem>
        <MMenuItem @click="setHeading(1)">{{ l.heading1 }}</MMenuItem>
        <MMenuItem @click="setHeading(2)">{{ l.heading2 }}</MMenuItem>
        <MMenuItem @click="setHeading(3)">{{ l.heading3 }}</MMenuItem>
      </MMenu>

      <div class="mx-1 h-6 w-px bg-outline-variant" />

      <template v-for="(group, gi) in toolGroups" :key="gi">
        <button
          v-for="btn in group"
          :key="btn.icon"
          type="button"
          v-tooltip="btn.label"
          :aria-label="btn.label"
          class="flex h-8 w-8 cursor-pointer items-center justify-center rounded transition-colors duration-100"
          :class="btn.active?.() ? 'bg-secondary-container text-on-secondary-container' : 'text-on-surface-variant hover:bg-on-surface/8'"
          @click="btn.action"
        >
          <MIcon :name="btn.icon" :size="20" />
        </button>
        <div v-if="gi < toolGroups.length - 1" class="mx-1 h-6 w-px bg-outline-variant" />
      </template>

      <div class="mx-1 h-6 w-px bg-outline-variant" />

      <button
        type="button"
        v-tooltip="l.link"
        :aria-label="l.link"
        class="flex h-8 w-8 cursor-pointer items-center justify-center rounded text-on-surface-variant transition-colors hover:bg-on-surface/8"
        @click="openLinkDialog"
      >
        <MIcon name="link" :size="20" />
      </button>
      <button
        type="button"
        v-tooltip="l.image"
        :aria-label="l.image"
        class="flex h-8 w-8 cursor-pointer items-center justify-center rounded text-on-surface-variant transition-colors hover:bg-on-surface/8"
        @click="openImageDialog"
      >
        <MIcon name="image" :size="20" />
      </button>
    </div>

    <!-- Editor content -->
    <div
      ref="editorContainer"
      class="rte-content bg-surface px-4 py-3 text-body-large text-on-surface"
      :class="{ 'rte-fill flex min-h-0 flex-1 flex-col overflow-y-auto': fill }"
      :style="fill ? undefined : { minHeight }"
    />

    <!-- Link dialog -->
    <MDialog v-model="linkDialogOpen" :title="l.insertLink">
      <MTextField v-model="linkUrl" label="URL" placeholder=" " @keydown.enter="confirmLink" />
      <template #actions>
        <MButton variant="text" @click="linkDialogOpen = false">{{ l.cancel }}</MButton>
        <MButton @click="confirmLink">{{ l.insert }}</MButton>
      </template>
    </MDialog>

    <!-- Image dialog -->
    <MDialog v-model="imageDialogOpen" :title="l.insertImage">
      <MTextField v-model="imageUrl" :label="l.imageUrlLabel" placeholder=" " @keydown.enter="confirmImage" />
      <template #actions>
        <MButton variant="text" @click="imageDialogOpen = false">{{ l.cancel }}</MButton>
        <MButton @click="confirmImage">{{ l.insert }}</MButton>
      </template>
    </MDialog>
  </div>
  <p v-if="errorMessage" :id="messageId" role="alert" class="mt-1 px-4 text-body-small text-error">{{ errorMessage }}</p>
</template>

<style scoped>
.rte-content :deep(.tiptap) {
  outline: none;
  min-height: inherit;
}

/* Filling: the document takes the whole area, so a click anywhere below the text lands in it. */
.rte-fill :deep(.tiptap) {
  flex: 1;
}

.rte-content :deep(.tiptap p.is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  float: left;
  color: var(--color-on-surface-variant);
  opacity: 0.5;
  pointer-events: none;
  height: 0;
}

.rte-content :deep(h1) { font-size: var(--text-headline-large); line-height: var(--text-headline-large--line-height); font-weight: 600; margin: 0.75em 0 0.25em; }
.rte-content :deep(h2) { font-size: var(--text-headline-medium); line-height: var(--text-headline-medium--line-height); font-weight: 600; margin: 0.75em 0 0.25em; }
.rte-content :deep(h3) { font-size: var(--text-headline-small); line-height: var(--text-headline-small--line-height); font-weight: 600; margin: 0.75em 0 0.25em; }
.rte-content :deep(p) { margin: 0.5em 0; }
.rte-content :deep(ul) { list-style-type: disc; padding-left: 1.5em; margin: 0.5em 0; }
.rte-content :deep(ol) { list-style-type: decimal; padding-left: 1.5em; margin: 0.5em 0; }
.rte-content :deep(blockquote) { border-left: 3px solid var(--color-primary); padding-left: 1em; margin: 0.5em 0; color: var(--color-on-surface-variant); }
.rte-content :deep(code) { background: var(--color-surface-container-highest); padding: 0.15em 0.4em; border-radius: 4px; font-size: 0.875em; }
.rte-content :deep(pre) { background: var(--color-surface-container-highest); padding: 1em; border-radius: 8px; overflow-x: auto; margin: 0.5em 0; }
.rte-content :deep(pre code) { background: none; padding: 0; }
.rte-content :deep(a) { color: var(--color-primary); text-decoration: underline; }
.rte-content :deep(mark) { background: var(--color-tertiary-container); color: var(--color-on-tertiary-container); padding: 0.1em 0.2em; border-radius: 2px; }
.rte-content :deep(img) { max-width: 100%; height: auto; border-radius: 8px; margin: 0.5em 0; }
</style>
