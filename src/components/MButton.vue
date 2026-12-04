<script setup lang="ts">
/**
 * The standard M3 button — five variants, five expressive size tiers, and either color.
 *
 * @slot default The button's label.
 */
import { inkFor, parseHex } from '../composables/_colorUtils'
import { computed } from 'vue'
import MSpinner from './MSpinner.vue'
import MIcon from './MIcon.vue'
import { vRipple } from '../directives/vRipple'

const NAMED_COLORS = ['primary', 'error'] as const
type NamedColor = (typeof NAMED_COLORS)[number]

const props = withDefaults(
  defineProps<{
    /** Visual style of the button */
    variant?: 'filled' | 'tonal' | 'outlined' | 'text' | 'elevated'
    /**
     * Named semantic color ('primary' | 'error') OR any CSS color string
     * ('red', '#e91e63', 'oklch(0.6 0.2 0)', …).
     * When a CSS color is passed, --color-primary is overridden for this button; its text is black or white by
     * contrast for a hex color, white for any other form (set `contentColor` to choose).
     */
    color?: string
    /** HTML button type */
    type?: 'button' | 'submit' | 'reset'
    /** Disables interaction */
    disabled?: boolean
    /** Shows a spinner and disables the button */
    loading?: boolean
    /** Material Symbol icon name shown next to the label */
    icon?: string
    /** Draw the icon filled (Material Symbols' FILL axis), e.g. a starred star or a play icon */
    iconFilled?: boolean
    /** Which side of the label the icon renders on */
    // Which side of the label `icon` renders on. Real M3 buttons support both via
    // `ButtonDefaults.contentPaddingFor(hasStartIcon/hasEndIcon)` — padding ends up identical
    // either way at every tier, so this only changes render order, not spacing.
    iconPos?: 'leading' | 'trailing'
    /**
     * M3's 5-tier expressive button sizing (xs: 32px, sm: 40px, md: 56px, lg: 96px, xl: 136px) — lg/xl are
     * meant for hero-style prominent buttons, not everyday UI
     */
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
    /**
     * Button shape — rounded (pill, always) or squared (corner radius scales with size: 12px xs/sm, 16px md,
     * 28px lg/xl)
     */
    shape?: 'rounded' | 'squared'
    /** Vue Router destination — renders as RouterLink instead of button */
    to?: string | Record<string, any>
    /** Any CSS color for the press ripple; defaults to the button's content color */
    rippleColor?: string
    /**
     * Label and icon color, over what the variant and `color` give: an M3 role (`on-surface` for a neutral text
     * button, `on-primary-container`…) or any CSS color (`#000` on a white filled button). Disabled buttons keep
     * their own
     */
    contentColor?: string
  }>(),
  {
    variant: 'filled',
    color: 'primary',
    type: 'button',
    disabled: false,
    loading: false,
    iconPos: 'leading',
    size: 'sm',
    shape: 'rounded',
  },
)

const tag = computed(() => props.to ? 'RouterLink' : 'button')

const isCustomColor = computed(
  () => !!props.color && !(NAMED_COLORS as readonly string[]).includes(props.color),
)

const customStyle = computed(() => {
  if (!isCustomColor.value) return undefined
  return {
    '--color-primary': props.color,
    // Black or white by contrast when the color is a hex literal; white otherwise (set contentColor to override)
    '--color-on-primary': parseHex(props.color!) ? inkFor(props.color!) : '#ffffff',
    // color-mix, not a hex alpha suffix: works with any CSS color (rgb(), a name, var(--x)…)
    '--color-primary-container': `color-mix(in srgb, ${props.color} 20%, transparent)`,
    '--color-on-primary-container': props.color,
    // The tonal variant draws with the secondary container: point it at the same tint, or a custom color never
    // reached tonal buttons at all
    '--color-secondary-container': `color-mix(in srgb, ${props.color} 20%, transparent)`,
    '--color-on-secondary-container': props.color,
  }
})

const isError = computed(() => props.color === 'error')

// Color-role names (`on-surface`, `secondary-container`…) read the theme's token; anything else is a CSS color
const ROLE = /^(on-)?(primary|secondary|tertiary|error|surface|surface-variant|inverse-surface|inverse-primary)(-container|-variant)?$/
const style = computed(() => {
  const c = props.contentColor
  if (!c || props.disabled || props.loading) return customStyle.value
  return { ...customStyle.value, color: ROLE.test(c) ? `var(--color-${c})` : c }
})

// M3's minimum touch target (minimumInteractiveComponentSize, 48dp): on a touch screen (pointer: coarse) an invisible
// box centered on the button, so the 32px and 40px sizes still take a 48px tap. Not with a mouse: there it would only
// widen the hover and overlap neighbors in dense toolbars. Needs the button not to clip (no overflow-hidden): the state layer
// rounds itself instead, and the ripple clips in its own layer.
const base =
  'relative inline-flex items-center justify-center font-medium ' +
  'whitespace-nowrap transition-[box-shadow,background-color,color] duration-150 select-none cursor-pointer ' +
  "pointer-coarse:after:content-[''] pointer-coarse:after:absolute pointer-coarse:after:left-1/2 pointer-coarse:after:top-1/2 pointer-coarse:after:-translate-x-1/2 pointer-coarse:after:-translate-y-1/2 pointer-coarse:after:size-full pointer-coarse:after:min-h-12 pointer-coarse:after:min-w-12 " +
  'disabled:cursor-not-allowed disabled:shadow-none disabled:text-on-surface/38 ' +
  "before:content-[''] before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] " +
  'before:bg-current before:opacity-0 before:transition-opacity before:duration-150 ' +
  'enabled:hover:before:opacity-[0.08] enabled:focus-visible:before:opacity-[0.1] enabled:active:before:opacity-[0.1]'

// M3 disabled tokens: container at 10% on-surface opacity (DisabledContainerOpacity, same
// across Filled/Tonal/Elevated), content/label always at 38% on-surface (handled in `base`
// above, applies to every variant including text/elevated which have no container). The
// outlined border uses the SAME color role as its enabled border (OutlineVariant, not
// on-surface) just dimmed to that 10% too — see `variantClasses`' outlined case below for
// why the enabled color is also outline-variant, not outline.
const disabledContainerClasses = computed(() => {
  switch (props.variant) {
    case 'filled':
    case 'tonal':
    case 'elevated':
      return 'disabled:bg-on-surface/10'
    case 'outlined':
      return isError.value ? 'disabled:border-error/10' : 'disabled:border-outline-variant/10'
    default:
      return ''
  }
})

/*
 * M3's newer 5-tier "expressive" button sizing (Button{XSmall,Small,Medium,Large,
 * XLarge}Tokens.kt + Button.kt's size-variant overloads — @ExperimentalMaterial3ExpressiveApi
 * in Compose, but this `size` prop is deliberately implementing exactly that system, same
 * as MFabMenu/MLoadingIndicator already do for other Expressive-only components). Content
 * padding is IDENTICAL whether or not an icon is present at every tier in the default
 * (non "precision pointer") mode — e.g. `IconMediumLeadingPadding = MediumLeadingPadding`
 * verbatim in the real source — so there's deliberately no separate icon-vs-no-icon padding
 * split here, unlike the old version of this file which had one (and got the values wrong
 * in both directions). `gap` between icon and label also varies by tier (IconLabelSpace),
 * not a flat value for every size.
 */
const sizeMap = {
  xs: { h: 'h-8', text: 'text-label-large', icon: 20, spinner: 16, gap: 'gap-1', px: 'px-3', pxText: 'px-2', squareRadius: 'rounded-md' },
  sm: { h: 'h-10', text: 'text-label-large', icon: 20, spinner: 16, gap: 'gap-2', px: 'px-4', pxText: 'px-3', squareRadius: 'rounded-md' },
  md: { h: 'h-14', text: 'text-title-medium', icon: 24, spinner: 18, gap: 'gap-2', px: 'px-6', pxText: 'px-3', squareRadius: 'rounded-lg' },
  lg: { h: 'h-24', text: 'text-headline-small', icon: 32, spinner: 26, gap: 'gap-3', px: 'px-12', pxText: 'px-4', squareRadius: 'rounded-xl' },
  xl: { h: 'h-[136px]', text: 'text-headline-large', icon: 40, spinner: 34, gap: 'gap-4', px: 'px-16', pxText: 'px-4', squareRadius: 'rounded-xl' },
}

const s = computed(() => sizeMap[props.size] ?? sizeMap.sm)
const sizeClasses = computed(() => `${s.value.h} ${s.value.text} ${s.value.gap}`)
const iconSize = computed(() => s.value.icon)
const spinnerSize = computed(() => s.value.spinner)

const px = computed(() => props.variant === 'text' ? s.value.pxText : s.value.px)

// Squared shape radius scales with size, matching each tier's own ContainerShapeSquare
// token (ButtonXSmallTokens/ButtonSmallTokens use CornerMedium=12px, ButtonMediumTokens
// CornerLarge=16px, ButtonLargeTokens/ButtonXLargeTokens CornerExtraLarge=28px) — the
// pill (ContainerShapeRound) is CornerFull at every tier, so that half doesn't vary.
const shapeClass = computed(() => props.shape === 'squared' ? s.value.squareRadius : 'rounded-full')

const variantClasses = computed(() => {
  const err = isError.value
  switch (props.variant) {
    case 'filled':
      return err
        ? 'bg-error text-on-error enabled:hover:shadow-elevation-1 enabled:active:shadow-none'
        : 'bg-primary text-on-primary enabled:hover:shadow-elevation-1 enabled:active:shadow-none'
    case 'tonal':
      return err
        ? 'bg-error-container text-on-error-container enabled:hover:shadow-elevation-1 enabled:active:shadow-none'
        : 'bg-secondary-container text-on-secondary-container enabled:hover:shadow-elevation-1 enabled:active:shadow-none'
    case 'elevated':
      return err
        ? 'bg-surface-container-low text-error shadow-elevation-1 enabled:hover:shadow-elevation-2'
        : 'bg-surface-container-low text-primary shadow-elevation-1 enabled:hover:shadow-elevation-2'
    case 'outlined':
      // OutlinedButtonTokens.OutlineColor = ColorSchemeKeyTokens.OutlineVariant, not Outline
      return err
        ? 'border border-error text-error'
        : 'border border-outline-variant text-primary'
    case 'text':
      return err
        ? 'text-error'
        : 'text-primary'
    default:
      return ''
  }
})
</script>

<template>
  <component
    :is="tag"
    :to="to || undefined"
    :type="to ? undefined : type"
    :disabled="disabled || loading"
    :class="[base, shapeClass, sizeClasses, px, variantClasses, disabledContainerClasses]"
    :style="style"
    v-ripple="{ disabled: disabled || loading, color: rippleColor }"
  >
    <template v-if="iconPos === 'leading'">
      <MSpinner v-if="loading" :size="spinnerSize" />
      <MIcon v-else-if="icon" :name="icon" :size="iconSize" :filled="iconFilled" />
    </template>
    <slot />
    <template v-if="iconPos === 'trailing'">
      <MSpinner v-if="loading" :size="spinnerSize" />
      <MIcon v-else-if="icon" :name="icon" :size="iconSize" :filled="iconFilled" />
    </template>
  </component>
</template>
