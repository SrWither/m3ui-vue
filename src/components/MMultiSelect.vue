<script setup lang="ts">
/**
 * Select multiple values with removable chips and an optional in-dropdown search.
 *
 * Your `class`, `style` and `data-*` go on the field's box; every other attribute (`id`, `aria-*`, native
 * listeners like `@keydown`) goes on the trigger.
 *
 * @slot no-results Custom content shown in the dropdown when no options match the search query
 * @event update:modelValue Emitted with the new array of selected values.
 */
import MPortal from './_MPortal.vue'
import { computed, ref, useId, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useFieldValidation, useFocusLeave } from '../composables/_useFieldValidation'
import type { ValidateOn, ValidationRule } from '../composables/validation'
import MIcon from './MIcon.vue'
import { useSplitAttrs } from '../composables/_splitAttrs'
import { vTooltip } from '../directives/vTooltip'
import MIconButton from './MIconButton.vue'
import MCheckbox from './MCheckbox.vue'
import { useFieldBg } from '../composables/useFieldBg'
import { useLocale } from '../composables/useLocale'
import { useFollowAnchor } from '../composables/_useFollowAnchor'
import { useScrollLock } from '../composables/_useScrollLock'
import { FIELD_PADDING_END, FIELD_VALUE, fieldLabelClasses, vOverflowTitle, type FieldEndInset } from '../composables/_fieldLayout'

const locale = useLocale()

export interface MultiSelectOption {
  label: string
  value: unknown
  disabled?: boolean
}

// Root is a fragment (field div + a sibling Teleport for the dropdown panel), so Vue can't
// auto-apply a consumer's class/attrs to either one — forward them onto the field div below.
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** Selected values (any type — v-model) */
    modelValue: unknown[]
    /** The options to choose from; see `MultiSelectOption`. */
    options: MultiSelectOption[]
    /** Field label */
    label?: string
    /** Placeholder when nothing selected */
    placeholder?: string
    /** Visual style */
    variant?: 'filled' | 'outlined'
    /** Dropdown mode: docked (inline) or modal (dialog) */
    mode?: 'docked' | 'modal'
    /** Disables the field */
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
    /**
     * Overrides the auto-detected background color used to cut the floating label out of the outlined border
     */
    fieldBg?: string
    /** Show search in dropdown */
    searchable?: boolean
    /** Max visible chips before "+N" */
    maxChips?: number
    /** Show a clear button to reset all selections */
    clearable?: boolean
    /** Placeholder for search input in dropdown — defaults to the current locale's string */
    searchPlaceholder?: string
    /** Text when no options match search — defaults to the current locale's string */
    noResultsText?: string
    /** Remove already-selected options from the dropdown */
    hideSelected?: boolean
  }>(),
  {
    modelValue: () => [],
    variant: 'filled',
    mode: 'docked',
    disabled: false,
    required: false,
    searchable: true,
    maxChips: 3,
    clearable: false,
    hideSelected: false,
  },
)

const emit = defineEmits<{ blur: []; 'update:modelValue': [unknown[]] }>()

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
  setValue: (v) => emit('update:modelValue', v as unknown[]),
})
/** Its own `disabled` or its MForm's */
const isDisabled = validation.disabled
const { hasError, message: errorMessage, messageId } = validation

const id = useId()
const { rootAttrs, inputAttrs, attrId } = useSplitAttrs()
/** The trigger's id: the consumer's `id` if given (so `<label for>` works), else the generated one */
const controlId = () => attrId() ?? id
// Ours (the message below the field) plus any the consumer passed
function describedBy() {
  return [errorMessage.value || props.hint ? messageId : '', inputAttrs()['aria-describedby']].filter(Boolean).join(' ') || undefined
}
const open = ref(false)
const modalOpen = ref(false)
// Focused (from the keyboard too) looks like open: M3's focused field, 2dp primary indicator and primary label,
// instead of the browser's own outline
const focused = ref(false)
const highlighted = computed(() => open.value || modalOpen.value || focused.value)
const modalSearch = ref('')
const search = ref('')
const fieldEl = ref<HTMLElement | null>(null)
const { resolvedFieldBg } = useFieldBg(fieldEl, () => props.fieldBg)
const dropdownEl = ref<HTMLElement | null>(null)
const searchInput = ref<HTMLInputElement | null>(null)
const dropPos = ref({ top: '0px', left: '0px', width: '0px' })

function eq(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a == null || b == null) return false
  return JSON.stringify(a) === JSON.stringify(b)
}

function includes(arr: unknown[], val: unknown): boolean {
  return arr.some((v) => eq(v, val))
}

const hasValue = computed(() => props.modelValue.length > 0)

const filteredOptions = computed(() => {
  let opts = props.options
  if (props.hideSelected) {
    opts = opts.filter((o) => !includes(props.modelValue, o.value))
  }
  if (!search.value) return opts
  const q = search.value.toLowerCase()
  return opts.filter((o) => o.label.toLowerCase().includes(q))
})

const visibleChips = computed(() =>
  props.modelValue.slice(0, props.maxChips).map((v) => ({
    value: v,
    label: props.options.find((o) => eq(o.value, v))?.label ?? String(v),
  })),
)

const overflowCount = computed(() => Math.max(0, props.modelValue.length - props.maxChips))
const chipsExpanded = ref(false)

const displayChips = computed(() => {
  const all = props.modelValue.map((v) => ({
    value: v,
    label: props.options.find((o) => eq(o.value, v))?.label ?? String(v),
  }))
  return chipsExpanded.value ? all : all.slice(0, props.maxChips)
})

const overflowLabels = computed(() =>
  props.modelValue.slice(props.maxChips).map((v) =>
    props.options.find((o) => eq(o.value, v))?.label ?? String(v),
  ).join(', '),
)

function toggle(value: unknown) {
  const current = props.modelValue
  if (includes(current, value)) {
    emit('update:modelValue', current.filter((v) => !eq(v, value)))
  } else {
    emit('update:modelValue', [...current, value])
  }
}

function removeChip(value: unknown, e: Event) {
  e.stopPropagation()
  if (isDisabled.value) return
  emit('update:modelValue', props.modelValue.filter((v) => !eq(v, value)))
}

function computeDropPos() {
  if (!fieldEl.value) return
  const rect = fieldEl.value.getBoundingClientRect()
  dropPos.value = {
    top: `${rect.bottom + 4}px`,
    left: `${rect.left}px`,
    width: `${rect.width}px`,
  }
}

async function openDropdown() {
  if (isDisabled.value) return
  if (props.mode === 'modal') {
    modalOpen.value = true
    modalSearch.value = ''
    return
  }
  computeDropPos()
  open.value = true
  search.value = ''
  await nextTick()
  searchInput.value?.focus()
}

function close() {
  open.value = false
  modalOpen.value = false
  search.value = ''
  modalSearch.value = ''
}

const modalFilteredOptions = computed(() => {
  let opts = props.options
  if (props.hideSelected) {
    opts = opts.filter((o) => !includes(props.modelValue, o.value))
  }
  if (!modalSearch.value) return opts
  const q = modalSearch.value.toLowerCase()
  return opts.filter((o) => o.label.toLowerCase().includes(q))
})

useScrollLock(modalOpen)

function onOutsideClick(e: MouseEvent) {
  if (modalOpen.value) return
  const t = e.target as Node
  if (!fieldEl.value?.contains(t) && !dropdownEl.value?.contains(t)) close()
}

// Stays on its field while the page or a container scrolls, the window/zoom changes or the field resizes
useFollowAnchor({ open: () => open.value, anchor: fieldEl, popup: dropdownEl, place: computeDropPos, close: close })

onMounted(() => {
  document.addEventListener('mousedown', onOutsideClick)
})
onUnmounted(() => {
  document.removeEventListener('mousedown', onOutsideClick)
})

// Chips wrap before the trailing controls; the label stops there too
const rightInset = computed<FieldEndInset>(() => (props.clearable ? 'end-16' : 'end-10'))

const triggerClasses = computed(() => {
  const base = [
    'flex min-h-[56px] w-full min-w-0 items-center gap-1.5 flex-wrap outline-none',
    'transition-[border-color,border-width] duration-150',
    isDisabled.value ? 'cursor-not-allowed' : 'cursor-pointer',
    props.leadingIcon ? 'ps-12' : 'ps-4',
    FIELD_PADDING_END[rightInset.value],
  ]

  if (props.variant === 'outlined') {
    const border = isDisabled.value
      ? 'border-on-surface/12'
      : highlighted.value
        ? (hasError.value ? 'border-2 border-error' : 'border-2 border-primary')
        : (hasError.value ? 'border-error' : 'border-outline hover:border-on-surface')
    return [...base, 'rounded-xs border bg-transparent py-2', border].join(' ')
  }

  const border = isDisabled.value
    ? 'border-on-surface/38'
    : highlighted.value
      ? (hasError.value ? 'border-b-2 border-error' : 'border-b-2 border-primary')
      : (hasError.value ? 'border-error' : 'border-on-surface-variant hover:border-on-surface')
  const bg = isDisabled.value
    ? 'bg-[color-mix(in_srgb,var(--color-on-surface)_4%,var(--color-surface-container-highest))]'
    : 'bg-surface-container-highest'
  return [
    ...base,
    'rounded-t-xs border-b pb-2',
    hasValue.value || highlighted.value ? 'pt-7' : 'pt-4',
    bg,
    border,
  ].join(' ')
})

const labelClasses = computed(() =>
  fieldLabelClasses({
    variant: props.variant,
    leading: !!props.leadingIcon,
    right: rightInset.value,
    floated: highlighted.value || hasValue.value,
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

      <!-- Trigger field -->
      <div
        v-bind="inputAttrs()"
        :id="controlId()"
        :class="triggerClasses"
        role="button"
        :tabindex="isDisabled ? -1 : 0"
        :aria-invalid="hasError || undefined"
        :aria-describedby="describedBy()"
        :aria-expanded="open || modalOpen"
        :aria-haspopup="true"
        :aria-controls="open ? `${id}-list` : undefined"
        :aria-labelledby="label ? `${id}-label` : undefined"
        @click="open ? close() : openDropdown()"
        @keydown.enter.prevent="open ? close() : openDropdown()"
        @keydown.space.prevent="open ? close() : openDropdown()"
        @keydown.escape="close()"
        @focus="focused = true"
        @blur="focused = false"
      >
        <template v-if="hasValue">
          <span
            v-for="(chip, i) in displayChips"
            :key="i"
            class="inline-flex max-w-full min-w-0 items-center gap-1 rounded-full px-2 py-0.5 text-label-small"
            :class="isDisabled ? 'bg-on-surface/12 text-on-surface/38' : 'bg-secondary-container text-on-secondary-container'"
          >
            <span v-overflow-title class="min-w-0 truncate">{{ chip.label }}</span>
            <button
              :aria-label="`${locale.remove} ${chip.label}`"
              v-if="!isDisabled"
              type="button"
              class="flex h-4 w-4 shrink-0 items-center justify-center rounded-full hover:bg-on-secondary-container/8"
              @click="removeChip(chip.value, $event)"
            >
              <MIcon name="close" :size="12" />
            </button>
          </span>
          <span
            v-if="overflowCount > 0 && !chipsExpanded"
            v-tooltip="overflowLabels"
            class="cursor-pointer rounded-full bg-surface-container-high px-2 py-0.5 text-label-small text-on-surface-variant transition-colors hover:bg-on-surface/8"
            @click.stop="chipsExpanded = true"
          >
            +{{ overflowCount }}
          </span>
          <span
            v-if="chipsExpanded && modelValue.length > maxChips"
            class="cursor-pointer rounded-full bg-surface-container-high px-2 py-0.5 text-label-small text-on-surface-variant transition-colors hover:bg-on-surface/8"
            @click.stop="chipsExpanded = false"
          >
            <MIcon name="unfold_less" :size="14" />
          </span>
        </template>
        <span v-else-if="!open" :class="[FIELD_VALUE, 'text-body-large text-on-surface-variant opacity-0']">
          {{ placeholder }}
        </span>
      </div>

      <label :id="`${id}-label`" :class="labelClasses">
        {{ label }}<span v-if="required" class="text-error">&nbsp;*</span>
      </label>

      <button
        :aria-label="locale.clear"
        v-if="clearable && hasValue && !disabled"
        type="button"
        class="absolute end-9 top-4 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-on-surface/8 hover:text-on-surface"
        @click.stop="emit('update:modelValue', []); close()"
      >
        <MIcon name="close" :size="18" />
      </button>

      <div class="pointer-events-none absolute end-2 top-4">
        <MIcon
          name="arrow_drop_down"
          :size="24"
          class="transition-transform duration-200"
          :class="[
            open || modalOpen ? 'rotate-180' : '',
            disabled ? 'text-on-surface/38' : 'text-on-surface-variant',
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
        ref="dropdownEl"
        class="fixed z-500 max-h-60 overflow-auto rounded-xs bg-surface-container shadow-elevation-2"
        :style="dropPos"
      >
        <div v-if="searchable" class="sticky top-0 z-10 bg-surface-container px-3 py-2">
          <div class="flex items-center gap-2 rounded-full bg-surface-container-high px-3 py-1.5">
            <MIcon name="search" :size="16" class="shrink-0 text-on-surface-variant" />
            <input
              ref="searchInput"
              v-model="search"
              type="text"
              :placeholder="searchPlaceholder ?? locale.search"
              class="w-full bg-transparent text-body-medium text-on-surface outline-none placeholder:text-on-surface-variant"
            />
          </div>
        </div>

        <div :id="`${id}-list`" role="group" :aria-label="label || undefined" class="flex flex-col py-1">
          <label
            v-for="(opt, i) in filteredOptions"
            :key="i"
            class="flex cursor-pointer items-center gap-3 px-4 py-2 hover:bg-on-surface/8"
            :class="opt.disabled ? 'cursor-not-allowed opacity-38' : ''"
          >
            <MCheckbox
              :model-value="includes(modelValue, opt.value)"
              :disabled="opt.disabled"
              @update:model-value="!opt.disabled && toggle(opt.value)"
            />
            <span class="text-body-large text-on-surface">{{ opt.label }}</span>
          </label>
          <slot v-if="filteredOptions.length === 0" name="no-results">
            <p class="px-4 py-3 text-center text-body-small text-on-surface-variant">
              {{ noResultsText ?? locale.noResults }}
            </p>
          </slot>
        </div>
      </div>
    </Transition>

    <!-- Modal -->
    <Transition name="m3-ms-modal">
      <div
        v-if="modalOpen && mode === 'modal'"
        class="fixed inset-0 z-50 flex items-center justify-center bg-scrim/32 p-4"
        @click.self="close"
      >
        <div class="ms-modal-box flex max-h-[80vh] w-full max-w-sm flex-col overflow-hidden rounded-[28px] bg-surface-container-high shadow-elevation-3">
          <div class="flex items-center justify-between px-6 pt-6 pb-4">
            <h2 class="text-headline-small text-on-surface">{{ label || placeholder }}</h2>
            <MIconButton icon="close" :label="locale.close" @click="close" />
          </div>

          <div v-if="searchable" class="px-6 pb-3">
            <div class="flex items-center gap-2 rounded-full bg-surface-container-highest px-3 py-2">
              <MIcon name="search" :size="16" class="shrink-0 text-on-surface-variant" />
              <input
                v-model="modalSearch"
                type="text"
                :placeholder="searchPlaceholder ?? locale.search"
                class="w-full bg-transparent text-body-medium text-on-surface outline-none placeholder:text-on-surface-variant"
              />
            </div>
          </div>

          <div class="h-px bg-outline-variant" />

          <div class="flex-1 overflow-y-auto py-2">
            <label
              v-for="(opt, i) in modalFilteredOptions"
              :key="i"
              class="flex cursor-pointer items-center gap-4 px-6 py-3 transition-colors hover:bg-on-surface/8"
              :class="opt.disabled ? 'cursor-not-allowed opacity-38' : ''"
            >
              <MCheckbox
                :model-value="includes(modelValue, opt.value)"
                :disabled="opt.disabled"
                @update:model-value="!opt.disabled && toggle(opt.value)"
              />
              <span class="text-body-large text-on-surface">{{ opt.label }}</span>
            </label>
            <p
              v-if="!modalFilteredOptions.length"
              class="px-6 py-4 text-center text-body-medium text-on-surface-variant"
            >
              {{ noResultsText ?? locale.noResults }}
            </p>
          </div>
        </div>
      </div>
    </Transition>
  </MPortal>
</template>

<style scoped>
.m3-ms-modal-enter-active,
.m3-ms-modal-leave-active {
  transition: opacity 0.15s ease;
}
.m3-ms-modal-enter-from,
.m3-ms-modal-leave-to {
  opacity: 0;
}
.m3-ms-modal-enter-active .ms-modal-box,
.m3-ms-modal-leave-active .ms-modal-box {
  transition: transform 0.15s ease;
}
.m3-ms-modal-enter-from .ms-modal-box,
.m3-ms-modal-leave-to .ms-modal-box {
  transform: scale(0.95);
}
</style>
