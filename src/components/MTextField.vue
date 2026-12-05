<script setup lang="ts">
/**
 * The standard single- or multi-line text input, filled or outlined, with floating label.
 *
 * Your `class`, `style` and `data-*` go on the field's box; every other attribute (`id`, `inputmode`, `enterkeyhint`,
 * `maxlength`, `pattern`, `readonly`, `aria-*`, native listeners like `@keydown`) goes on the `<input>` (or
 * `<textarea>`).
 *
 * @slot trailing Custom trailing content (e.g. an icon button) — replaces the built-in clear button when
 *   present
 * @event update:modelValue Emitted on every keystroke — powers v-model
 * @event debounced Emitted debounce ms after the user stops typing (only when debounce > 0)
 * @event blur Emitted when the field loses focus (wire vee-validate's `handleBlur` / Vuelidate's `$touch` here)
 * @event focus Emitted when the field gains focus
 */
import { computed, ref, useId, useSlots } from "vue";
import MIcon from "./MIcon.vue";
import { useAutoGrow } from "../composables/useAutoGrow";
import { useFieldBg } from "../composables/useFieldBg";
import { useDebounce } from "../composables/useDebounce";
import { useLocale } from '../composables/useLocale'
import { useFieldValidation } from '../composables/_useFieldValidation'
import type { ValidateOn, ValidationRule } from '../composables/validation'
import { useSplitAttrs } from '../composables/_splitAttrs'
import { FIELD_PADDING_END, fieldLabelClasses, vOverflowTitle, type FieldEndInset } from '../composables/_fieldLayout'

defineOptions({ inheritAttrs: false })

const locale = useLocale()
const props = withDefaults(
  defineProps<{
    /** Bound value (v-model) */
    modelValue: string | number;
    /** Field label */
    label: string;
    /** Placeholder, shown while the field is focused and empty (the label sits above it then, as in M3) */
    placeholder?: string;
    /** HTML input type */
    type?: string;
    /** Visual style */
    variant?: "filled" | "outlined";
    /**
     * Puts the field in error state (red border and label). A string is also the message, so a validation
     * library's error plugs straight in: `:error="errors.email"`
     */
    error?: boolean | string;
    /** Error message shown below the field (only visible when error is true) */
    errorLabel?: string;
    /**
     * Validation rules: functions `(value, ctx) => true | 'message'` (may be async; see the built-in `required`,
     * `email`, `minLength`…) or a Standard Schema (zod, valibot…). Checked in order; the first failure is shown
     */
    rules?: ValidationRule | ValidationRule[];
    /** When the rules are checked and shown: on leaving the field (default; live after that), while typing, or only on submit (`MForm`) */
    validateOn?: ValidateOn;
    /** Wait this long (ms) after the value stops changing before re-checking (one request for an async rule, not one per key). Defaults to its `MForm`'s */
    validateDebounce?: number;
    /** Native `name`; also the key of this field in its `MForm`'s values, errors and schema */
    name?: string;
    /** Hint text shown below the field */
    hint?: string;
    /** Disables the field */
    disabled?: boolean;
    /** Marks as required — adds a red asterisk after the label; inside an `MForm` or with `rules`, also validates it */
    required?: boolean;
    /** Renders a textarea instead of an input */
    multiline?: boolean;
    /** Textarea rows (when multiline); with autoGrow, the fewest it shrinks to */
    rows?: number;
    /** Multiline only: grows with the text from `rows` up to `maxRows`, instead of a fixed height with a drag handle */
    autoGrow?: boolean;
    /** With autoGrow, the most rows it grows to before scrolling. Unset grows without limit */
    maxRows?: number;
    /** Passed through to the native autocomplete attribute */
    autocomplete?: string;
    /** Material Symbol shown before the input */
    leadingIcon?: string;
    /** Show a clear button when the field has a value */
    clearable?: boolean;
    /**
     * Overrides the auto-detected background color used to cut the floating label out of the outlined border
     */
    fieldBg?: string;
    /** Delay (ms) before firing the @debounced event. v-model always updates immediately */
    debounce?: number;
    /**
     * Height of a single-line field: `default` 56px (M3's), `comfortable` 48px, `compact` 40px, for dense forms,
     * toolbars and tables. M3 itself has only the 56px field; multiline fields ignore it
     */
    density?: "default" | "comfortable" | "compact";
  }>(),
  {
    type: "text",
    variant: "filled",
    rows: 3,
    clearable: false,
    debounce: 0,
    density: "default",
  },
);

const emit = defineEmits<{ "update:modelValue": [string]; debounced: [string]; blur: [FocusEvent]; focus: [FocusEvent] }>();

const { rootAttrs, inputAttrs, attrId } = useSplitAttrs();
const autoId = useId();
const id = computed(() => attrId() ?? autoId);
const slots = useSlots();

const fieldBgEl = ref<HTMLElement | null>(null);
const { resolvedFieldBg } = useFieldBg(fieldBgEl, () => props.fieldBg);

const { debounced: emitDebounced, cancel: cancelDebounce } = useDebounce((v: string) => emit("debounced", v), props.debounce)

const textareaEl = ref<HTMLTextAreaElement | null>(null);
const inputOnlyEl = ref<HTMLInputElement | null>(null);
const fieldEl = computed(() => textareaEl.value ?? inputOnlyEl.value);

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
  focus: () => fieldEl.value?.focus(),
  el: () => fieldEl.value,
  setValue: (v) => emit("update:modelValue", v as string),
});
const { hasError, message: errorMessage, messageId } = validation;
const isDisabled = validation.disabled;

function onBlur(event: FocusEvent) {
  validation.onBlur();
  emit("blur", event);
}
useAutoGrow(() => (props.multiline && props.autoGrow ? textareaEl.value : null), {
  minRows: () => props.rows,
  maxRows: () => props.maxRows,
  value: () => props.modelValue,
});

const showClear = computed(() => props.clearable && String(props.modelValue).length > 0 && !isDisabled.value)

// The label and the text both stop before a trailing button (the #trailing slot or the clear button)
const rightInset = computed<FieldEndInset>(() => (slots.trailing || props.clearable ? "end-12" : "end-4"));

const inputClasses = computed(() => {
  const pl = props.leadingIcon ? "ps-12" : "ps-4";
  const pr = FIELD_PADDING_END[rightInset.value];
  const dense = !props.multiline && props.density !== "default";
  const size = props.multiline
    ? (props.autoGrow ? "resize-none min-h-[56px]" : "resize-y min-h-[56px]")
    : props.density === "compact" ? "h-10" : props.density === "comfortable" ? "h-12" : "h-14";
  const base = [
    "peer block w-full text-body-large text-on-surface outline-none placeholder:text-transparent",
    props.placeholder ? "focus:placeholder:text-on-surface-variant" : "",
    "transition-[border-color,border-width] duration-150",
    "disabled:cursor-not-allowed disabled:text-on-surface/38",
    hasError.value ? "caret-error" : "caret-primary",
    size,
    pl,
    pr,
  ];

  if (props.variant === "outlined") {
    return [
      ...base,
      // A dense box is too short for 16px padding: the input centers its own line
      dense ? "rounded-xs border bg-transparent py-0" : "rounded-xs border bg-transparent py-4",
      hasError.value
        ? "border-error focus:border-2 focus:border-error"
        : "border-outline hover:border-on-surface focus:border-2 focus:border-primary",
      "disabled:border-on-surface/12",
    ].join(" ");
  }

  return [
    ...base,
    // Multiline: the label's 24px band is a transparent top border rather than padding, so text scrolled up is
    // clipped below the label (at the padding box) instead of running behind it; the background still fills it
    props.multiline
      ? "rounded-t-xs bg-surface-container-highest border-b border-t-24 border-t-transparent pb-2"
      : props.density === "compact"
        ? "rounded-t-xs bg-surface-container-highest border-b pt-4 pb-0"
        : props.density === "comfortable"
          ? "rounded-t-xs bg-surface-container-highest border-b pt-5 pb-1"
          : "rounded-t-xs bg-surface-container-highest border-b pt-6 pb-2",
    hasError.value
      ? "border-b-error focus:border-b-2 focus:border-b-error"
      : "border-b-on-surface-variant hover:border-b-on-surface focus:border-b-2 focus:border-b-primary",
    "disabled:border-b-on-surface/38 disabled:bg-[color-mix(in_srgb,var(--color-on-surface)_4%,var(--color-surface-container-highest))]",
  ].join(" ");
});

const labelClasses = computed(() =>
  fieldLabelClasses({
    variant: props.variant,
    leading: !!props.leadingIcon,
    right: rightInset.value,
    floated: 'peer',
    density: props.multiline ? 'default' : props.density,
    color: [
      hasError.value ? 'text-error peer-focus:text-error' : 'text-on-surface-variant peer-focus:text-primary',
      'peer-disabled:text-on-surface/38',
    ].join(' '),
  }),
);

// Ours (the message below the field) plus any the consumer passed
function describedBy() {
  return [errorMessage.value || props.hint ? messageId : '', inputAttrs()['aria-describedby']].filter(Boolean).join(' ') || undefined;
}

function onInput(event: Event) {
  const target = event.target as HTMLInputElement | HTMLTextAreaElement;
  emit("update:modelValue", target.value);
  if (props.debounce > 0) emitDebounced(target.value)
}

defineExpose({
  /** The `<input>` (or `<textarea>`) element */
  inputEl: fieldEl,
  /** Focuses the field */
  focus: (options?: FocusOptions) => fieldEl.value?.focus(options),
  /** Takes focus away from the field */
  blur: () => fieldEl.value?.blur(),
  /** Selects all its text */
  select: () => fieldEl.value?.select(),
  /** Checks its rules and shows the result; resolves to whether they pass */
  validate: validation.validate,
  /** Hides its validation error (until the next check) */
  resetValidation: validation.resetValidation,
  /** Selects part of its text (e.g. a file name without its extension) */
  setSelectionRange: (start: number, end: number, direction?: 'forward' | 'backward' | 'none') => fieldEl.value?.setSelectionRange(start, end, direction),
})
</script>

<template>
  <div class="flex flex-col gap-1" v-bind="rootAttrs()">
    <!--
      --field-bg: background behind the floating label in outlined mode, so it
      "cuts through" the border. Auto-detected from the nearest opaque ancestor
      (see resolveBg); overridable via the fieldBg prop; falls back to surface.
    -->
    <div
      ref="fieldBgEl"
      class="relative"
      :class="variant === 'outlined' ? 'mt-2' : ''"
      :style="variant === 'outlined' ? { '--field-bg': resolvedFieldBg } : undefined"
    >
      <div
        v-if="leadingIcon"
        class="pointer-events-none absolute start-3.5"
        :class="[
          multiline ? 'top-[55%] -translate-y-1/2' : density !== 'default' ? 'top-1/2 -translate-y-1/2' : variant === 'filled' ? 'top-4.5' : 'top-4',
          isDisabled ? 'text-on-surface/38' : 'text-on-surface-variant',
        ]"
      >
        <MIcon :name="leadingIcon" :size="24" />
      </div>

      <textarea
        v-if="multiline"
        ref="textareaEl"
        v-bind="inputAttrs()"
        :id="id"
        :value="String(modelValue)"
        :rows="rows"
        :name="name"
        :disabled="isDisabled"
        :required="required"
        :aria-invalid="hasError || undefined"
        :aria-describedby="describedBy()"
        :placeholder="placeholder || ' '"
        :class="inputClasses"
        @input="onInput"
        @blur="onBlur"
        @focus="emit('focus', $event)"
      />
      <input
        v-else
        ref="inputOnlyEl"
        v-bind="inputAttrs()"
        :id="id"
        :type="type"
        :value="modelValue"
        :name="name"
        :disabled="isDisabled"
        :required="required"
        :aria-invalid="hasError || undefined"
        :aria-describedby="describedBy()"
        :autocomplete="autocomplete"
        :placeholder="placeholder || ' '"
        :class="inputClasses"
        v-overflow-title
        @input="onInput"
        @blur="onBlur"
        @focus="emit('focus', $event)"
      />

      <label :for="id" :class="labelClasses">
        {{ label }}<span v-if="required" class="text-error">&nbsp;*</span>
      </label>

      <div v-if="$slots.trailing" class="absolute end-2 top-1/2 -translate-y-1/2">
        <slot name="trailing" />
      </div>
      <button
        :aria-label="locale.clear"
        v-else-if="showClear"
        type="button"
        class="absolute end-3 top-1/2 -translate-y-1/2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-on-surface/8 hover:text-on-surface"
        @click="cancelDebounce(); emit('update:modelValue', '')"
      >
        <MIcon name="close" :size="18" />
      </button>
    </div>

    <p v-if="errorMessage" :id="messageId" role="alert" class="px-4 text-body-small text-error">{{ errorMessage }}</p>
    <p v-else-if="hint" :id="messageId" class="px-4 text-body-small text-on-surface-variant">{{ hint }}</p>
  </div>
</template>
