<script setup lang="ts">
/**
 * A right-click context menu composed with MMenuItem — same item/divider/submenu building blocks as MMenu, but
 * positioned at the cursor instead of anchored to a trigger element.
 *
 * @slot trigger The element(s) that respond to right-click. MContextMenu intercepts contextmenu events
 *   automatically and positions the panel at the cursor, clamped to stay on-screen.
 * @slot default Menu items — use MMenuItem, MMenuDivider, or any element.
 */
import MPortal from './_MPortal.vue'
import { computed, inject, nextTick, onMounted, onUnmounted, provide, ref, useSlots, watch, type VNode } from 'vue'
import MIcon from './MIcon.vue'
import { splitMenuGroups, RenderNodes } from '../composables/_menuGroups'
import { useEscapeStack } from '../composables/_useEscapeStack'
import { useMenuNav } from '../composables/_useMenuNav'
import { POPUP_MARGIN, fitPopup } from '../composables/_popupPosition'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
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
    /** How fast the panel opens and closes, as a multiple of M3's spring (the same curve, played faster or slower). Default 1 */
    speed?: number
  }>(),
  { submenuMode: 'flyout', variant: 'standard', color: 'standard', speed: 1 },
)

const slots = useSlots()

// See MMenu.vue for the same mechanism: splits the default slot's content
// into groups at each `<MMenuDivider gap />`, for the 'expressive' variant's
// independently-rounded group boxes.
const groups = computed(() => {
  if (props.variant !== 'expressive') return null
  return splitMenuGroups((slots.default?.() ?? []) as VNode[])
})
const isGrouped = computed(() => !!groups.value && groups.value.length > 1)

const visible = ref(false)
const adjustedPos = ref({ x: 0, y: 0 })
const origin = ref('left top')
const panelEl = ref<HTMLElement | null>(null)

// See MMenu.vue for why this is needed: a menu nested inside another
// MMenu/MContextMenu's slot Teleports to <body> independently, so the
// ancestor's outside-click check needs a shared registry of open panel
// elements (across the logical component tree, not the DOM tree) instead of
// checking only its own panel.
const panelRegistry = inject<Set<HTMLElement>>('m-menu-panel-registry', new Set())
provide('m-menu-panel-registry', panelRegistry)

watch(panelEl, (el, oldEl) => {
  if (oldEl) panelRegistry.delete(oldEl)
  if (el) panelRegistry.add(el)
})

onUnmounted(() => {
  if (panelEl.value) panelRegistry.delete(panelEl.value)
})

// See MMenu.vue for why this is separate from panelRegistry: keeps at most
// one of this menu's *direct* siblings-under-the-same-parent open at a time.
const siblingGroup = inject<{ current: (() => void) | null } | null>('m-menu-sibling-group', null)
provide('m-menu-sibling-group', { current: null })

const { navStack, currentNav, navBox, navSlideEnter, navSlideLeave, pushNav, popNav, onNavPointerDown } = useMenuNav(() => focusableItems()[0]?.focus())

// See MMenu.vue: the real Menu.kt animates the panel's scale/alpha with
// actual springs (StandardMotionTokens: scale dampingRatio 0.9/stiffness
// 1400, alpha dampingRatio 1.0/stiffness 3800), not a duration+easing tween.
// Running close as its own forward spring toward the reversed targets isn't
// right either — alpha (stiffness 3800) settles much faster than scale
// (stiffness 1400), so the panel fades to invisible before it finishes
// shrinking and you never see the shrink. Close needs to be the literal
// time-reverse of open instead: simulated once (open direction only) and
// played back forwards for enter, backwards for leave.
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
  playTrajectory(el, done, true)
}
function panelLeave(el: Element, done: () => void) {
  playTrajectory(el, done, false)
}

async function showAt(x: number, y: number) {
  origin.value = 'left top'
  if (siblingGroup && siblingGroup.current && siblingGroup.current !== hide) {
    siblingGroup.current()
  }
  if (siblingGroup) siblingGroup.current = hide
  adjustedPos.value = { x, y }
  navStack.value = []
  visible.value = true
  await nextTick()
  if (!panelEl.value) return
  const el = panelEl.value
  // Opens right of and below the point, else flipped left or up, else clamped on screen (see _popupPosition.ts).
  // Measured at the window's left edge: near the right edge the browser would narrow it to the room left there.
  el.style.left = '0px'
  const w = el.offsetWidth
  const h = el.offsetHeight
  const left = fitPopup([x, x - w], w, window.innerWidth)
  const top = fitPopup([y, y - h], h, window.innerHeight)
  adjustedPos.value = { x: left, y: top }
  el.style.left = `${left}px`
  // The animation grows from the point
  const ox = left === x ? 'left' : left === x - w ? 'right' : `${Math.min(w, Math.max(0, x - left))}px`
  const oy = top === y ? 'top' : top === y - h ? 'bottom' : `${Math.min(h, Math.max(0, y - top))}px`
  origin.value = `${ox} ${oy}`
  focusableItems()[0]?.focus()
}

function focusableItems() {
  if (!panelEl.value) return []
  return Array.from(
    panelEl.value.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]'),
  )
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

function show(e: MouseEvent) {
  e.preventDefault()
  showAt(e.clientX, e.clientY)
}

function hide() {
  if (siblingGroup?.current === hide) siblingGroup.current = null
  visible.value = false
}

provide('m-menu-close', hide)
provide('m-menu-color', computed(() => props.color))
provide('m-menu-variant', computed(() => props.variant))
// MenuTokens (baseline) puts the panel on surface-container; the expressive StandardMenuTokens on surface-container-low
const panelBg = computed(() => (props.color === 'vibrant' ? 'bg-tertiary-container' : props.variant === 'expressive' ? 'bg-surface-container-low' : 'bg-surface-container'))
provide('m-menu-nav', { mode: props.submenuMode, push: pushNav })
defineExpose({ show, showAt, hide })

function onDocMouseDown(e: MouseEvent) {
  if (!visible.value) return
  const t = e.target as Node
  for (const panel of panelRegistry) {
    if (panel.contains(t)) return
  }
  if ((t as Element).closest?.('.m3-submenu')) return
  hide()
}

// Escape goes through the library's stack, so a menu open in a dialog or an overlay closes alone (a pushed
// submenu steps back first)
useEscapeStack(() => visible.value, () => (navStack.value.length ? popNav() : hide()))

function onKeydown(e: KeyboardEvent) {
  if (!visible.value) return
  if (e.key === 'ArrowDown') { e.preventDefault(); moveFocus(1) }
  else if (e.key === 'ArrowUp') { e.preventDefault(); moveFocus(-1) }
}

// Scrolling inside its own panel or a nested menu's panel shouldn't close it
function onScroll(e: Event) {
  if (!visible.value) return
  const t = e.target as Node
  for (const panel of panelRegistry) {
    if (panel.contains(t)) return
  }
  if ((t as Element).closest?.('.m3-submenu')) return
  hide()
}

onMounted(() => {
  document.addEventListener('mousedown', onDocMouseDown)
  document.addEventListener('keydown', onKeydown)
  window.addEventListener('scroll', onScroll, true)
})

onUnmounted(() => {
  document.removeEventListener('mousedown', onDocMouseDown)
  document.removeEventListener('keydown', onKeydown)
  window.removeEventListener('scroll', onScroll, true)
  if (finishLeave) finishLeave()
  else cancelActive?.()
})
</script>

<template>
  <div v-bind="$attrs" @contextmenu="show">
    <slot name="trigger" />
  </div>

  <MPortal>
    <Transition :css="false" @enter="panelEnter" @leave="panelLeave">
      <div
        v-if="visible"
        ref="panelEl"
        class="fixed z-[500] min-w-48"
        :class="[
          variant === 'expressive' ? 'rounded-lg' : 'rounded-xs',
          isGrouped ? '' : 'shadow-elevation-2',
        ]"
        :style="{ left: `${adjustedPos.x}px`, top: `${adjustedPos.y}px`, transformOrigin: origin, maxWidth: `calc(100vw - ${2 * POPUP_MARGIN}px)` }"
        @contextmenu.prevent
      >
        <!-- The overflow clip (for the rounded corners and to clip the push
             submenu's slide) lives on this inner wrapper, never together with
             shadow-elevation-2 on the same box — overflow-hidden clips an
             element's own box-shadow too, so the two have to be on separate
             elements or the shadow gets cut off -->
        <!-- Scrolls when taller than the window. overflow-y is a class, not :style: a :style object sets every key again
             on each patch, which undid the push transition's inline overflow-y: hidden (the scrollbar flashed) -->
        <div
          ref="navBox"
          class="relative overflow-x-hidden overflow-y-auto overscroll-contain py-1"
          :style="{ maxHeight: `calc(100vh - ${2 * POPUP_MARGIN}px)`, touchAction: currentNav ? 'pan-y' : undefined }"
          @pointerdown="onNavPointerDown"
          :class="[
            variant === 'expressive' ? 'rounded-lg' : 'rounded-xs',
            isGrouped ? '' : panelBg,
          ]"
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
              <slot v-else />
            </div>
          </Transition>
        </div>
      </div>
    </Transition>
  </MPortal>
</template>
