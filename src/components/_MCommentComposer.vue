<script setup lang="ts">
// Internal (MCommentThread): the box to write a comment, a reply or an edit. Ctrl/Cmd+Enter sends.
import { nextTick, onMounted, ref } from 'vue'
import MTextField from './MTextField.vue'
import MMentionField from './MMentionField.vue'
import type { MentionSource } from './MMentionField.vue'
import MButton from './MButton.vue'
import { useLocale } from '../composables/useLocale'

const props = withDefaults(defineProps<{
  label: string
  initial?: string
  submitLabel: string
  /** Shows Cancel and keeps the buttons visible (a reply or an edit) */
  cancelable?: boolean
  autofocus?: boolean
  mentionSources?: MentionSource[]
}>(), { initial: '', cancelable: false, autofocus: false })

const emit = defineEmits<{ submit: [text: string]; cancel: [] }>()

const t = useLocale()
const text = ref(props.initial)
const field = ref<{ focus: () => void } | null>(null)

function submit() {
  const value = text.value.trim()
  if (!value) return
  emit('submit', value)
  text.value = ''
}
function onKeydown(e: KeyboardEvent) {
  if (e.defaultPrevented) return
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit() }
  else if (e.key === 'Escape' && props.cancelable) { e.preventDefault(); emit('cancel') }
}
onMounted(() => { if (props.autofocus) nextTick(() => field.value?.focus()) })
</script>

<template>
  <div class="flex flex-col gap-2" @keydown="onKeydown">
    <MMentionField
      v-if="mentionSources?.length"
      ref="field"
      v-model="text"
      :sources="mentionSources"
      :label="label"
      multiline
      :rows="1"
      auto-grow
      :max-rows="8"
    />
    <MTextField
      v-else
      ref="field"
      v-model="text"
      :label="label"
      multiline
      :rows="1"
      auto-grow
      :max-rows="8"
    />
    <div v-if="cancelable || text.trim()" class="flex justify-end gap-2">
      <MButton v-if="cancelable" variant="text" size="sm" @click="emit('cancel')">{{ t.cancel }}</MButton>
      <MButton variant="filled" size="sm" :disabled="!text.trim()" @click="submit">{{ submitLabel }}</MButton>
    </div>
  </div>
</template>
