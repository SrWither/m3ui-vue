<script setup lang="ts">
/**
 * A button that shows only an icon — four visual styles, the same 5-tier expressive sizing as MButton. Give it
 * `checked` (v-model:checked) and it becomes M3's icon toggle button.
 *
 * @event update:checked Emitted on click when `checked` is set — powers v-model:checked
 */
import { computed, ref } from 'vue'
import MIcon from './MIcon.vue'
import { vRipple } from '../directives/vRipple'
import { DEFAULT_EFFECTS, useSpring } from '../composables/_useSpring'

const props = withDefaults(
  defineProps<{
    /** Material Symbol icon name */
    icon: string
    /** Accessible label (its aria-label; no visible tooltip: wrap it in MTooltip for one) */
    label?: string
    /** Visual style */
    variant?: 'standard' | 'filled' | 'tonal' | 'outlined'
    /**
     * An M3 role or any CSS color (`#fff` over a photo, `rgb(0 0 0 / 0.3)` for a scrim-like filled button,
     * `currentColor` to follow the surrounding text). Standard and outlined use it for the icon; filled for the
     * container with white (or the role's on-color) on it; tonal for a 20% container with the color on it.
     * Disabled buttons and toggles keep their own colors
     */
    color?: 'primary' | 'secondary' | 'tertiary' | 'error' | (string & {})
    /**
     * Icon color over what the variant and `color` give: an M3 role (`on-surface`…) or any CSS color (`#000` on a
     * white filled button). Disabled buttons and toggles keep their own
     */
    contentColor?: string
    /**
     * Button shape — rounded (pill, always) or squared (corner radius scales with size: 12px xs/sm, 16px md,
     * 28px lg/xl)
     */
    shape?: 'rounded' | 'squared'
    /** M3's 5-tier icon button sizing (xs:32, sm:40, md:56, lg:96, xl:136), or a custom pixel value */
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number
    /**
     * M3 Expressive width option (IconButtonDefaults' IconButtonWidthOption): `narrow` and `wide` keep the height and
     * change only the width (sm: 32 / 40 / 52px). Ignored with a numeric size
     */
    width?: 'narrow' | 'default' | 'wide'
    /** Icon size in px. Default the size tier's (or 55% of a custom pixel `size`) */
    iconSize?: number
    /** Disables interaction */
    disabled?: boolean
    /** Vue Router destination — renders as RouterLink instead of button */
    to?: string | Record<string, any>
    /** Any CSS color for the press ripple; defaults to the button's content color */
    rippleColor?: string
    /**
     * Makes it a toggle button (v-model:checked): selected colors, a filled icon, and a shape that morphs when
     * pressed and when checked. Leave it unset for a plain icon button
     */
    checked?: boolean
    /** Icon shown while checked, when it differs from `icon` (e.g. 'pause' for 'play_arrow') */
    checkedIcon?: string
    /** Draw the icon filled (Material Symbols' FILL axis) without making it a toggle, e.g. media controls */
    iconFilled?: boolean
  }>(),
  {
    variant: 'standard',
    shape: 'rounded',
    size: 'sm',
    disabled: false,
    checked: undefined,
  },
)

const emit = defineEmits<{ 'update:checked': [boolean] }>()

const isToggle = computed(() => props.checked !== undefined)

const ROLES = ['primary', 'secondary', 'tertiary', 'error']
// Color-role names (`on-surface`…) read the theme's token; anything else is a CSS color
const ROLE = /^(on-)?(primary|secondary|tertiary|error|surface|surface-variant|inverse-surface|inverse-primary)(-container|-variant)?$/
const colorStyle = computed(() => {
  const base = paintStyle()
  const cc = props.contentColor
  if (!cc || props.disabled || isToggle.value) return base
  return { ...base, color: ROLE.test(cc) ? `var(--color-${cc})` : cc }
})
// `color` as inline styles over the variant's classes, so the default look stays class-only
function paintStyle() {
  const c = props.color
  if (!c || props.disabled || isToggle.value) return undefined
  const role = ROLES.includes(c)
  const main = role ? `var(--color-${c})` : c
  switch (props.variant) {
    case 'filled':
      return { backgroundColor: main, color: role ? `var(--color-on-${c})` : '#fff' }
    case 'tonal':
      return role
        ? { backgroundColor: `var(--color-${c}-container)`, color: `var(--color-on-${c}-container)` }
        : { backgroundColor: `color-mix(in srgb, ${c} 20%, transparent)`, color: c }
    default:
      return { color: main }
  }
}
const tag = computed(() => props.to && !isToggle.value ? 'RouterLink' : 'button')

// Container height/width (square by default; the `width` prop's narrow/wide options are
// `widthMap` above, from `IconButtonDefaults.<tier>ContainerSize(widthOption)`) and icon size
// per M3's 5-tier `{XSmall,Small,Medium,Large,XLarge}IconButtonTokens.kt`. `squareRadius`
// matches each tier's own `ContainerShapeSquare` (12px xs/sm, 16px md, 28px lg/xl) — same
// pattern as MButton's size tiers.
// Toggle radii (px) from the same token files: `square` is ContainerShapeSquare, `pressed`
// PressedContainerShape, `checkedRound` SelectedContainerShapeRound (a round button squares off when
// checked); SelectedContainerShapeSquare is CornerFull (a square one turns round), i.e. px / 2.
// Widths of the narrow and wide options: icon size + twice each tier's Narrow/WideLeadingSpace
// (IconButton{XSmall…XLarge}Tokens: xs 4/10dp, sm 4/14, md 12/24, lg 16/48, xl 32/72)
const widthMap = {
  xs: { narrow: 28, wide: 40 },
  sm: { narrow: 32, wide: 52 },
  md: { narrow: 48, wide: 72 },
  lg: { narrow: 64, wide: 128 },
  xl: { narrow: 104, wide: 184 },
}
const containerWidth = computed(() => {
  if (typeof props.size === 'number' || !props.width || props.width === 'default') return resolved.value.px
  return (widthMap[props.size] ?? widthMap.sm)[props.width]
})

const sizeMap = {
  xs: { px: 32, icon: 20, squareRadius: 'rounded-md', square: 12, pressed: 8, checkedRound: 12 },
  sm: { px: 40, icon: 24, squareRadius: 'rounded-md', square: 12, pressed: 8, checkedRound: 12 },
  md: { px: 56, icon: 24, squareRadius: 'rounded-lg', square: 16, pressed: 12, checkedRound: 16 },
  lg: { px: 96, icon: 32, squareRadius: 'rounded-xl', square: 28, pressed: 16, checkedRound: 28 },
  xl: { px: 136, icon: 40, squareRadius: 'rounded-xl', square: 28, pressed: 16, checkedRound: 28 },
}

const resolved = computed(() => {
  if (typeof props.size === 'number') {
    return { px: props.size, icon: Math.round(props.size * 0.55), squareRadius: 'rounded-md', square: 12, pressed: 8, checkedRound: 12 }
  }
  return sizeMap[props.size] ?? sizeMap.sm
})

// Icon toggle shape morph (IconButton.kt's shapeByInteraction: pressed, else checked, else the resting
// shape), on the DefaultEffects spring the source picks so it doesn't bounce. Plain icon buttons keep
// a static shape, like Compose's non-`shapes` overloads.
const rootEl = ref<unknown>(null)
const pressed = ref(false)

function targetRadius() {
  const r = resolved.value
  const full = r.px / 2
  if (pressed.value) return r.pressed
  if (props.checked) return props.shape === 'squared' ? full : r.checkedRound
  return props.shape === 'squared' ? r.square : full
}

useSpring(
  () => (isToggle.value ? [targetRadius()] : []),
  (v) => {
    // A RouterLink root (plain button with `to`) is a component instance, not an element
    if (rootEl.value instanceof HTMLElement) rootEl.value.style.borderRadius = v.length ? `${v[0]}px` : ''
  },
  DEFAULT_EFFECTS,
)

function onPointerDown() {
  if (isToggle.value && !props.disabled) pressed.value = true
}
function onPointerUp() {
  pressed.value = false
}

function onClick() {
  if (isToggle.value && !props.disabled) emit('update:checked', !props.checked)
}

/*
 * State layer via a `before:` overlay (same technique MButton uses) rather than a direct
 * `hover:bg-*`/`active:bg-*` utility: a solid `bg-primary`/`bg-secondary-container`
 * container can't also swap to a translucent hover background without just replacing the
 * color outright, so hover/press need a separate semi-transparent layer painted on top,
 * tinted with the button's own content color (`before:bg-current`) — matches real M3's
 * per-variant Hovered/PressedColor tokens, which are all just the content color at a fixed
 * opacity (8% hover, 10% focus and press), the same universal state-layer pattern across every variant.
 */
// M3's minimum touch target (minimumInteractiveComponentSize, 48dp): on a touch screen (pointer: coarse) an invisible
// box centered on the button, so the 32px and 40px sizes still take a 48px tap. Not with a mouse: there it would only
// widen the hover and overlap neighbors in dense toolbars. Needs the button not to clip (no overflow-hidden): the state layer
// rounds itself instead, and the ripple clips in its own layer.
const base =
  'relative inline-flex shrink-0 items-center justify-center transition-colors duration-150 cursor-pointer ' +
  "pointer-coarse:after:content-[''] pointer-coarse:after:absolute pointer-coarse:after:left-1/2 pointer-coarse:after:top-1/2 pointer-coarse:after:-translate-x-1/2 pointer-coarse:after:-translate-y-1/2 pointer-coarse:after:size-full pointer-coarse:after:min-h-12 pointer-coarse:after:min-w-12 " +
  'disabled:cursor-not-allowed disabled:text-on-surface/38 ' +
  "before:content-[''] before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] " +
  'before:bg-current before:opacity-0 before:transition-opacity before:duration-150 ' +
  'enabled:hover:before:opacity-[0.08] enabled:focus-visible:before:opacity-[0.1] enabled:active:before:opacity-[0.1]'

// M3 disabled container opacity is 10% on-surface (DisabledContainerOpacity, Filled/Tonal
// only — Outlined has no container). Outlined's border needs no separate disabled class:
// it's `border-current` (see `variantClasses`), so it dims automatically along with the
// `disabled:text-on-surface/38` in `base` above, exactly like the real `outlinedIconButtonBorder`
// (which literally reuses `LocalContentColor` at the same disabled opacity as the icon).
const disabledContainerClasses = computed(() => {
  if (props.variant === 'outlined' && props.checked) return 'disabled:bg-on-surface/10'
  switch (props.variant) {
    case 'filled':
    case 'tonal':
      return 'disabled:bg-on-surface/10'
    default:
      return ''
  }
})

const shapeClass = computed(() => props.shape === 'squared' ? resolved.value.squareRadius : 'rounded-full')


// Toggle colors: the Selected*/Unselected* tokens of each variant's *IconButtonTokens. Unchecked
// filled/tonal differ from the plain button's colors, so the checked state stands out.
const toggleClasses = computed(() => {
  const on = props.checked
  switch (props.variant) {
    case 'filled':
      return on ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant'
    case 'tonal':
      return on ? 'bg-secondary text-on-secondary' : 'bg-secondary-container text-on-secondary-container'
    case 'outlined':
      // outlinedIconToggleButtonBorder: no border once checked
      return on ? 'bg-inverse-surface text-inverse-on-surface' : 'border border-current text-on-surface-variant'
    default:
      return on ? 'text-primary' : 'text-on-surface-variant'
  }
})

const variantClasses = computed(() => {
  if (isToggle.value) return toggleClasses.value
  switch (props.variant) {
    case 'filled':
      // Real IconButton.kt has no elevation tokens at all for any variant — flat, unlike Button
      return 'bg-primary text-on-primary'
    case 'tonal':
      return 'bg-secondary-container text-on-secondary-container'
    case 'outlined':
      // OutlinedIconButtonTokens' default (non-"vibrant") border tracks LocalContentColor,
      // i.e. the same on-surface-variant used for the icon itself — not a fixed outline token
      return 'border border-current text-on-surface-variant'
    default:
      return 'text-on-surface-variant'
  }
})
</script>

<template>
  <component
    :is="tag"
    ref="rootEl"
    :to="tag === 'RouterLink' ? to : undefined"
    :type="tag === 'RouterLink' ? undefined : 'button'"
    :aria-label="label || undefined"
    :aria-pressed="isToggle ? checked : undefined"
    :disabled="disabled"
    :class="[base, shapeClass, variantClasses, disabledContainerClasses]"
    :style="[{ width: `${containerWidth}px`, height: `${resolved.px}px` }, colorStyle]"
    v-ripple="{ disabled, color: rippleColor }"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
    @pointerleave="onPointerUp"
    @pointercancel="onPointerUp"
    @click="onClick"
  >
    <MIcon :name="checked && checkedIcon ? checkedIcon : icon" :size="iconSize ?? resolved.icon" :filled="!!checked || iconFilled" />
  </component>
</template>
