<script setup lang="ts">
/**
 * A toggle switch with an optional label, 4 semantic colors, and both M3 icon variants. Click it, or drag the
 * thumb across: on release it settles to the side it's closer to (or the side it was flung toward).
 *
 * Your `class`, `style` and `data-*` go on the root `<label>`; every other attribute (`id`, `name`, `aria-*`, native
 * listeners) goes on the native `<input>`.
 *
 * @event update:modelValue Emitted with the new on/off state.
 * @event blur Emitted when the switch loses focus
 */
import { computed, ref } from 'vue'
import { useSplitAttrs } from '../composables/_splitAttrs'
import { isRtl } from '../composables/_rtl'
import { vRipple } from '../directives/vRipple'
import MIcon from './MIcon.vue'
import { useFieldValidation } from '../composables/_useFieldValidation'
import type { ValidateOn, ValidationRule } from '../composables/validation'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** Toggle state (v-model) */
    modelValue: boolean
    /** Disables the switch */
    disabled?: boolean
    /** Label text */
    label?: string
    /** Supporting text under the label (M3 list-style two-line control); screen readers read it as the description */
    description?: string
    /** Track/thumb color when on */
    color?: 'primary' | 'secondary' | 'tertiary' | 'error'
    /** Shows a check icon in the thumb while on. Set to `false` for M3's plain switch without an icon. */
    // M3 officially has two Switch variants: with a check icon inside the thumb (the
    // `thumbContent` slot filled), and without (Compose's actual default — `thumbContent`
    // defaults to `null`). Defaults to `true` here to keep this component's existing look;
    // pass `false` for the plain/no-icon variant.
    icon?: boolean
    /** Error state. A string is also the message */
    error?: boolean | string
    /** Error message shown when `error` is true */
    errorLabel?: string
    /** Must be on, inside an `MForm` or with `rules` */
    required?: boolean
    /** Validation rules (functions or a Standard Schema); see `MForm` */
    rules?: ValidationRule | ValidationRule[]
    /** When the rules are checked and shown: on leaving it (default), on change, or only on submit */
    validateOn?: ValidateOn
    /** Wait this long (ms) after the value stops changing before re-checking (one request for an async rule, not one per key). Defaults to its `MForm`'s */
    validateDebounce?: number
    /** The key of this field in its `MForm` */
    name?: string
  }>(),
  { disabled: false, color: 'primary', icon: true },
)

const emit = defineEmits<{ 'update:modelValue': [boolean]; blur: [FocusEvent] }>()

// A native checkbox toggles only with Space; a switch also takes Enter (WAI-ARIA's switch pattern allows it, and
// it's what people try). Held keys don't repeat it, and the Enter doesn't go on to submit a form
function onEnter(e: KeyboardEvent) {
  e.preventDefault()
  if (e.repeat || isDisabled.value) return
  emit('update:modelValue', !props.modelValue)
}

const inputEl = ref<HTMLInputElement | null>(null)
// The press ripple's layer: the 40dp circle that follows the thumb (Compose: an unbounded ripple, radius 20dp)
const rippleEl = ref<HTMLElement | null>(null)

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
  focus: () => { inputEl.value?.focus() },
  el: () => inputEl.value,
  setValue: (v) => emit('update:modelValue', v as boolean),
})
/** Its own `disabled` or its MForm's */
const isDisabled = validation.disabled
const { hasError, message: errorMessage, messageId } = validation
const descId = `${messageId}-desc`

const { rootAttrs, inputAttrs, attrId } = useSplitAttrs()
// Ours (the error message) plus any the consumer passed
function describedBy() {
  return [props.description ? descId : '', errorMessage.value ? messageId : '', inputAttrs()['aria-describedby']].filter(Boolean).join(' ') || undefined
}

// Same 4 named colors as MRadio/MCheckbox's color prop.
const trackClasses: Record<string, string> = {
  primary: 'border-primary bg-primary',
  secondary: 'border-secondary bg-secondary',
  tertiary: 'border-tertiary bg-tertiary',
  error: 'border-error bg-error',
}
// Selected handle: resting = on-{color} (OnPrimary etc.), hover/focus/press = {color}-container
// (SwitchTokens.Selected{Hover,Focus,Pressed}HandleColor = PrimaryContainer, NOT OnPrimary —
// the handle itself recolors on interaction, distinct from the track staying put).
const thumbClasses: Record<string, string> = {
  primary: 'bg-on-primary group-hover:bg-primary-container group-active:bg-primary-container peer-focus-visible:bg-primary-container',
  secondary: 'bg-on-secondary group-hover:bg-secondary-container group-active:bg-secondary-container peer-focus-visible:bg-secondary-container',
  tertiary: 'bg-on-tertiary group-hover:bg-tertiary-container group-active:bg-tertiary-container peer-focus-visible:bg-tertiary-container',
  error: 'bg-on-error group-hover:bg-error-container group-active:bg-error-container peer-focus-visible:bg-error-container',
}
// Unselected handle: resting = outline, hover/focus/press = on-surface-variant — a fixed
// color regardless of the `color` prop, since the unselected state never carries it.
const unselectedThumbClasses =
  'bg-outline group-hover:bg-on-surface-variant group-active:bg-on-surface-variant peer-focus-visible:bg-on-surface-variant'

// Icon-on-handle color is a DIFFERENT role from the handle's own fill (SelectedIconColor =
// OnPrimaryContainer, not OnPrimary) — it needs to read against whatever the handle is
// currently showing (on-primary at rest, primary-container on hover/press), and
// on-primary-container works against both.
const iconClasses: Record<string, string> = {
  primary: 'text-on-primary-container',
  secondary: 'text-on-secondary-container',
  tertiary: 'text-on-tertiary-container',
  error: 'text-on-error-container',
}

// State layer + focus ring tint, same idea as the handle color map above but for the
// larger 40px circle that trails the thumb (see stateLayerStyle below) rather than the
// handle itself — reuses the selected color's own base tone (bg-primary etc.), not the
// container variant, matching StateLayerShape's plain-color state-layer convention used
// for MCheckbox/MChip/MRadio elsewhere in this library.
const stateLayerBg: Record<string, string> = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  tertiary: 'bg-tertiary',
  error: 'bg-error',
}

// Real handle grows from 24dp (selected) / 16dp (unselected) to a shared 28dp while
// pressed (SwitchTokens.Pressed{Handle}Width/Height) — via `scale()` on the same fixed-size
// box the 16dp unselected state already uses `scale(0.667)` for, not by changing width/
// height directly (which would fight the JS-computed inline `transform` below on
// specificity, the same class-vs-inline-style trap already hit once this session).
// Needs real pointerdown/up tracking (not a CSS `active:` utility) because that transform
// is computed in JS, not a plain class, so CSS pseudo-classes can't reach into it.
const isPressed = ref(false)
function onPointerDown() {
  if (!isDisabled.value) isPressed.value = true
}
function onPointerEnd() {
  if (dragOffset.value === null) isPressed.value = false
}

// Thumb drag (Switch.kt since Nov 2026: anchoredDraggable between the two ends, startDragImmediately = false,
// reversed right to left, thumb at its 28dp pressed size while dragged). On release it settles by
// AnchoredDraggableDefaults: flung faster than 125dp/s it goes that way, else to the closer end.
const TRAVEL = 18
const TOUCH_SLOP = 8
const FLING_VELOCITY = 125
const dragOffset = ref<number | null>(null)
let drag: { id: number; x: number; from: number; dir: number; last: { t: number; x: number }[] } | null = null
let swallowClick = false

function onTrackPointerDown(e: PointerEvent) {
  if (isDisabled.value || e.button !== 0) return
  drag = { id: e.pointerId, x: e.clientX, from: props.modelValue ? TRAVEL : 0, dir: isRtl(e.currentTarget as Element) ? -1 : 1, last: [] }
}
function onTrackPointerMove(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return
  const dx = (e.clientX - drag.x) * drag.dir
  const offset = Math.min(TRAVEL, Math.max(0, drag.from + dx))
  // Velocity counts every move, the ones inside the slop too
  drag.last.push({ t: e.timeStamp, x: offset })
  if (drag.last.length > 6) drag.last.shift()
  if (dragOffset.value === null) {
    if (Math.abs(dx) < TOUCH_SLOP) return
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    isPressed.value = true
  }
  dragOffset.value = offset
}
function onTrackPointerUp(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return
  const offset = dragOffset.value
  const samples = drag.last.filter((s) => e.timeStamp - s.t <= 100)
  drag = null
  if (offset === null) return // a plain click: the label toggles it
  const first = samples[0]
  const lastS = samples[samples.length - 1]
  const velocity = first && lastS && lastS.t > first.t ? ((lastS.x - first.x) / (lastS.t - first.t)) * 1000 : 0
  const next = velocity >= FLING_VELOCITY ? true : velocity <= -FLING_VELOCITY ? false : offset >= TRAVEL / 2
  dragOffset.value = null
  isPressed.value = false
  // The click that follows this pointerup would toggle it again
  swallowClick = true
  setTimeout(() => { swallowClick = false }, 0)
  if (next !== props.modelValue) emit('update:modelValue', next)
}
function onTrackPointerCancel() {
  drag = null
  dragOffset.value = null
  isPressed.value = false
}
function onClickCapture(e: MouseEvent) {
  if (!swallowClick) return
  swallowClick = false
  e.preventDefault()
  e.stopPropagation()
}

const thumbX = computed(() => dragOffset.value ?? (props.modelValue ? TRAVEL : 0))
// While dragged the thumb follows the finger with no transition; let go, it eases from there
const thumbTransition = (on: boolean) =>
  dragOffset.value !== null
    ? 'background-color 280ms ease'
    : on
      ? 'transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1), background-color 280ms ease'
      : 'transform 240ms cubic-bezier(0.2, 0, 0, 1), background-color 240ms ease'

const thumbScale = computed(() => {
  if (isPressed.value) return 28 / 24
  return props.modelValue ? 1 : 16 / 24
})

// All thumb transforms live here so each direction can use its own easing curve.
// translateY(-50%) vertically centres the thumb in the 32px track.
// ON  → spring cubic-bezier: overshoots ~2px then settles → satisfying "click"
// OFF → M3 standard decelerate: clean snap back, no undershoot
const thumbStyle = computed(() => ({
  transform: `translateY(-50%) translateX(calc(${thumbX.value}px * var(--m3-dir, 1))) scale(${thumbScale.value})`,
  transition: thumbTransition(props.modelValue),
}))

// StateLayerSize/StateLayerShape = 40dp circle, CornerFull — positioned to trail the
// thumb's own translateX so it's centered on the thumb at both ends of the track, not a
// static overlay covering the whole switch the way MCheckbox/MRadio's does (those don't
// have a moving part). Base offset -4px accounts for the 40px circle being 8px taller/wider
// than the 32px track and 24px thumb it's centered on.
const stateLayerStyle = computed(() => ({
  transform: `translateX(calc(${thumbX.value}px * var(--m3-dir, 1)))`,
  transition: dragOffset.value !== null ? 'none' : props.modelValue
    ? 'transform 320ms cubic-bezier(0.34, 1.56, 0.64, 1)'
    : 'transform 240ms cubic-bezier(0.2, 0, 0, 1)',
}))

defineExpose({
  /** Checks its rules and shows the result; resolves to whether they pass */
  validate: validation.validate,
  /** Hides its validation error (until the next check) */
  resetValidation: validation.resetValidation,
})
</script>

<template>
  <label v-bind="rootAttrs()"
    v-ripple="{ disabled: isDisabled, layer: () => rippleEl, centered: true }"
    class="group inline-flex gap-3 select-none"
    :class="[isDisabled ? 'cursor-not-allowed opacity-[0.38]' : 'cursor-pointer', errorMessage || description ? 'items-start' : 'items-center']"
    @pointerdown="onPointerDown"
    @pointerup="onPointerEnd"
    @pointerleave="onPointerEnd"
    @pointercancel="onPointerEnd"
    @click.capture="onClickCapture"
  >
    <span class="relative -my-2 inline-flex h-12 shrink-0 items-center">
      <span
        class="relative inline-flex h-8 w-[52px] touch-pan-y items-center rounded-full border-2 transition-colors duration-200"
        :class="modelValue ? trackClasses[color] : 'border-outline bg-surface-container-highest'"
        @pointerdown="onTrackPointerDown"
        @pointermove="onTrackPointerMove"
        @pointerup="onTrackPointerUp"
        @pointercancel="onTrackPointerCancel"
      >
        <input
        v-bind="inputAttrs()"
          type="checkbox"
          class="peer sr-only"
          :checked="modelValue"
          :disabled="isDisabled"
          ref="inputEl"
          role="switch"
          :name="name"
          :required="required"
          :aria-invalid="hasError || undefined"
          :aria-describedby="describedBy()"
          @change="emit('update:modelValue', !modelValue)"
          @keydown.enter="onEnter"
          @blur="validation.onBlur(); emit('blur', $event)"
        />

        <!-- Hover/press/focus state layer + focus ring, both tracking the thumb's position (see stateLayerStyle doc above) -->
        <span
          v-if="!isDisabled"
          class="pointer-events-none absolute top-1/2 -start-1 h-10 w-10 -translate-y-1/2 rounded-full opacity-0 transition-opacity duration-150 group-hover:opacity-[0.08] group-active:opacity-[0.1] peer-focus-visible:opacity-[0.1]"
          :class="modelValue ? stateLayerBg[color] : 'bg-on-surface-variant'"
          :style="stateLayerStyle"
        />
        <span
          v-if="!isDisabled"
          ref="rippleEl"
          aria-hidden="true"
          class="pointer-events-none absolute top-1/2 -start-1 h-10 w-10 -translate-y-1/2 rounded-full"
          :class="(modelValue ? stateLayerBg[color]! : 'bg-on-surface-variant').replace('bg-', 'text-')"
          :style="stateLayerStyle"
        />
        <span
          v-if="!isDisabled"
          class="pointer-events-none absolute top-1/2 -start-1 h-10 w-10 -translate-y-1/2 rounded-full peer-focus-visible:outline-3 peer-focus-visible:outline-solid peer-focus-visible:outline-secondary peer-focus-visible:-outline-offset-3"
          :style="stateLayerStyle"
        />

        <!-- Thumb: position + size animated via inline style (allows per-direction easing) -->
        <span
          class="absolute start-1 top-1/2 flex h-6 w-6 items-center justify-center rounded-full will-change-transform"
          :class="modelValue ? [thumbClasses[color], 'shadow-sm'] : unselectedThumbClasses"
          :style="thumbStyle"
        >
          <Transition
            enter-active-class="transition-opacity duration-150 delay-[120ms]"
            enter-from-class="opacity-0"
            enter-to-class="opacity-100"
            leave-active-class="transition-opacity duration-75"
            leave-from-class="opacity-100"
            leave-to-class="opacity-0"
          >
            <MIcon v-if="modelValue && icon" name="check" :size="14" :class="iconClasses[color]" />
          </Transition>
        </span>
      </span>
    </span>
    <span v-if="label || description || errorMessage" class="flex flex-col" :class="(errorMessage || description) && 'pt-1'">
      <span v-if="label" class="text-body-large text-on-surface">{{ label }}<span v-if="required" class="text-error">&nbsp;*</span></span>
      <span v-if="description" :id="descId" class="text-body-medium text-on-surface-variant">{{ description }}</span>
      <!-- M3's switch has no error state: only the message says so -->
      <span v-if="errorMessage" :id="messageId" role="alert" class="text-body-small text-error">{{ errorMessage }}</span>
    </span>
  </label>
</template>
