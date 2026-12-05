<script setup lang="ts">
/**
 * An inline, dropdown-anchored calendar for selecting a start and end date, with range highlighting.
 *
 * @event update:modelValue Emitted with the picked range.
 */
import MPortal from './_MPortal.vue'
import { computed, onUnmounted, ref, watch } from 'vue'
import { useFieldValidation, useFocusLeave } from '../composables/_useFieldValidation'
import type { ValidateOn, ValidationRule } from '../composables/validation'
import MIcon from './MIcon.vue'
import MIconButton from './MIconButton.vue'
import MMonthYearButton from './_MMonthYearButton.vue'
import MYearGrid from './_MYearGrid.vue'
import { useFieldBg } from '../composables/useFieldBg'
import { useLocale } from '../composables/useLocale'
import { useFollowAnchor } from '../composables/_useFollowAnchor'
import { POPUP_MARGIN, dropdownX, fitPopup } from '../composables/_popupPosition'
import { isRtl } from '../composables/_rtl'
import { isoDate as fmt, useCalendarMonth } from '../composables/_useCalendarMonth'
import { OUTLINED_FLOATED_LABEL, vOverflowTitle } from '../composables/_fieldLayout'

export interface DateRange {
  start: string | null
  end: string | null
}

const props = defineProps<{
  /** Selected date range (v-model); see `DateRange` */
  modelValue: DateRange
  /** Field label */
  label?: string
  /** Placeholder shown when no range is selected — falls back to label, then the current locale's string */
  placeholder?: string
  /** Minimum date (YYYY-MM-DD) */
  min?: string
  /** Maximum date (YYYY-MM-DD) */
  max?: string
  /**
   * First and last year the year grid (opened from the month's title) offers, as `[from, to]`; the years min/max
   * leave no day in are disabled. Default 1900–2100, as Compose's DatePickerDefaults.YearRange
   */
  yearRange?: [number, number]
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
  /**
   * Locale for month/day names. Falls back to the app's configured locale (createM3UI({ locale })) — same
   * pattern as MRelativeTime
   */
  locale?: string
  /** Overrides the auto-detected background color used to cut the floating label out of the border */
  fieldBg?: string
  /** Aria label for the previous-month button — defaults to the current locale's string */
  prevMonthLabel?: string
  /** Aria label for the next-month button — defaults to the current locale's string */
  nextMonthLabel?: string
  /** Header text shown while picking the start date — defaults to the current locale's string */
  pickStartText?: string
  /** Header text shown while picking the end date — defaults to the current locale's string */
  pickEndText?: string
}>()

const localeStrings = useLocale()

// Falls back to the app's own configured locale (via createM3UI/useLocale) rather than a
// fixed default, matching the pattern MRelativeTime already uses — previously this defaulted
// to a hardcoded 'es-ES' regardless of what locale the app actually provided.
const resolvedLocale = computed(() => props.locale ?? localeStrings.lang)

const emit = defineEmits<{ blur: []; 'update:modelValue': [DateRange] }>()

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
  setValue: (v) => emit('update:modelValue', v as DateRange),
  isEmpty: (v) => !(v as DateRange | null)?.start || !(v as DateRange | null)?.end,
})
/** Its own `disabled` or its MForm's */
const isDisabled = validation.disabled
const { hasError, message: errorMessage, messageId } = validation

const open = ref(false)
const triggerEl = ref<HTMLElement | null>(null)
const panelEl = ref<HTMLElement | null>(null)
const picking = ref<'start' | 'end'>('start')
const hovered = ref<string | null>(null)
const dropPos = ref<Record<string, string>>({ top: '0px', left: '0px' })
const { resolvedFieldBg } = useFieldBg(triggerEl, () => props.fieldBg)

const viewDate = ref(
  props.modelValue.start ? new Date(props.modelValue.start + 'T00:00:00') : new Date()
)
watch(() => props.modelValue.start, (v) => {
  if (v) viewDate.value = new Date(v + 'T00:00:00')
})

// Weekday names, the month's title and its six-week grid, shared with the other date pickers
const { weekdays: WEEKDAYS, monthLabel, days: calendarDays, isOutOfRange: isOOR, prevMonth, nextMonth, years, showYear } = useCalendarMonth(viewDate, {
  locale: () => resolvedLocale.value,
  min: () => props.min,
  max: () => props.max,
  yearRange: () => props.yearRange,
})

// Compose's YearPicker: the month's title is a menu button that lays a 3-column grid of years over the days; a
// year shows that year with the same month and goes back to the days
const yearPicker = ref(false)
const yearToggle = ref<InstanceType<typeof MMonthYearButton>>()
watch(open, () => { yearPicker.value = false })

function pickYear(year: number) {
  showYear(year)
  yearPicker.value = false
  yearToggle.value?.focus()
}

const todayIso = fmt(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())

function selectDay(day: typeof calendarDays.value[0]) {
  if (day.disabled) return
  if (picking.value === 'start') {
    emit('update:modelValue', { start: day.iso, end: null })
    picking.value = 'end'
  } else {
    const s = props.modelValue.start!
    if (day.iso < s) {
      emit('update:modelValue', { start: day.iso, end: null })
    } else {
      emit('update:modelValue', { start: s, end: day.iso })
      picking.value = 'start'
      open.value = false
    }
  }
}

function isInRange(iso: string) {
  const { start, end } = props.modelValue
  const effectiveEnd = end ?? hovered.value
  if (!start || !effectiveEnd) return false
  const lo = start < effectiveEnd ? start : effectiveEnd
  const hi = start < effectiveEnd ? effectiveEnd : start
  return iso > lo && iso < hi
}

const displayValue = computed(() => {
  const f = new Intl.DateTimeFormat(resolvedLocale.value, { day: 'numeric', month: 'short' })
  const s = props.modelValue.start ? f.format(new Date(props.modelValue.start + 'T00:00:00')) : '—'
  const e = props.modelValue.end ? f.format(new Date(props.modelValue.end + 'T00:00:00')) : '—'
  if (!props.modelValue.start && !props.modelValue.end) return ''
  return `${s}  →  ${e}`
})

function clear() { emit('update:modelValue', { start: null, end: null }); picking.value = 'start' }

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
    picking.value = props.modelValue.start && !props.modelValue.end ? 'end' : 'start'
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
        <MIcon name="date_range" :size="24" class="shrink-0" :class="isDisabled ? 'text-on-surface/38' : 'text-on-surface-variant'" />
        <span v-overflow-title v-if="displayValue" class="min-w-0 truncate flex-1" :class="isDisabled ? 'text-on-surface/38' : 'text-on-surface'">{{ displayValue }}</span>
        <span v-overflow-title v-else class="min-w-0 truncate flex-1" :class="isDisabled ? 'text-on-surface/38' : 'text-on-surface-variant'">{{ label || placeholder || localeStrings.selectRange }}</span>
        <MIcon
          v-if="modelValue.start || modelValue.end"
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
          class="fixed z-500 w-[360px] rounded-[28px] bg-surface-container-high p-4 shadow-elevation-3"
          :style="dropPos"
        >
          <p class="mb-2 text-center text-label-large text-on-surface-variant">
            {{ picking === 'start' ? (pickStartText ?? localeStrings.pickStart) : (pickEndText ?? localeStrings.pickEnd) }}
          </p>

          <div class="mb-3 flex h-10 items-center justify-between">
            <MMonthYearButton
              ref="yearToggle"
              :label="monthLabel"
              :expanded="yearPicker"
              :action="yearPicker ? localeStrings.dateSwitchToDay : localeStrings.dateSwitchToYear"
              @toggle="yearPicker = !yearPicker"
            />
            <div v-if="!yearPicker" class="flex">
              <MIconButton icon="chevron_left" :label="prevMonthLabel ?? localeStrings.previousMonth" :size="36" @click="prevMonth" />
              <MIconButton icon="chevron_right" :label="nextMonthLabel ?? localeStrings.nextMonth" :size="36" @click="nextMonth" />
            </div>
          </div>

          <div class="relative">
            <div class="mb-1 grid grid-cols-7 gap-0.5 text-center">
              <span v-for="wd in WEEKDAYS" :key="wd" class="py-1 text-body-large font-medium text-on-surface">{{ wd }}</span>
            </div>

            <div class="grid grid-cols-7 gap-0.5">
              <button
                v-for="(day, i) in calendarDays"
                :key="i"
                type="button"
                class="flex h-10 w-full items-center justify-center text-body-medium transition-colors duration-100"
                :class="[
                  day.disabled
                    ? 'cursor-not-allowed text-on-surface/25 rounded-full'
                    : day.iso === modelValue.start || day.iso === modelValue.end
                      ? 'bg-primary text-on-primary rounded-full'
                      : isInRange(day.iso)
                        ? 'bg-primary/12 text-on-surface cursor-pointer'
                        : day.iso === todayIso
                          ? 'border border-primary text-primary rounded-full cursor-pointer hover:bg-primary/8'
                          : day.current
                            ? 'cursor-pointer text-on-surface rounded-full hover:bg-on-surface/8'
                            : 'cursor-pointer text-on-surface-variant/50 rounded-full hover:bg-on-surface/4',
                ]"
                :disabled="day.disabled"
                @mouseenter="picking === 'end' && (hovered = day.iso)"
                @click="selectDay(day)"
              >
                {{ day.date }}
              </button>
            </div>

            <!-- Year grid, over the days and as tall as them -->
            <MYearGrid
              :open="yearPicker"
              :years="years"
              :view-year="viewDate.getFullYear()"
              :locale="resolvedLocale"
              :label="localeStrings.dateSwitchToYear"
              @pick="pickYear"
            />
          </div>
        </div>
      </Transition>
    </MPortal>
  </div>
</template>
