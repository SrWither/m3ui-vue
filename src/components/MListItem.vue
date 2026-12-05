<script setup lang="ts">
/**
 * A row of an MList: headline with optional overline, supporting text, a leading icon, avatar or image, and
 * trailing text, icon, checkbox or switch. It can be a link, be clickable or expand to show nested items.
 *
 * @slot leading Custom leading element, replacing the icon/avatar/image/icon-container
 * @slot overline Custom overline content, replacing the overline prop
 * @slot default Custom content replacing the title/subtitle/description text block
 * @slot children Nested content revealed when expandable is set and the item is expanded
 * @slot trailing Custom trailing element, replacing the icon/text/switch/checkbox. On an expandable item it sits
 *   before the expand icon, and its controls (a switch, a button) don't open or close the item
 * @event click Fires on any click, including on an expandable item (right before it toggles)
 * @event update:trailingValue Fires when a trailing switch/checkbox is toggled (trailing='switch' | 'checkbox')
 * @event update:expanded Fires when an expandable item is toggled open/closed
 */
import { vRipple } from '../directives/vRipple'
import { computed, getCurrentInstance, h, inject, ref, useId, watch, type FunctionalComponent } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import type { ComputedRef } from 'vue'
import MIcon from './MIcon.vue'
import MAvatar from './MAvatar.vue'
import MCheckbox from './MCheckbox.vue'
import MSwitch from './MSwitch.vue'
import { useSpring } from '../composables/_useSpring'

export type ListItemLeading = 'icon' | 'avatar' | 'checkbox' | 'radio' | 'image' | 'icon-container'
export type ListItemTrailing = 'icon' | 'text' | 'switch' | 'checkbox'

const props = withDefaults(
  defineProps<{
    /** Primary text (headline) */
    title?: string
    /** Small label above the title */
    overline?: string
    /** Secondary text (line 2) */
    subtitle?: string
    /** Tertiary text (line 3) */
    description?: string
    /** Number of text lines — auto-detected from which text props/parent MList lines are set when omitted */
    lines?: 1 | 2 | 3
    /** Leading Material Symbol icon */
    icon?: string
    /**
     * Leading element type — auto-resolves to 'icon'/'avatar'/'image' from icon/avatarName/image when omitted
     */
    leading?: ListItemLeading
    /** Name for the avatar (when leading='avatar') */
    avatarName?: string
    /** Photo for the avatar (when leading='avatar'); the initials of `avatarName` show while it's missing or broken */
    avatarSrc?: string
    /** Image URL (when leading='image') */
    image?: string
    /** Icon container background color (when leading='icon-container') */
    iconContainerColor?: 'primary' | 'secondary' | 'tertiary' | 'error' | 'success' | 'warning' | 'info'
    /** Trailing icon name */
    trailingIcon?: string
    /** Trailing text label */
    trailingText?: string
    /** Trailing element type — auto-resolves from trailingIcon/trailingText when omitted */
    trailing?: ListItemTrailing
    /** Value for a trailing switch/checkbox (v-model:trailingValue) */
    trailingValue?: boolean
    /** Selection value — compared against the parent MList selected prop */
    value?: string | number
    /** Force the active/highlighted state regardless of parent list selection */
    active?: boolean
    /** Disabled state (38% opacity, blocks interaction) */
    disabled?: boolean
    /** Force interactive styling/behavior (auto-true when href, to, @click, selectable, or expandable apply) */
    clickable?: boolean
    /** Link URL — renders the item as an `<a>` */
    href?: string
    /** Vue Router destination — renders the item as a router-link */
    to?: string | object
    /** Show an expand/collapse chevron revealing the #children slot */
    expandable?: boolean
    /** Control the expanded state (v-model:expanded) — otherwise managed internally */
    expanded?: boolean
    /** Indent of the expanded #children: px, or any CSS length. Narrow it on small screens */
    indent?: number | string
  }>(),
  { active: false, disabled: false, expandable: false },
)

const emit = defineEmits<{
  click: [e: MouseEvent]
  'update:trailingValue': [value: boolean]
  'update:expanded': [value: boolean]
}>()

// Root attrs go on the row (the element that looks like the item), which is wrapped in an <li> for links and buttons
defineOptions({ inheritAttrs: false })
// `click` is a declared emit, so a listener for it never shows up in attrs: read it off the vnode
const instance = getCurrentInstance()
const hasClickListener = () => !!instance?.vnode.props?.onClick

const internalExpanded = ref(props.expanded ?? false)
watch(() => props.expanded, (v) => { if (v !== undefined) internalExpanded.value = v })
const isExpanded = computed(() => internalExpanded.value)

const list = inject<{
  segmentPosition: (el: Element | null | undefined) => 'single' | 'first' | 'middle' | 'last' | undefined
  dense: ComputedRef<boolean>
  nav: ComputedRef<boolean>
  segmented: ComputedRef<boolean>
  selectable: ComputedRef<boolean>
  selected: ComputedRef<string | number | null | undefined>
  dividers: ComputedRef<boolean | 'inset'>
  lines: ComputedRef<1 | 2 | 3 | undefined>
  select: (value: string | number) => void
  multiSelect?: ComputedRef<boolean>
  selecting?: ComputedRef<boolean>
  isChecked?: (value: string | number) => boolean
  toggle?: (value: string | number) => void
  enterSelection?: (value: string | number) => void
  register?: (el: Element, value: string | number) => void
  unregister?: (el: Element) => void
} | null>('m-list', null)

// Multi-selection (MList multi-select): a checkable item, whether it's checked, whether the list is selecting
const multi = computed(() => !!list?.multiSelect?.value && props.value != null && !props.href && !props.to && !props.expandable)
const isChecked = computed(() => multi.value && !!list?.isChecked?.(props.value!))
const selecting = computed(() => !!list?.selecting?.value)

const resolvedLines = computed(() => {
  if (props.lines) return props.lines
  if (list?.lines.value) return list.lines.value
  if (props.description || (props.overline && props.subtitle)) return 3
  if (props.subtitle || props.overline) return 2
  return 1
})

const isClickable = computed(() =>
  props.clickable || props.href || props.to || hasClickListener() || list?.selectable.value || props.expandable || multi.value,
)

// What the row is for assistive technology and the keyboard. In a selectable list, an option of its listbox
// (MList moves focus between them with the arrows); a link stays a link and a clickable row is a button, each
// inside an <li> since a list can only hold list items; anything else is a plain list item.
const isOption = computed(() => (!!list?.selectable.value || multi.value) && props.value != null && !props.href && !props.to && !props.expandable)
const isLink = computed(() => !!(props.href || props.to))
const isButton = computed(() => !isOption.value && !isLink.value && !props.expandable && (props.clickable || hasClickListener()))
const wrapped = computed(() => isLink.value || isButton.value)
const rowRole = computed(() => (isOption.value ? 'option' : isButton.value ? 'button' : isLink.value ? undefined : 'listitem'))
const rowTabindex = computed(() => {
  // A multi-select list is one Tab stop too: MList gives it to the first item, the arrows move it
  if (isOption.value && multi.value) return -1
  if (isOption.value) return isActive.value && !props.disabled ? 0 : -1
  if (isButton.value) return props.disabled ? -1 : 0
  return undefined
})
function onRowKeyDown(e: KeyboardEvent) {
  if (!isOption.value && !isButton.value) return
  if ((e.key !== 'Enter' && e.key !== ' ') || e.target !== e.currentTarget) return
  e.preventDefault()
  // Multi-select: Space checks (entering selection mode), Enter opens the item until the list is selecting
  if (multi.value && !props.disabled && (e.key === ' ' || selecting.value)) {
    if (selecting.value) list!.toggle!(props.value!)
    else list!.enterSelection!(props.value!)
    return
  }
  handleClick(e as unknown as MouseEvent)
}

const isActive = computed(() => {
  if (props.active) return true
  if (multi.value) return isChecked.value
  if (list?.selectable.value && props.value != null) return list.selected.value === props.value
  return false
})

const resolvedLeading = computed(() => {
  if (props.leading) return props.leading
  if (props.icon) return 'icon'
  if (props.avatarName || props.avatarSrc) return 'avatar'
  if (props.image) return 'image'
  return null
})

const resolvedTrailing = computed(() => {
  if (props.expandable) return 'expand'
  if (props.trailing) return props.trailing
  if (props.trailingIcon) return 'icon'
  if (props.trailingText) return 'text'
  return null
})

const iconContainerClasses: Record<string, string> = {
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary-container text-on-secondary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
  error: 'bg-error-container text-on-error-container',
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  info: 'bg-info-container text-on-info-container',
}

const isDense = computed(() => list?.dense.value ?? false)
const isNav = computed(() => list?.nav.value ?? false)
const isSegmented = computed(() => list?.segmented.value ?? false)
const hasDivider = computed(() => list?.dividers.value ?? false)

// ListTokens: ItemSelectedLabelTextColor/ItemSelectedLeadingIconColor/etc = OnSecondaryContainer
const activeTextClass = computed(() => (isActive.value ? 'text-on-secondary-container' : 'text-on-surface'))
const activeIconClass = computed(() => (isActive.value ? 'text-on-secondary-container' : 'text-on-surface-variant'))

// ListTokens: ItemOneLineContainerHeight/TwoLine/ThreeLine = 56/72/88dp; dense is a library
// extension with no spec token, so it keeps its own compact padding instead of this floor.
const minHeightClass = computed(() => {
  if (isDense.value) return ''
  return resolvedLines.value === 3 ? 'min-h-22' : resolvedLines.value === 2 ? 'min-h-18' : 'min-h-14'
})

const containerClasses = computed(() => [
  'mli-row relative flex w-full items-center gap-4 text-start',
  // Corner radius: a pill in nav lists, otherwise sprung by expressiveRadii below
  isSegmented.value ? 'bg-surface-container px-4' : isNav.value ? 'rounded-full px-4' : 'px-4',
  isDense.value
    ? 'py-1'
    : resolvedLines.value === 3 ? 'py-3' : 'py-2',
  minHeightClass.value,
  isClickable.value && !props.disabled && 'cursor-pointer',
  // ListTokens: ItemSelectedContainerColor = SecondaryContainer, applies to any selected list
  // item, not just nav/segmented contexts.
  isActive.value && 'bg-secondary-container text-on-secondary-container',
  props.disabled && 'opacity-[0.38] pointer-events-none',
])

// ── Expressive shape morph ──────────────────────────────────────────────────────────────────
// The current (non-deprecated) ListItem overloads morph the container's corners by interaction, with
// ListItemDefaults.shapes(): ListTokens.ItemContainerExpressiveShape CornerExtraSmall (4dp) at rest,
// ItemHovered… CornerMedium (8dp), ItemPressed/Focused/Selected… CornerLarge (16dp), priority
// pressed > selected > focused > hovered (shapeForInteraction). SegmentedListItem's segmentedShapes() swaps
// only the resting shape's outer corners for ListTokens.ContainerShape (CornerLarge) on the first and last
// item of a run; the interaction shapes stay the same. Animated with MotionSchemeKeyTokens.FastSpatial.
// Nav lists keep their pill (that's NavigationDrawerItem's shape, which doesn't morph).
const rootEl = ref<Element | ComponentPublicInstance | null>(null)
// The <li> around a link or button row (the list's child, for segment runs); other rows are the <li> themselves
const wrapperEl = ref<Element | null>(null)
const RowWrapper: FunctionalComponent = (_, { slots }) =>
  wrapped.value
    ? h('li', { role: 'listitem', ref: (e) => { wrapperEl.value = e as Element | null } }, slots.default?.())
    : slots.default?.()
const shapeEl = ref<HTMLElement | null>(null)
const el = (r: Element | ComponentPublicInstance | null) => (r && '$el' in r ? (r.$el as Element) : r)
const hovered = ref(false)
const pressed = ref(false)
const focused = ref(false)

const REST = 4
const HOVERED = 8
const LARGE = 16

const segmentPosition = computed(() => (isSegmented.value ? list?.segmentPosition(wrapped.value ? wrapperEl.value : el(rootEl.value)) : undefined))

const expressiveRadii = computed<number[]>(() => {
  if (isNav.value) return []
  const interactive = isClickable.value && !props.disabled
  const r = interactive && pressed.value ? LARGE
    : isActive.value ? LARGE
      : interactive && focused.value ? LARGE
        : interactive && hovered.value ? HOVERED
          : null
  if (r !== null) return [r, r, r, r]
  const pos = segmentPosition.value
  const top = pos === 'first' || pos === 'single' ? LARGE : REST
  const bottom = pos === 'last' || pos === 'single' ? LARGE : REST
  return [top, top, bottom, bottom]
})

const { snap } = useSpring(() => expressiveRadii.value, (v) => {
  const target = shapeEl.value ?? (el(rootEl.value) as HTMLElement | null)
  if (!target) return
  target.style.borderRadius = v.length ? v.map((n) => `${n}px`).join(' ') : ''
})
// A change of place in the list (or of list style) isn't an interaction: jump there
watch([segmentPosition, isNav], () => snap())

// A control inside the row (a button or switch in #trailing, a checkbox in #leading) has its own interaction
// surface, as in M3: hovering or pressing it leaves the row alone. The row's own built-in leading checkbox is
// part of the row (data-mli-part), so it still presses it.
const NESTED_CONTROL = 'button, a, input, select, textarea, label, [role="button"], [role="switch"], [role="checkbox"], [role="radio"], [role="link"], [tabindex]'
function onNestedControl(e: Event) {
  const row = e.currentTarget as Element
  const control = (e.target as Element | null)?.closest?.(NESTED_CONTROL)
  return !!control && control !== row && row.contains(control) && !control.closest('[data-mli-part]')
}

function onPointerMove(e: PointerEvent) { if (e.pointerType !== 'touch') hovered.value = !onNestedControl(e) }
function onPointerLeave() { hovered.value = false; pressed.value = false }
function onPointerDown(e: PointerEvent) { if (e.button === 0 && !onNestedControl(e)) pressed.value = true }
function onPointerUp() { pressed.value = false }

// The state layer (StateLayerTokens: hover 8%, focus and pressed 10% of the content color), drawn by JS so that pressing a nested
// control doesn't light up the row through CSS :active, which every ancestor of the pressed element matches
const stateLayerOpacity = computed(() => {
  if (!isClickable.value || props.disabled) return 0
  return pressed.value || focused.value ? 0.1 : hovered.value ? 0.08 : 0
})
const indentStyle = computed(() =>
  props.indent === undefined ? undefined : { paddingInlineStart: typeof props.indent === 'number' ? `${props.indent}px` : props.indent },
)
function onFocus(e: FocusEvent) { focused.value = (e.currentTarget as Element).matches(':focus-visible') }
function onBlur() { focused.value = false }

const tag = computed(() => {
  if (props.href) return 'a'
  if (props.to) return 'router-link'
  if (isButton.value) return 'div'
  return 'li'
})

const linkProps = computed(() => {
  if (props.href) return { href: props.href }
  if (props.to) return { to: props.to }
  return {}
})

// An expandable item's header is a button (the row stays the list item): reachable and operable from the
// keyboard, telling assistive technology whether its children are shown
const childrenId = useId()
function onHeaderKeyDown(e: KeyboardEvent) {
  if (e.key !== 'Enter' && e.key !== ' ') return
  if (e.target !== e.currentTarget) return
  e.preventDefault()
  handleClick(e as unknown as MouseEvent)
}

function toggleExpand(e: MouseEvent) {
  if (props.disabled) return
  internalExpanded.value = !internalExpanded.value
  emit('update:expanded', internalExpanded.value)
  emit('click', e)
}

function handleClick(e: MouseEvent) {
  if (props.disabled) return
  if (props.expandable) {
    // A switch or button in the header's #trailing works on its own
    if (onNestedControl(e)) return
    toggleExpand(e)
    return
  }
  if (multi.value) {
    // Selecting, a tap checks or unchecks; a tap on the leading avatar or icon starts selecting
    if (selecting.value) { list!.toggle!(props.value!); return }
    if ((e.target as Element | null)?.closest?.('[data-mli-leading]')) { list!.enterSelection!(props.value!); return }
  }
  if (list?.selectable.value && props.value != null) {
    list.select(props.value)
  }
  emit('click', e)
}

// MList finds its items (for a long press dragged across them) through these
watch([rootEl, () => props.value, multi], ([el, value, on], _, onCleanup) => {
  if (!el || value == null || !on || !list?.register) return
  const row = (el as HTMLElement)
  list.register(row, value)
  onCleanup(() => list.unregister?.(row))
}, { immediate: true, flush: 'post' })

function handleTrailingToggle() {
  emit('update:trailingValue', !props.trailingValue)
}
</script>

<template>
  <li v-if="expandable" ref="rootEl" v-bind="$attrs" role="listitem">
    <div
      ref="shapeEl"
      v-ripple="{ disabled }"
      role="button"
      :tabindex="disabled ? -1 : 0"
      :aria-expanded="isExpanded"
      :aria-controls="childrenId"
      :aria-disabled="disabled || undefined"
      class="focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary focus-visible:-outline-offset-3"
      :class="containerClasses"
      @click="handleClick"
      @keydown="onHeaderKeyDown"
      @focus="onFocus"
      @blur="onBlur"
      @pointerenter="onPointerMove"
      @pointermove="onPointerMove"
      @pointerleave="onPointerLeave"
      @pointerdown="onPointerDown"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    >
      <span
        class="mli-state-layer pointer-events-none absolute inset-0 rounded-[inherit]"
        :class="isActive ? 'bg-on-secondary-container' : 'bg-on-surface'"
        :style="{ opacity: stateLayerOpacity }"
        aria-hidden="true"
      />

      <!-- Leading -->
      <slot name="leading">
        <MIcon v-if="resolvedLeading === 'icon'" :name="icon!" :size="24" class="shrink-0" :class="activeIconClass" />
      </slot>

      <!-- Content -->
      <div class="min-w-0 flex-1">
        <slot name="overline">
          <p v-if="overline" class="truncate text-label-small" :class="activeIconClass">{{ overline }}</p>
        </slot>
        <slot>
          <p class="truncate text-body-large" :class="activeTextClass">{{ title }}</p>
          <p v-if="subtitle && resolvedLines >= 2" class="text-body-medium" :class="[activeIconClass, resolvedLines === 2 && 'truncate']">
            {{ subtitle }}
          </p>
        </slot>
      </div>

      <slot name="trailing" />

      <!-- Expand icon -->
      <MIcon
        :name="isExpanded ? 'expand_less' : 'expand_more'"
        :size="20"
        class="shrink-0"
        :class="activeIconClass"
      />
    </div>

    <!-- Children with collapse animation -->
    <Transition name="mli-expand">
      <div v-if="isExpanded" :id="childrenId" class="mli-expand-grid">
        <div class="mli-expand-body" :style="indentStyle">
          <slot name="children" />
        </div>
      </div>
    </Transition>
  </li>

  <RowWrapper v-else>
    <component
      :is="tag"
      v-ripple="isClickable ? { disabled } : false"
      :class="containerClasses"
      ref="rootEl"
      v-bind="{ ...linkProps, ...$attrs }"
      :role="rowRole"
      :tabindex="rowTabindex"
      :data-mli-value="multi ? '' : undefined"
      :aria-selected="isOption ? isActive : undefined"
      :aria-disabled="(isOption || isButton) && disabled ? 'true' : undefined"
      @click="handleClick"
      @keydown="onRowKeyDown"
      @pointerenter="onPointerMove"
      @pointermove="onPointerMove"
      @pointerleave="onPointerLeave"
      @pointerdown="onPointerDown"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @focus="onFocus"
      @blur="onBlur"
    >
      <span
        class="mli-state-layer pointer-events-none absolute inset-0 rounded-[inherit]"
        :class="isActive ? 'bg-on-secondary-container' : 'bg-on-surface'"
        :style="{ opacity: stateLayerOpacity }"
        aria-hidden="true"
      />

      <!-- Divider -->
      <div
        v-if="hasDivider"
        class="absolute top-0 end-0 h-px bg-outline-variant"
        :class="hasDivider === 'inset' ? 'start-16' : 'start-0'"
      />

      <!-- Leading. Checked in a multi-select list, an avatar/icon/image turns into a check (a tap on it starts selecting) -->
      <span
        v-if="multi && isChecked && resolvedLeading && resolvedLeading !== 'checkbox' && resolvedLeading !== 'radio' && !$slots.leading"
        data-mli-leading
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary"
      >
        <MIcon name="check" :size="24" />
      </span>
      <span v-else-if="multi" data-mli-leading class="contents">
        <slot name="leading" :checked="isChecked" :selecting="selecting">
          <MIcon v-if="resolvedLeading === 'icon'" :name="icon!" :size="24" class="shrink-0" :class="activeIconClass" />
          <div
            v-else-if="resolvedLeading === 'icon-container'"
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            :class="iconContainerClasses[iconContainerColor || 'primary']"
          >
            <MIcon :name="icon!" :size="24" />
          </div>
          <MAvatar v-else-if="resolvedLeading === 'avatar'" :name="avatarName" :src="avatarSrc" :size="40" class="shrink-0" />
          <img v-else-if="resolvedLeading === 'image'" :src="image" alt="" class="h-14 w-14 shrink-0 rounded-md object-cover">
          <MCheckbox v-else-if="resolvedLeading === 'checkbox'" :model-value="isChecked" class="shrink-0" data-mli-part />
        </slot>
      </span>
      <slot v-else name="leading" :checked="false" :selecting="false">
        <template v-if="resolvedLeading === 'icon'">
          <MIcon :name="icon!" :size="24" class="shrink-0" :class="activeIconClass" />
        </template>
        <template v-else-if="resolvedLeading === 'icon-container'">
          <div
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            :class="iconContainerClasses[iconContainerColor || 'primary']"
          >
            <MIcon :name="icon!" :size="24" />
          </div>
        </template>
        <template v-else-if="resolvedLeading === 'avatar'">
          <MAvatar :name="avatarName" :src="avatarSrc" :size="40" class="shrink-0" />
        </template>
        <template v-else-if="resolvedLeading === 'image'">
          <img :src="image" alt="" class="h-14 w-14 shrink-0 rounded-md object-cover">
        </template>
        <template v-else-if="resolvedLeading === 'checkbox'">
          <MCheckbox :model-value="isActive" class="shrink-0" data-mli-part />
        </template>
      </slot>

      <!-- Content -->
      <div class="min-w-0 flex-1">
        <slot name="overline">
          <p v-if="overline" class="truncate text-label-small" :class="activeIconClass">{{ overline }}</p>
        </slot>
        <slot>
          <p class="truncate text-body-large" :class="activeTextClass">{{ title }}</p>
          <p v-if="subtitle && resolvedLines >= 2" class="text-body-medium" :class="[activeIconClass, resolvedLines === 2 && 'truncate']">
            {{ subtitle }}
          </p>
          <p v-if="description && resolvedLines >= 3" class="line-clamp-2 text-body-small" :class="activeIconClass">
            {{ description }}
          </p>
        </slot>
      </div>

      <!-- Trailing -->
      <slot name="trailing">
        <template v-if="resolvedTrailing === 'icon'">
          <MIcon :name="trailingIcon!" :size="24" class="shrink-0" :class="activeIconClass" />
        </template>
        <template v-else-if="resolvedTrailing === 'text'">
          <span class="shrink-0 text-label-small" :class="activeIconClass">{{ trailingText }}</span>
        </template>
        <template v-else-if="resolvedTrailing === 'switch'">
          <MSwitch :model-value="!!trailingValue" @update:model-value="handleTrailingToggle" />
        </template>
        <template v-else-if="resolvedTrailing === 'checkbox'">
          <MCheckbox :model-value="!!trailingValue" @update:model-value="handleTrailingToggle" />
        </template>
      </slot>
    </component>
  </RowWrapper>
</template>

<style>
.mli-state-layer {
  transition: opacity 150ms;
}
.mli-expand-grid {
  display: grid;
  grid-template-rows: 1fr;
}
.mli-expand-body {
  min-height: 0;
  overflow: hidden;
  padding-inline-start: 2rem;
}

.mli-expand-enter-active {
  transition: grid-template-rows 300ms cubic-bezier(0.2, 0, 0, 1);
}
.mli-expand-enter-active > .mli-expand-body {
  transition: opacity 200ms 80ms cubic-bezier(0.2, 0, 0, 1);
}
.mli-expand-enter-from {
  grid-template-rows: 0fr;
}
.mli-expand-enter-from > .mli-expand-body {
  opacity: 0;
}

.mli-expand-leave-active {
  transition: grid-template-rows 250ms cubic-bezier(0.4, 0, 1, 1);
}
.mli-expand-leave-active > .mli-expand-body {
  transition: opacity 120ms cubic-bezier(0.4, 0, 1, 1);
}
.mli-expand-leave-to {
  grid-template-rows: 0fr;
}
.mli-expand-leave-to > .mli-expand-body {
  opacity: 0;
}
</style>
