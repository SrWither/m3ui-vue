<script setup lang="ts">
/**
 * A single-value dropdown select, docked or as a modal dialog on smaller screens.
 *
 * Your `class`, `style` and `data-*` go on the field's box; every other attribute (`id`, `aria-*`, native
 * listeners like `@keydown`) goes on the `role="combobox"` trigger.
 *
 * @event update:modelValue Emitted with the selected option's value (`null` when the clear button empties it).
 */
import MPortal from './_MPortal.vue'
import { computed, ref, useId, onMounted, onUnmounted, watch } from 'vue'
import { useFieldValidation, useFocusLeave } from '../composables/_useFieldValidation'
import type { ValidateOn, ValidationRule } from '../composables/validation'
import MIcon from './MIcon.vue'
import { useSplitAttrs } from '../composables/_splitAttrs'
import MIconButton from './MIconButton.vue'
import { useFieldBg } from '../composables/useFieldBg'
import { useLocale } from '../composables/useLocale'
import { useFollowAnchor } from '../composables/_useFollowAnchor'
import { useScrollLock } from '../composables/_useScrollLock'
import { useEscapeStack } from '../composables/_useEscapeStack'
import { FIELD_PADDING_END, FIELD_VALUE, fieldLabelClasses, vOverflowTitle, type FieldEndInset } from '../composables/_fieldLayout'

export interface SelectOption {
  label: string
  value: unknown
  disabled?: boolean
}

// Root is a fragment (field div + a sibling Teleport for the dropdown panel), so Vue can't
// auto-apply a consumer's class/attrs to either one — forward them onto the field div below.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** Selected value (any type — v-model) */
    modelValue: unknown
    /** The options to choose from; see `SelectOption`. */
    options: SelectOption[]
    /** Field label */
    label?: string
    /** Placeholder when no value selected */
    placeholder?: string
    /** Visual style */
    variant?: 'filled' | 'outlined'
    /** Dropdown mode: docked (inline) or modal (dialog) */
    mode?: 'docked' | 'modal'
    /** Disables the select */
    disabled?: boolean
    /** Error state. A string is also the message (`:error="errors.x"`) */
    error?: boolean | string
    /** Error message shown when error is true */
    errorLabel?: string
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
    /** Marks as required — adds a red asterisk after the label */
    required?: boolean
    /** Material Symbol shown before the trigger */
    leadingIcon?: string
    /** Show a clear button to reset the selection */
    clearable?: boolean
    /**
     * Overrides the auto-detected background color used to cut the floating label out of the outlined border
     */
    fieldBg?: string
    /** Text shown when options is empty — defaults to the current locale's string */
    noResultsText?: string
  }>(),
  {
    modelValue: undefined,
    variant: 'filled',
    mode: 'docked',
    disabled: false,
    required: false,
    clearable: false,
  },
)

const emit = defineEmits<{ blur: []; 'update:modelValue': [unknown] }>()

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
  focus: () => { fieldEl.value?.querySelector<HTMLElement>('[tabindex]')?.focus() },
  el: () => fieldEl.value,
  setValue: (v) => emit('update:modelValue', v as unknown),
})
/** Its own `disabled` or its MForm's */
const isDisabled = validation.disabled
const { hasError, message: errorMessage, messageId } = validation

const locale = useLocale()
const id = useId()
const { rootAttrs, inputAttrs, attrId } = useSplitAttrs()
/** The trigger's id: the consumer's `id` if given (so `<label for>` works), else the generated one */
const controlId = () => attrId() ?? id
// Ours (the message below the field) plus any the consumer passed
function describedBy() {
  return [errorMessage.value || props.hint ? messageId : '', inputAttrs()['aria-describedby']].filter(Boolean).join(' ') || undefined
}
// ARIA combobox + listbox: the trigger names itself by the label and points at the open list and its selected option
const labelId = `${id}-label`
const listId = `${id}-list`
const optionId = (i: number) => `${id}-opt-${i}`
const selectedIndex = computed(() => props.options.findIndex((o) => eq(o.value, props.modelValue)))
const open = ref(false)
const modalOpen = ref(false)
// Focused (from the keyboard too) looks like open: M3's focused field, 2dp primary indicator and primary label,
// instead of the browser's own outline
const focused = ref(false)
const highlighted = computed(() => open.value || modalOpen.value || focused.value)
const fieldEl = ref<HTMLElement | null>(null)
const { resolvedFieldBg } = useFieldBg(fieldEl, () => props.fieldBg)
const dropdownEl = ref<HTMLElement | null>(null)
const dropPos = ref({ top: '0px', left: '0px', width: '0px' })

function eq(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a == null || b == null) return false
  return JSON.stringify(a) === JSON.stringify(b)
}

const hasValue = computed(() => props.modelValue != null && props.modelValue !== '')
const selectedLabel = computed(
  () => props.options.find((o) => eq(o.value, props.modelValue))?.label ?? '',
)
const resolvedNoResultsText = computed(() => props.noResultsText ?? locale.noResults)

function computeDropPos() {
  if (!fieldEl.value) return
  const rect = fieldEl.value.getBoundingClientRect()
  const spaceBelow = window.innerHeight - rect.bottom - 8
  const dropH = Math.min(240, props.options.length * 52 + 8)
  const openAbove = spaceBelow < dropH && rect.top > dropH
  dropPos.value = {
    top: openAbove ? `${rect.top - 4 - dropH}px` : `${rect.bottom + 4}px`,
    left: `${rect.left}px`,
    width: `${rect.width}px`,
  }
}

function toggle() {
  if (isDisabled.value) return
  if (props.mode === 'modal') {
    modalOpen.value = !modalOpen.value
    return
  }
  if (!open.value) computeDropPos()
  open.value = !open.value
}

function select(opt: SelectOption) {
  if (opt.disabled) return
  emit('update:modelValue', opt.value)
  open.value = false
  modalOpen.value = false
}

function onOutsideClick(e: MouseEvent) {
  const t = e.target as Node
  if (!fieldEl.value?.contains(t) && !dropdownEl.value?.contains(t)) open.value = false
}

// Stays on its field while the page or a container scrolls, the window/zoom changes or the field resizes
useFollowAnchor({ open: () => open.value, anchor: fieldEl, popup: dropdownEl, place: computeDropPos, close: () => (open.value = false) })

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    // Used to close the list: keep it from also closing a dialog around the select (the escape stack)
    if (open.value || modalOpen.value) e.stopPropagation()
    open.value = false
    modalOpen.value = false
    return
  }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); return }
  if (!open.value && !modalOpen.value) return
  const opts = props.options.filter((o) => !o.disabled)
  const idx = opts.findIndex((o) => eq(o.value, props.modelValue))
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    const next = opts[(idx + 1) % opts.length]
    if (next) emit('update:modelValue', next.value)
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault()
    const prev = opts[(idx - 1 + opts.length) % opts.length]
    if (prev) emit('update:modelValue', prev.value)
  }
}

useScrollLock(modalOpen)
// The modal list is a modal surface: Escape closes it first, before a dialog it was opened from
useEscapeStack(modalOpen, () => (modalOpen.value = false))

function closeModal() { modalOpen.value = false }

onMounted(() => {
  document.addEventListener('mousedown', onOutsideClick)
})
onUnmounted(() => {
  document.removeEventListener('mousedown', onOutsideClick)
})

// The value and the label stop before the clear button and the arrow
const rightInset = computed<FieldEndInset>(() => (props.clearable ? 'end-16' : 'end-10'))

const triggerClasses = computed(() => {
  const pl = props.leadingIcon ? 'ps-12' : 'ps-4'
  const base = [
    'flex w-full min-w-0 items-center text-body-large outline-none transition-[border-color,border-width] duration-150',
    isDisabled.value ? 'cursor-not-allowed' : 'cursor-pointer',
    pl,
    FIELD_PADDING_END[rightInset.value],
  ]

  if (props.variant === 'outlined') {
    const border = isDisabled.value
      ? 'border-on-surface/12'
      : highlighted.value
        ? (hasError.value ? 'border-2 border-error' : 'border-2 border-primary')
        : (hasError.value ? 'border-error' : 'border-outline hover:border-on-surface')
    return [...base, 'h-14 rounded-xs border bg-transparent', border].join(' ')
  }

  const border = isDisabled.value
    ? 'border-on-surface/38'
    : highlighted.value
      ? (hasError.value ? 'border-b-2 border-error' : 'border-b-2 border-primary')
      : (hasError.value ? 'border-error' : 'border-on-surface-variant hover:border-on-surface')
  const bg = isDisabled.value
    ? 'bg-[color-mix(in_srgb,var(--color-on-surface)_4%,var(--color-surface-container-highest))]'
    : 'bg-surface-container-highest'
  return [...base, 'h-14 rounded-t-xs border-b pt-6 pb-2', bg, border].join(' ')
})

const isFloated = computed(() => hasValue.value || highlighted.value)

const labelClasses = computed(() =>
  fieldLabelClasses({
    variant: props.variant,
    leading: !!props.leadingIcon,
    right: rightInset.value,
    floated: isFloated.value,
    color: isDisabled.value
      ? 'text-on-surface/38'
      : highlighted.value
        ? (hasError.value ? 'text-error' : 'text-primary')
        : (hasError.value ? 'text-error' : 'text-on-surface-variant'),
  }),
)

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
  <div ref="rootEl" class="flex flex-col gap-1" v-bind="rootAttrs()" @focusout="onFocusOut">
    <div
      ref="fieldEl"
      class="relative"
      :class="variant === 'outlined' ? 'mt-2' : ''"
      :style="variant === 'outlined' ? { '--field-bg': resolvedFieldBg } : undefined"
    >
      <!-- Leading icon -->
      <div
        v-if="leadingIcon"
        class="pointer-events-none absolute start-3.5"
        :class="[
          variant === 'filled' ? 'top-4.5' : 'top-4',
          isDisabled ? 'text-on-surface/38' : 'text-on-surface-variant',
        ]"
      >
        <MIcon :name="leadingIcon" :size="24" />
      </div>

      <!-- Custom trigger -->
      <div
        v-bind="inputAttrs()"
        :id="controlId()"
        :tabindex="isDisabled ? -1 : 0"
        :aria-describedby="describedBy()"
        role="combobox"
        aria-haspopup="listbox"
        :aria-expanded="open || modalOpen"
        :aria-controls="open || modalOpen ? listId : undefined"
        :aria-activedescendant="(open || modalOpen) && selectedIndex >= 0 ? optionId(selectedIndex) : undefined"
        :aria-labelledby="label ? labelId : undefined"
        :aria-required="required || undefined"
        :aria-invalid="hasError || undefined"
        :aria-disabled="isDisabled"
        :class="[triggerClasses, isDisabled ? 'pointer-events-none' : '']"
        @click="toggle"
        @keydown="onKeydown"
        @focus="focused = true"
        @blur="focused = false"
      >
        <span v-if="hasValue" v-overflow-title :class="[FIELD_VALUE, isDisabled ? 'text-on-surface/38' : 'text-on-surface']">{{ selectedLabel }}</span>
      </div>

      <!-- Floating label -->
      <label :id="labelId" :for="controlId()" :class="labelClasses">
        {{ label }}<span v-if="required" class="text-error">&nbsp;*</span>
      </label>

      <!-- Clear button -->
      <button
        :aria-label="locale.clear"
        v-if="clearable && hasValue && !isDisabled"
        type="button"
        class="absolute end-9 top-1/2 -translate-y-1/2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-on-surface/8 hover:text-on-surface"
        @click.stop="emit('update:modelValue', null); open = false"
      >
        <MIcon name="close" :size="18" />
      </button>

      <!-- Arrow icon -->
      <div class="pointer-events-none absolute end-2 top-1/2 -translate-y-1/2 flex h-6 items-center">
        <MIcon
          name="arrow_drop_down"
          :size="24"
          class="transition-transform duration-200"
          :class="[
            open || modalOpen ? 'rotate-180' : '',
            isDisabled ? 'text-on-surface/38' : 'text-on-surface-variant',
          ]"
        />
      </div>
    </div>

    <p v-if="errorMessage" :id="messageId" role="alert" class="px-4 text-body-small text-error">{{ errorMessage }}</p>
    <p v-else-if="hint" :id="messageId" class="px-4 text-body-small text-on-surface-variant">{{ hint }}</p>
  </div>

  <!-- Docked dropdown -->
  <MPortal>
    <Transition
      enter-active-class="transition-[opacity,transform] duration-150"
      enter-from-class="opacity-0 -translate-y-1 scale-[0.98]"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition-[opacity,transform] duration-100"
      leave-from-class="opacity-100 translate-y-0 scale-100"
      leave-to-class="opacity-0 -translate-y-1 scale-[0.98]"
    >
      <div
        v-if="open && mode === 'docked'"
        :id="listId"
        ref="dropdownEl"
        role="listbox"
        :aria-labelledby="label ? labelId : undefined"
        class="fixed z-500 max-h-60 overflow-auto rounded-xs bg-surface-container py-1 shadow-elevation-2"
        :style="dropPos"
      >
        <div
          v-for="(opt, i) in options"
          :id="optionId(i)"
          :key="i"
          role="option"
          :aria-selected="eq(opt.value, modelValue)"
          :aria-disabled="opt.disabled || undefined"
          class="flex cursor-pointer items-center gap-3 px-4 py-3 text-body-large"
          :class="[
            opt.disabled
              ? 'cursor-not-allowed opacity-38 text-on-surface'
              : 'text-on-surface hover:bg-on-surface/8',
            eq(opt.value, modelValue) ? 'bg-secondary-container text-on-secondary-container font-medium' : '',
          ]"
          @click="select(opt)"
        >
          <MIcon
            v-if="eq(opt.value, modelValue)"
            name="check"
            :size="18"
            class="shrink-0 text-on-secondary-container"
          />
          <span v-else class="w-[18px] shrink-0" />
          {{ opt.label }}
        </div>
        <p
          v-if="!options.length"
          class="px-4 py-3 text-center text-body-small text-on-surface-variant"
        >
          {{ resolvedNoResultsText }}
        </p>
      </div>
    </Transition>

    <!-- Modal -->
    <Transition name="m3-select-modal">
      <div
        v-if="modalOpen && mode === 'modal'"
        class="fixed inset-0 z-50 flex items-center justify-center bg-scrim/32 p-4"
        @click.self="closeModal"
      >
        <div
          class="select-modal-box flex max-h-[80vh] w-full max-w-sm flex-col overflow-hidden rounded-[28px] bg-surface-container-high shadow-elevation-3"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="`${id}-dialog-title`"
        >
          <!-- Header -->
          <div class="flex items-center justify-between px-6 pt-6 pb-4">
            <h2 :id="`${id}-dialog-title`" class="text-headline-small text-on-surface">{{ label || placeholder }}</h2>
            <MIconButton icon="close" :label="locale.close" @click="closeModal" />
          </div>

          <div class="h-px bg-outline-variant" />

          <!-- Options list -->
          <div :id="listId" role="listbox" :aria-labelledby="`${id}-dialog-title`" class="flex-1 overflow-y-auto py-2">
            <div
              v-for="(opt, i) in options"
              :id="optionId(i)"
              :key="i"
              role="option"
              :aria-selected="eq(opt.value, modelValue)"
              :aria-disabled="opt.disabled || undefined"
              class="flex cursor-pointer items-center gap-4 px-6 py-3.5 text-body-large transition-colors"
              :class="[
                opt.disabled
                  ? 'cursor-not-allowed opacity-38 text-on-surface'
                  : 'text-on-surface hover:bg-on-surface/8',
                eq(opt.value, modelValue) ? 'bg-secondary-container' : '',
              ]"
              @click="select(opt)"
            >
              <MIcon
                :name="eq(opt.value, modelValue) ? 'radio_button_checked' : 'radio_button_unchecked'"
                :size="20"
                :class="eq(opt.value, modelValue) ? 'text-on-secondary-container' : 'text-on-surface-variant'"
              />
              <span :class="eq(opt.value, modelValue) ? 'text-on-secondary-container font-medium' : ''">
                {{ opt.label }}
              </span>
            </div>
            <p
              v-if="!options.length"
              class="px-6 py-4 text-center text-body-medium text-on-surface-variant"
            >
              {{ resolvedNoResultsText }}
            </p>
          </div>
        </div>
      </div>
    </Transition>
  </MPortal>
</template>

<style scoped>
.m3-select-modal-enter-active,
.m3-select-modal-leave-active {
  transition: opacity 0.15s ease;
}
.m3-select-modal-enter-from,
.m3-select-modal-leave-to {
  opacity: 0;
}
.m3-select-modal-enter-active .select-modal-box,
.m3-select-modal-leave-active .select-modal-box {
  transition: transform 0.15s ease;
}
.m3-select-modal-enter-from .select-modal-box,
.m3-select-modal-leave-to .select-modal-box {
  transform: scale(0.95);
}
</style>
