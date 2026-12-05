<script setup lang="ts">
/**
 * A trigger-based dropdown menu, composed with `MMenuItem` and `MMenuDivider`. Items support unlimited-depth
 * nested submenus via the `#children` slot.
 *
 * @slot trigger The element that opens the menu when clicked; `open` tells whether it's open.
 * @slot default The menu's items (MMenuItem, MMenuDivider or your own markup); `close()` closes the menu.
 */
import MPortal from './_MPortal.vue'
import { computed, inject, nextTick, onMounted, onUnmounted, provide, ref, useSlots, watch, type VNode } from 'vue'
import MIcon from './MIcon.vue'
import { splitMenuGroups, RenderNodes } from '../composables/_menuGroups'
import { useEscapeStack } from '../composables/_useEscapeStack'
import { useMenuNav } from '../composables/_useMenuNav'
import { POPUP_MARGIN, dropdownX } from '../composables/_popupPosition'
import { isRtl } from '../composables/_rtl'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /**
     * Which edge of the trigger the dropdown aligns to. `start`/`end` follow the reading direction (`end` is the
     * right edge, or the left one in a right-to-left page)
     */
    align?: 'start' | 'end' | 'left' | 'right'
    /**
     * How items with a `#children` slot behave.
     * `'flyout'` opens a hover-positioned side panel (desktop).
     * `'push'` replaces the panel's own content with the submenu and a
     * back header — no positioning math, works with touch. Useful for mobile.
     */
    submenuMode?: 'flyout' | 'push'
    /**
     * 'standard' is M3's baseline menu (4dp corners). 'expressive' is M3's rounder 'vertical menu' styling
     * (16dp corners) — combine with `<MMenuDivider gap />` to split the panel into independently-rounded groups
     * with a visible gap, instead of a plain divider line.
     */
    // `'standard'` is M3's baseline menu — square-ish 4dp corners
    // (`MenuTokens.ContainerShape`/`CornerExtraSmall`).
    // `'expressive'` is M3's rounder "vertical menu" styling — 16dp corners
    // (`SegmentedMenuTokens.ContainerShape`/`CornerLarge`). Combine with
    // `<MMenuDivider gap />` to split the panel into independently-rounded
    // groups with a visible gap between them, instead of a plain line.
    variant?: 'standard' | 'expressive'
    /**
     * Color scheme. `'standard'` is surface based; `'vibrant'` (Compose's `MenuDefaults.itemVibrantColors`,
     * `VibrantMenuTokens`) is tertiary based: tertiary-container panel, and selected/checked items in solid
     * tertiary. Vibrant menus stand out more, so use them sparingly
     */
    color?: 'standard' | 'vibrant'
    /** Tallest the panel gets before it scrolls, in px (Compose's 400dp); it also stays inside the window */
    maxHeight?: number
    /**
     * How fast the panel opens and closes, as a multiple of M3's spring (the same curve, played faster or slower).
     * Default 1; desktop-style menus feel right around 1.5 (MMenuBar's default)
     */
    speed?: number
  }>(),
  { align: 'end', submenuMode: 'flyout', variant: 'standard', color: 'standard', maxHeight: 400, speed: 1 },
)

const slots = useSlots()

// Splits the default slot's content into groups at each `<MMenuDivider gap />`
// — only used by the 'expressive' variant to render independently-rounded
// group boxes. A plain `<MMenuDivider />` (no `gap`) stays a normal in-line
// divider inside a single group, same as 'standard'.
const groups = computed(() => {
  if (props.variant !== 'expressive') return null
  return splitMenuGroups((slots.default?.({ close }) ?? []) as VNode[])
})
const isGrouped = computed(() => !!groups.value && groups.value.length > 1)

const { navStack, currentNav, navBox, navSlideEnter, navSlideLeave, pushNav, popNav, onNavPointerDown } = useMenuNav(() => focusFirstItem())

// The real DropdownMenuContent in Menu.kt animates scale (0.8 -> 1) and alpha
// (0 -> 1) with actual springs (MotionSchemeKeyTokens.FastSpatial/FastEffects
// on the Standard scheme, StandardMotionTokens: scale dampingRatio 0.9/
// stiffness 1400, alpha dampingRatio 1.0/stiffness 3800) — not a duration+
// easing tween, which is why a cubic-bezier stand-in read as an abrupt cut on
// close (a bezier can't carry a spring's momentum). But running the *close*
// as its own independent spring toward the opposite target isn't right
// either: alpha (stiffness 3800) settles much faster than scale (stiffness
// 1400), so on close the panel fades to invisible well before it finishes
// shrinking — you never actually see the shrink. On open this isn't a
// problem (it becomes visible early, *then* you watch it keep growing), but
// close needs to be the literal time-reverse of open, not a forward
// simulation toward reversed targets, so the shrink stays visible the whole
// time and only the fade races ahead right at the very end (mirroring how
// the fade led at the very start of open). Simulated once (open direction
// only) and played back forwards for enter, backwards for leave.
//
// A damped spring approaches its target exponentially, so it keeps "settling"
// long after the motion is visually done — with a tight (0.001) tolerance on
// both position *and* velocity, roughly the last third of the recorded
// trajectory is values within a fraction of a percent of the target, visually
// indistinguishable from it. Reversed for close, that flat tail lands at the
// *start* instead, so nothing visibly happens for the first ~80ms before the
// close animation actually appears to begin. Trimmed on position alone with a
// much looser tolerance instead, since that's what's actually visible.
let cachedTrajectory: { scale: number, alpha: number }[] | null = null
const trajectoryStep = 1 / 240
function openTrajectory() {
  if (cachedTrajectory) return cachedTrajectory
  const samples: { scale: number, alpha: number }[] = []
  let scale = 0.8
  let scaleVel = 0
  let alpha = 0
  let alphaVel = 0
  const scaleDamping = 0.9
  const scaleStiffness = 1400
  const alphaDamping = 1.0
  const alphaStiffness = 3800
  for (let t = 0; t < 1; t += trajectoryStep) {
    samples.push({ scale, alpha })
    scaleVel += (-scaleStiffness * (scale - 1) - 2 * scaleDamping * Math.sqrt(scaleStiffness) * scaleVel) * trajectoryStep
    scale += scaleVel * trajectoryStep
    alphaVel += (-alphaStiffness * (alpha - 1) - 2 * alphaDamping * Math.sqrt(alphaStiffness) * alphaVel) * trajectoryStep
    alpha += alphaVel * trajectoryStep
    const visuallySettled = Math.abs(scale - 1) < 0.003 && Math.abs(alpha - 1) < 0.003
    if (visuallySettled) break
  }
  samples.push({ scale: 1, alpha: 1 })
  cachedTrajectory = samples
  return samples
}

// Vue interrupts and reverses this mid-flight when the menu is toggled
// quickly (close while still opening, or vice versa) — it calls the other
// hook on the same still-mounted element without waiting for `done()`. Both
// `currentIdx` (how far along the trajectory we are, so a reversal continues
// smoothly from wherever it currently is instead of snapping back to a fixed
// start) and `cancelActive` (so the previous animation actually stops instead
// of running alongside the new one, fighting over the same style) have to live outside this function to survive that interruption.
let currentIdx = 0
let cancelActive: (() => void) | null = null
// Set only while a close is playing: stops the animation *and* calls its `done()`.
// Used on unmount — a menu item that navigates away (e.g. "Log out" ->
// router.push) unmounts this component mid-close, and Vue only removes the
// Teleported panel from <body> inside the leave's `done()`, so merely
// cancelling the animation there left the half-closed panel stranded on screen.
let finishLeave: (() => void) | null = null

function playTrajectory(el: Element, done: () => void, opening: boolean) {
  cancelActive?.()
  const htmlEl = el as HTMLElement
  const samples = openTrajectory()
  const last = samples.length - 1
  const from = Math.round(Math.max(0, Math.min(last, currentIdx)))
  const to = opening ? last : 0
  const step = opening ? 1 : -1
  const frames: { scale: number, alpha: number }[] = []
  for (let i = from; opening ? i <= to : i >= to; i += step) frames.push(samples[i]!)
  const style = (s: { scale: number, alpha: number }) => ({
    transform: `scale(${s.scale})`,
    opacity: String(Math.min(1, Math.max(0, s.alpha))),
  })
  // Played as a Web Animation (see _springAnimation.ts), which the compositor runs, so the open isn't janked by
  // the panel's content mounting at the same moment. The end state goes inline underneath it.
  Object.assign(htmlEl.style, style(samples[to]!))
  let ended = false
  function complete() {
    if (ended) return
    ended = true
    currentIdx = to
    cancelActive = null
    finishLeave = null
    done()
  }
  if (frames.length < 2 || typeof htmlEl.animate !== 'function') return complete()
  const speed = props.speed > 0 ? props.speed : 1
  const anim = htmlEl.animate(frames.map(style), { duration: ((frames.length - 1) * trajectoryStep * 1000) / speed, easing: 'linear' })
  anim.finished.catch(() => {})
  anim.onfinish = complete
  cancelActive = () => {
    // Remember where it got to, so the reversal continues from there
    const t = (Number(anim.currentTime ?? 0) * speed) / (trajectoryStep * 1000)
    currentIdx = Math.max(0, Math.min(last, from + step * t))
    ended = true
    anim.cancel()
  }
  finishLeave = opening ? null : () => { cancelActive?.(); cancelActive = null; finishLeave = null; done() }
}
function panelEnter(el: Element, done: () => void) {
  placeY(el as HTMLElement)
  placeX(el as HTMLElement)
  playTrajectory(el, done, true)
}
function panelLeave(el: Element, done: () => void) {
  playTrajectory(el, done, false)
}

const open = ref(false)
const triggerEl = ref<HTMLElement | null>(null)
const dropdownEl = ref<HTMLElement | null>(null)
const dropStyle = ref<Record<string, string>>({})

// A menu can be nested inside another MMenu/MContextMenu's slot (e.g. a
// "Language" picker menu inside a "More options" overflow menu) — since both
// Teleport straight to <body>, the outer one's panel DOM never contains the
// inner one's, so the outer's outside-click check would otherwise see a click
// inside the nested menu as "outside" and close (unmount) itself on
// mousedown, before the inner button's own click can fire. Sharing one
// registry of open panel elements across the whole logical (not DOM) menu
// tree via provide/inject fixes that for arbitrary nesting depth.
const panelRegistry = inject<Set<HTMLElement>>('m-menu-panel-registry', new Set())
provide('m-menu-panel-registry', panelRegistry)

watch(dropdownEl, (el, oldEl) => {
  if (oldEl) panelRegistry.delete(oldEl)
  if (el) panelRegistry.add(el)
})

onUnmounted(() => {
  if (dropdownEl.value) panelRegistry.delete(dropdownEl.value)
})

// Separate from panelRegistry above: that one is shared all the way down the
// nesting chain so a click inside a descendant menu never closes an ancestor.
// This one is scoped to just this menu's *direct* children (e.g. "Language"
// and "Color palette", both nested inside the same "More options" menu) —
// without it, opening one no longer closes the other (since panelRegistry now
// treats a click on either as "inside" the shared ancestor), so two sibling
// pickers could stay open at once. Only one child of the same parent open at
// a time, like an accordion; doesn't affect unrelated top-level menus.
const siblingGroup = inject<{ current: (() => void) | null } | null>('m-menu-sibling-group', null)
provide('m-menu-sibling-group', { current: null })

// The vertical side and height from the trigger alone; the horizontal position needs the panel's width, so
// placeX() sets it once the panel is in the DOM (in its enter hook, before it paints). Until then it sits at the
// window's left edge, where nothing narrows it while it's measured.
let anchorRect: DOMRect | null = null
const openAbove = ref(false)
function computePos() {
  if (!triggerEl.value) return
  const rect = triggerEl.value.getBoundingClientRect()
  anchorRect = rect
  // Below for now, at full height so the enter hook can measure it; placeY() picks the side
  openAbove.value = false
  dropStyle.value = {
    maxHeight: `${props.maxHeight}px`,
    maxWidth: `${window.innerWidth - 2 * POPUP_MARGIN}px`,
    left: '0px',
    top: `${rect.bottom + GAP}px`,
  }
}

const GAP = 4
// The vertical side, once the panel can be measured (Compose's DropdownMenuPositionProvider: below if the whole
// menu fits there, else above if it fits there, else the roomier side, scrolling). Deciding from the trigger
// alone (it used to open above only with under 200px below) opened a taller menu below and made it scroll.
function placeY(el: HTMLElement) {
  if (!anchorRect || !navBox.value) return
  const height = Math.min(navBox.value.scrollHeight, props.maxHeight)
  const below = window.innerHeight - anchorRect.bottom - GAP - POPUP_MARGIN
  const above = anchorRect.top - GAP - POPUP_MARGIN
  openAbove.value = height > below && (height <= above || above > below)
  const style: Record<string, string> = {
    ...dropStyle.value,
    maxHeight: `${Math.min(openAbove.value ? above : below, props.maxHeight)}px`,
  }
  delete style.top
  delete style.bottom
  if (openAbove.value) style.bottom = `${window.innerHeight - anchorRect.top + GAP}px`
  else style.top = `${anchorRect.bottom + GAP}px`
  dropStyle.value = style
  // Now, not on the next render: the enter animation starts this frame
  el.style.top = style.top ?? ''
  el.style.bottom = style.bottom ?? ''
  navBox.value.style.maxHeight = style.maxHeight!
}

// Keeps the panel on screen (Compose's DropdownMenuPositionProvider, see _popupPosition.ts): aligned with the
// trigger's `align` edge if it fits there, else its other edge, else against the window edge on its side. The
// animation grows from the trigger, wherever the panel ended up.
const originX = ref(props.align === 'right' || (props.align === 'end' && !isRtl()) || (props.align === 'start' && isRtl()) ? 'right' : 'left')
function placeX(el: HTMLElement) {
  if (!anchorRect) return
  const width = el.offsetWidth
  // left/right are physical: in RTL they ask for the opposite logical edge
  const rtl = isRtl()
  const logical = props.align === 'left' ? (rtl ? 'end' : 'start') : props.align === 'right' ? (rtl ? 'start' : 'end') : props.align
  const x = dropdownX(anchorRect, width, window.innerWidth, logical, undefined, rtl)
  const pivot = Math.min(width, Math.max(0, (anchorRect.left + anchorRect.right) / 2 - x))
  const fromEdge = Math.abs(x - anchorRect.left) < 1 ? 'left' : Math.abs(x + width - anchorRect.right) < 1 ? 'right' : `${pivot}px`
  originX.value = fromEdge
  dropStyle.value = { ...dropStyle.value, left: `${x}px` }
  // Now, not on the next render: the enter animation starts this frame
  el.style.left = `${x}px`
  el.style.transformOrigin = `${fromEdge} ${openAbove.value ? 'bottom' : 'top'}`
}

function focusableItems() {
  if (!dropdownEl.value) return []
  return Array.from(
    dropdownEl.value.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]'),
  )
}

function focusFirstItem() {
  nextTick(() => focusableItems()[0]?.focus())
}

function moveFocus(dir: 1 | -1) {
  const items = focusableItems()
  if (!items.length) return
  const idx = items.indexOf(document.activeElement as HTMLElement)
  const next = idx === -1
    ? (dir === 1 ? items[0] : items[items.length - 1])
    : items[(idx + dir + items.length) % items.length]
  next?.focus()
}

function toggle() {
  if (!open.value) {
    if (siblingGroup && siblingGroup.current && siblingGroup.current !== close) {
      siblingGroup.current()
    }
    if (siblingGroup) siblingGroup.current = close
    computePos()
    navStack.value = []
  } else if (siblingGroup?.current === close) {
    siblingGroup.current = null
  }
  open.value = !open.value
  if (open.value) focusFirstItem()
}

function close() {
  if (siblingGroup?.current === close) siblingGroup.current = null
  open.value = false
}

provide('m-menu-close', close)
provide('m-menu-color', computed(() => props.color))
provide('m-menu-variant', computed(() => props.variant))
// MenuTokens (baseline) puts the panel on surface-container; the expressive StandardMenuTokens on surface-container-low
const panelBg = computed(() => (props.color === 'vibrant' ? 'bg-tertiary-container' : props.variant === 'expressive' ? 'bg-surface-container-low' : 'bg-surface-container'))
provide('m-menu-nav', { mode: props.submenuMode, push: pushNav })
defineExpose({ close, open })

function onOutsideClick(e: MouseEvent) {
  const t = e.target as Node
  if (triggerEl.value?.contains(t)) return
  for (const panel of panelRegistry) {
    if (panel.contains(t)) return
  }
  if ((t as Element).closest?.('.m3-submenu')) return
  close()
}

// Scrolling inside any panel of this menu tree (own, or a nested menu's
// Teleported panel) isn't an "outside" scroll — same registry as onOutsideClick
function onScroll(e: Event) {
  if (!open.value) return
  const t = e.target as Node
  for (const panel of panelRegistry) {
    if (panel.contains(t)) return
  }
  if ((t as Element).closest?.('.m3-submenu')) return
  close()
}

// Escape goes through the library's stack, so a menu open in a dialog or an overlay closes alone (a pushed
// submenu steps back first)
useEscapeStack(() => open.value, () => (navStack.value.length ? popNav() : close()))

function onKeydown(e: KeyboardEvent) {
  if (!open.value) return
  if (e.key === 'ArrowDown') { e.preventDefault(); moveFocus(1) }
  else if (e.key === 'ArrowUp') { e.preventDefault(); moveFocus(-1) }
}

onMounted(() => {
  document.addEventListener('mousedown', onOutsideClick)
  document.addEventListener('keydown', onKeydown)
  window.addEventListener('scroll', onScroll, true)
})

onUnmounted(() => {
  document.removeEventListener('mousedown', onOutsideClick)
  document.removeEventListener('keydown', onKeydown)
  window.removeEventListener('scroll', onScroll, true)
  if (finishLeave) finishLeave()
  else cancelActive?.()
})

const origin = computed(() => `${originX.value} ${openAbove.value ? 'bottom' : 'top'}`)
</script>

<template>
  <div ref="triggerEl" v-bind="$attrs" class="inline-block" @click="toggle">
    <slot name="trigger" :open="open" />
  </div>

  <MPortal>
    <Transition :css="false" @enter="panelEnter" @leave="panelLeave">
      <div
        v-if="open"
        ref="dropdownEl"
        class="fixed z-500 min-w-48"
        :class="[
          variant === 'expressive' ? 'rounded-lg' : 'rounded-xs',
          isGrouped ? '' : 'shadow-elevation-2',
        ]"
        :style="{ ...dropStyle, transformOrigin: origin }"
      >
        <!-- overflow-hidden (for the rounded-corner clip and to clip the push
             submenu's slide) lives on this inner wrapper, never together with
             shadow-elevation-2 on the same box — overflow-hidden clips an
             element's own box-shadow too, so the two have to be on separate
             elements or the shadow gets cut off -->
        <div
          class="overflow-hidden"
          :class="[
            variant === 'expressive' ? 'rounded-lg' : 'rounded-xs',
            isGrouped ? '' : panelBg,
          ]"
        >
          <div
            ref="navBox"
            class="relative overflow-x-hidden overflow-y-auto overscroll-contain py-1"
            :style="{ maxHeight: dropStyle.maxHeight, touchAction: currentNav ? 'pan-y' : undefined }"
            @pointerdown="onNavPointerDown"
          >
            <Transition :css="false" @enter="navSlideEnter" @leave="navSlideLeave">
              <div v-if="currentNav" :key="navStack.length" :data-menu-level="navStack.length">
                <!-- Back: a header row in the menu's own item metrics, labelled like an M3 menu group, then a divider -->
                <button
                  type="button"
                  class="flex w-full items-center gap-3 px-4 py-2.5 text-start text-label-large outline-none transition-colors focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary focus-visible:-outline-offset-3"
                  :class="color === 'vibrant' ? 'text-on-tertiary-container hover:bg-on-tertiary-container/8' : 'text-on-surface-variant hover:bg-on-surface/8'"
                  @click="popNav"
                >
                  <MIcon name="arrow_back" :size="20" class="shrink-0" />
                  <span class="flex-1 truncate"><RenderNodes :nodes="() => currentNav?.header?.()" /></span>
                </button>
                <hr class="my-1 border-outline-variant" />
                <RenderNodes :nodes="() => currentNav?.content?.()" />
              </div>
              <div v-else key="root">
                <div v-if="isGrouped" class="flex flex-col gap-1 px-1.5">
                  <div v-for="(group, i) in groups" :key="i" class="rounded-lg shadow-elevation-2">
                    <div class="overflow-hidden rounded-lg" :class="panelBg">
                      <RenderNodes :nodes="() => group" />
                    </div>
                  </div>
                </div>
                <slot v-else :close="close" />
              </div>
            </Transition>
          </div>
        </div>
      </div>
    </Transition>
  </MPortal>
</template>
