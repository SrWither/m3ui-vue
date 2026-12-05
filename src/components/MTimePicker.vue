<script setup lang="ts">
/**
 * An inline, dropdown-anchored hour/minute picker with 12h/24h format support.
 *
 * @event update:modelValue Emitted with the picked time.
 */
import MPortal from './_MPortal.vue'
import { computed, onUnmounted, ref, watch } from 'vue'
import { useFieldValidation, useFocusLeave } from '../composables/_useFieldValidation'
import type { ValidateOn, ValidationRule } from '../composables/validation'
import MIcon from './MIcon.vue'
import { useFieldBg } from '../composables/useFieldBg'
import { useLocale } from '../composables/useLocale'
import { useFollowAnchor } from '../composables/_useFollowAnchor'
import { POPUP_MARGIN, dropdownX, fitPopup } from '../composables/_popupPosition'
import { isRtl } from '../composables/_rtl'
import { OUTLINED_FLOATED_LABEL, vOverflowTitle } from '../composables/_fieldLayout'

const props = withDefaults(defineProps<{
  /** Selected time (HH:MM, v-model) */
  modelValue: string | null
  /** Field label */
  label?: string
  /** Placeholder shown when no time is selected — falls back to label, then the current locale's string */
  placeholder?: string
  /** Disables the picker */
  disabled?: boolean
  /** Error state. A string is also the message (`:error="errors.x"`) */
  error?: boolean | string
  /** Error message shown when error is true */
  errorLabel?: string
  /** Marks as required — adds a red asterisk after the label; inside an `MForm` or with `rules`, also validates it */
  required?: boolean
  /**
   * Validation rules: functions `(value, ctx) => true | 'message'` (may be async; see the built-in `required`,
   * `email`, `minLength`…) or a Standard Schema (zod, valibot…). Checked in order; the first failure is shown
   */
  rules?: ValidationRule | ValidationRule[]
  /** When the rules are checked and shown: on leaving the field (default; live after that), while typing, or only on submit (`MForm`) */
  validateOn?: ValidateOn
  /** Wait this long (ms) after the value stops changing before re-checking (one request for an async rule, not one per key). Defaults to its `MForm`'s */
  validateDebounce?: number
  /** The key of this field in its `MForm`'s values, errors and schema */
  name?: string
  /** Hint text below the field */
  hint?: string
  /** Minute increment step */
  minuteStep?: number
  /** Use 24-hour format */
  use24h?: boolean
  /** Overrides the auto-detected background color used to cut the floating label out of the border */
  fieldBg?: string
}>(), { minuteStep: 5, use24h: true })

const locale = useLocale()

const emit = defineEmits<{ blur: []; 'update:modelValue': [string | null] }>()

const rootEl = ref<HTMLElement | null>(null)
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
  focus: () => { triggerEl.value?.querySelector('button')?.focus() },
  el: () => triggerEl.value,
  setValue: (v) => emit('update:modelValue', v as string | null),
})
/** Its own `disabled` or its MForm's */
const isDisabled = validation.disabled
const { hasError, message: errorMessage, messageId } = validation

const open = ref(false)
const triggerEl = ref<HTMLElement | null>(null)
const panelEl = ref<HTMLElement | null>(null)
const mode = ref<'hour' | 'minute'>('hour')
const dropPos = ref<Record<string, string>>({ top: '0px', left: '0px' })
const { resolvedFieldBg } = useFieldBg(triggerEl, () => props.fieldBg)

const parsed = computed(() => {
  if (!props.modelValue) return { h: 12, m: 0 }
  const parts = props.modelValue.split(':').map(Number)
  return { h: parts[0] ?? 12, m: parts[1] ?? 0 }
})

const selectedHour = ref(parsed.value.h)
const selectedMinute = ref(parsed.value.m)
watch(() => props.modelValue, () => {
  selectedHour.value = parsed.value.h
  selectedMinute.value = parsed.value.m
})

const hours = Array.from({ length: 24 }, (_, i) => i)
const minutes = computed(() => {
  const arr: number[] = []
  for (let m = 0; m < 60; m += props.minuteStep) arr.push(m)
  return arr
})

function pad(n: number) { return String(n).padStart(2, '0') }

function selectHour(h: number) {
  selectedHour.value = h
  mode.value = 'minute'
  emit('update:modelValue', `${pad(h)}:${pad(selectedMinute.value)}`)
}

function selectMinute(m: number) {
  selectedMinute.value = m
  emit('update:modelValue', `${pad(selectedHour.value)}:${pad(m)}`)
  open.value = false
  mode.value = 'hour'
}

function clear() {
  emit('update:modelValue', null)
}

const displayValue = computed(() => {
  if (!props.modelValue) return ''
  return `${pad(parsed.value.h)}:${pad(parsed.value.m)}`
})

// The panel's size isn't known until it's in the DOM: placeDrop() keeps it on screen once it is, before it paints
// (see _popupPosition.ts): under the field, aligned with its start edge, else its end edge or the window edge;
// above it when it doesn't fit below. Until then it waits at the window's left edge, where nothing narrows it.
let anchorRect: DOMRect | null = null
function computeDropPos() {
  if (!triggerEl.value) return
  const rect = triggerEl.value.getBoundingClientRect()
  anchorRect = rect
  dropPos.value = {
    top: `${rect.bottom + 4}px`,
    left: '0px',
    maxWidth: `${window.innerWidth - 2 * POPUP_MARGIN}px`,
  }
}

function placeDrop(el: Element) {
  if (!anchorRect) return
  const panel = el as HTMLElement
  const w = panel.offsetWidth
  const h = panel.offsetHeight
  const left = dropdownX(anchorRect, w, window.innerWidth, 'start', undefined, isRtl())
  const top = fitPopup([anchorRect.bottom + 4, anchorRect.top - 4 - h], h, window.innerHeight)
  dropPos.value = { ...dropPos.value, left: `${left}px`, top: `${top}px` }
  panel.style.left = `${left}px`
  panel.style.top = `${top}px`
}

function onOut(e: MouseEvent) {
  const t = e.target as Node
  if (triggerEl.value?.contains(t)) return
  if (panelEl.value?.contains(t)) return
  open.value = false
}

// Following the field: re-measure it and re-run placeDrop() from an unconstrained left edge (see above)
function followAnchor() {
  if (!triggerEl.value || !panelEl.value) return
  anchorRect = triggerEl.value.getBoundingClientRect()
  panelEl.value.style.left = '0px'
  placeDrop(panelEl.value)
}
// Stays on its field while the page or a container scrolls, the window/zoom changes or the field resizes
useFollowAnchor({ open: () => open.value, anchor: triggerEl, popup: panelEl, place: followAnchor, close: () => (open.value = false) })

watch(open, (v) => {
  if (v) {
    mode.value = 'hour'
    selectedHour.value = parsed.value.h
    selectedMinute.value = parsed.value.m
    computeDropPos()
    setTimeout(() => document.addEventListener('mousedown', onOut), 0)
  } else {
    document.removeEventListener('mousedown', onOut)
  }
})

onUnmounted(() => {
  document.removeEventListener('mousedown', onOut)
})

defineExpose({
  /** Checks its rules and shows the result; resolves to whether they pass */
  validate: validation.validate,
  /** Hides its validation error (until the next check) */
  resetValidation: validation.resetValidation,
})

// Last: it watches `open`, declared above
const onFocusOut = useFocusLeave(() => rootEl.value, () => {
  validation.onBlur()
  emit('blur')
}, () => open.value)
</script>

<template>
  <div ref="rootEl" class="flex flex-col gap-1" @focusout="onFocusOut">
    <div ref="triggerEl" class="relative mt-2" :style="{ '--field-bg': resolvedFieldBg }">
      <button
        :aria-invalid="hasError || undefined"
        :aria-describedby="errorMessage || hint ? messageId : undefined"
        type="button"
        class="flex h-14 w-full items-center gap-2 rounded-xs border bg-transparent px-4 text-start text-body-large transition-[border-color,border-width] duration-150"
        :class="[
          isDisabled ? 'pointer-events-none cursor-not-allowed border-on-surface/12' : 'cursor-pointer',
          !isDisabled && (open
            ? hasError ? 'border-2 border-error' : 'border-2 border-primary'
            : hasError ? 'border-error' : 'border-outline hover:border-on-surface'),
        ]"
        @click="!isDisabled && (open = !open)"
      >
        <MIcon name="schedule" :size="24" class="shrink-0" :class="isDisabled ? 'text-on-surface/38' : 'text-on-surface-variant'" />
        <span v-overflow-title v-if="displayValue" class="min-w-0 truncate flex-1 font-mono" :class="isDisabled ? 'text-on-surface/38' : 'text-on-surface'">{{ displayValue }}</span>
        <span v-overflow-title v-else class="min-w-0 truncate flex-1" :class="isDisabled ? 'text-on-surface/38' : 'text-on-surface-variant'">{{ label || placeholder || locale.selectTime }}</span>
        <MIcon
          v-if="modelValue"
          name="close"
          :size="18"
          class="shrink-0 cursor-pointer text-on-surface-variant hover:text-on-surface"
          @click.stop="clear"
        />
      </button>
      <label
        v-if="label"
        :class="[OUTLINED_FLOATED_LABEL, 'transition-colors', isDisabled ? 'text-on-surface/38' : open ? (hasError ? 'text-error' : 'text-primary') : hasError ? 'text-error' : 'text-on-surface-variant']"
      >
        {{ label }}<span v-if="required" class="text-error">&nbsp;*</span>
      </label>
    </div>

    <p v-if="errorMessage" :id="messageId" role="alert" class="px-4 text-body-small text-error">{{ errorMessage }}</p>
    <p v-else-if="hint" :id="messageId" class="px-4 text-body-small text-on-surface-variant">{{ hint }}</p>

    <MPortal>
      <Transition
        enter-active-class="transition-[opacity,transform] duration-150"
        enter-from-class="opacity-0 -translate-y-1 scale-[0.98]"
        leave-active-class="transition-[opacity,transform] duration-100"
        leave-to-class="opacity-0 -translate-y-1 scale-[0.98]"
        @enter="placeDrop"
      >
        <div
          v-if="open"
          ref="panelEl"
          class="fixed z-500 w-[280px] rounded-[28px] bg-surface-container-high shadow-elevation-3"
          :style="dropPos"
        >
          <!-- Display -->
          <div class="flex items-center justify-center gap-1 border-b border-outline-variant px-4 py-4">
            <button
              type="button"
              class="rounded-lg px-3 py-2 font-mono text-headline-medium transition-colors"
              :class="mode === 'hour' ? 'bg-primary-container text-on-primary-container cursor-default' : 'cursor-pointer text-on-surface-variant hover:bg-on-surface/8'"
              @click="mode = 'hour'"
            >
              {{ pad(selectedHour) }}
            </button>
            <span class="text-headline-medium text-on-surface-variant">:</span>
            <button
              type="button"
              class="rounded-lg px-3 py-2 font-mono text-headline-medium transition-colors"
              :class="mode === 'minute' ? 'bg-primary-container text-on-primary-container cursor-default' : 'cursor-pointer text-on-surface-variant hover:bg-on-surface/8'"
              @click="mode = 'minute'"
            >
              {{ pad(selectedMinute) }}
            </button>
          </div>

          <!-- Grid -->
          <div class="p-3">
            <div v-if="mode === 'hour'" class="grid grid-cols-6 gap-1">
              <button
                v-for="h in hours"
                :key="h"
                type="button"
                class="flex h-9 cursor-pointer items-center justify-center rounded-full text-body-medium transition-colors duration-100"
                :class="
                  h === selectedHour
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface hover:bg-on-surface/8'
                "
                @click="selectHour(h)"
              >
                {{ pad(h) }}
              </button>
            </div>

            <div v-else class="grid grid-cols-6 gap-1">
              <button
                v-for="m in minutes"
                :key="m"
                type="button"
                class="flex h-9 cursor-pointer items-center justify-center rounded-full text-body-medium transition-colors duration-100"
                :class="
                  m === selectedMinute
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface hover:bg-on-surface/8'
                "
                @click="selectMinute(m)"
              >
                {{ pad(m) }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </MPortal>
  </div>
</template>
