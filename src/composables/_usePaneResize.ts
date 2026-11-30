import { computed, onMounted, onUnmounted, ref, watch, type Ref } from 'vue'
import { isRtl, logicalKey } from './_rtl'

/**
 * Pane resizing for the two-pane adaptive layouts (MListDetail, MSupportingPane), after androidx
 * material3-adaptive's `PaneExpansionState`: the user drags the handle in the 24dp spacer; on release the pane
 * settles to the closest anchor, or, flung past 200px/s, to the closest anchor in the fling's direction
 * (`getPositionOfTheClosestAnchor`), with Compose's default anchoring spring (dampingRatio 0.8, stiffness 380).
 * A tap or Enter on the handle goes to the next wider anchor (the first one after the widest).
 *
 * Departure: Compose's anchors place the end of the *first* pane; here they're the width of the side pane
 * (the list, the supporting pane), so 360/412 mean the same in both layouts. 0 collapses that pane, '100%' the
 * other one. Widths are written to the DOM imperatively (no per-frame re-render of the slots).
 */
export type PaneAnchor = number | `${number}%`

export const DEFAULT_PANE_ANCHORS: PaneAnchor[] = [0, 360, 412, '50%', '100%']
export const PANE_SPACER = 24

const STIFFNESS = 380
const DAMPING = 0.8
const VELOCITY_THRESHOLD = 200
const SUBSTEP = 0.004
const TAP_SLOP = 4

export function usePaneResize(o: {
  /** The resized pane */
  pane: Ref<HTMLElement | undefined>
  /** The handle (separator) */
  handle: Ref<HTMLElement | undefined>
  /** resizable && two panes */
  enabled: () => boolean
  /** Which side of the layout the resized pane is on */
  side: 'start' | 'end'
  /** The layout's width */
  width: Ref<number>
  anchors: () => PaneAnchor[] | undefined
  /** The pane's width before any resize (a CSS length) */
  initial: () => string
  storageKey: () => string | undefined
  /** Emitted after a resize settles */
  onChange?: (anchor: PaneAnchor) => void
}) {
  const anchor = ref<PaneAnchor | null>(null)
  const dragging = ref(false)
  /** Which pane a settled resize has collapsed: the resized one ('pane') or the other one ('other') */
  const collapsed = ref<'pane' | 'other' | null>(null)
  /** The handle's position along the layout, 0–100, for aria-valuenow */
  const position = ref(0)

  const anchors = () => {
    const list = o.anchors()
    return list && list.length ? list : DEFAULT_PANE_ANCHORS
  }
  const avail = () => Math.max(0, o.width.value - PANE_SPACER)
  const clamp = (px: number) => Math.min(avail(), Math.max(0, px))
  const resolve = (a: PaneAnchor) =>
    clamp(typeof a === 'number' ? a : (parseFloat(a) / 100) * avail())
  const same = (a: PaneAnchor, b: PaneAnchor) => String(a) === String(b)

  let px = 0
  let owned = false // the width on the pane is ours
let busy = false // dragging or settling: the watcher below leaves the width alone
  let raf = 0

  function write(value: number) {
    px = value
    if (o.pane.value) o.pane.value.style.width = `${value}px`
  }
  function settled() {
    const max = avail()
    collapsed.value = px <= 0.5 ? 'pane' : px >= max - 0.5 && max > 0 ? 'other' : null
    const handlePos = o.side === 'start' ? px : max - px
    position.value = max ? Math.round((handlePos / max) * 100) : 0
  }

  // Lays the pane out from the settled anchor (or the initial width) whenever the layout changes
  function apply() {
    const el = o.pane.value
    if (!el || busy) return
    if (!o.enabled()) {
      // Clears only its own width: without `resizable` the template binds it
      if (owned) el.style.width = ''
      owned = false
      collapsed.value = null
      return
    }
    owned = true
    if (anchor.value !== null) {
      write(resolve(anchor.value))
    } else {
      const css = o.initial().trim()
      el.style.width = css
      // px and % resolve without reading layout; anything else (rem, calc) is measured
      if (/^[\d.]+px$/.test(css)) px = clamp(parseFloat(css))
      else if (/^[\d.]+%$/.test(css)) px = resolve(css as PaneAnchor)
      else px = el.offsetWidth
    }
    settled()
  }
  watch([() => o.enabled(), o.width, () => o.initial(), anchor, () => String(anchors())], apply, { flush: 'post' })

  onMounted(() => {
    const key = o.storageKey()
    if (key) {
      try {
        const raw = localStorage.getItem(`m3-pane-${key}`)
        if (raw !== null) {
          const saved = JSON.parse(raw) as PaneAnchor
          if (anchors().some((a) => same(a, saved))) anchor.value = saved
        }
      } catch { /* unavailable or malformed: keep the default */ }
    }
    apply()
  })
  onUnmounted(() => cancelAnimationFrame(raf))

  function commit(a: PaneAnchor) {
    anchor.value = a
    const key = o.storageKey()
    if (key) {
      try { localStorage.setItem(`m3-pane-${key}`, JSON.stringify(a)) } catch { /* ignore */ }
    }
    o.onChange?.(a)
  }

  function animateTo(a: PaneAnchor, velocity = 0) {
    cancelAnimationFrame(raf)
    const target = resolve(a)
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced || !o.pane.value) {
      busy = false
      write(target)
      commit(a)
      settled()
      return
    }
    busy = true
    collapsed.value = null // shown while it opens; settled() hides it again if it ends collapsed
    let pos = px
    let vel = velocity
    let last = performance.now()
    const c = 2 * DAMPING * Math.sqrt(STIFFNESS)
    const frame = (now: number) => {
      let dt = Math.min((now - last) / 1000, 1 / 30)
      last = now
      while (dt > 0) {
        const h = Math.min(dt, SUBSTEP)
        dt -= h
        vel += (-STIFFNESS * (pos - target) - c * vel) * h
        pos += vel * h
      }
      if (Math.abs(pos - target) < 0.5 && Math.abs(vel) < 1) {
        raf = 0
        busy = false
        write(target)
        commit(a)
        settled()
        return
      }
      write(clamp(pos))
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
  }

  /** The anchor a release at `px` with `velocity` (px/s, positive = wider) settles to */
  function settleAnchor(velocity: number): PaneAnchor {
    const list = anchors()
    const max = avail()
    const cost = (a: PaneAnchor) => {
      const delta = resolve(a) - px
      if (velocity >= VELOCITY_THRESHOLD) return delta < 0 ? max - delta : delta
      if (velocity <= -VELOCITY_THRESHOLD) return delta > 0 ? max + delta : -delta
      return Math.abs(delta)
    }
    return list.reduce((best, a) => (cost(a) < cost(best) ? a : best), list[0]!)
  }

  /** The next wider anchor, or the narrowest after the widest (tap / Enter on the handle) */
  function nextAnchor(): PaneAnchor {
    const sorted = [...anchors()].sort((a, b) => resolve(a) - resolve(b))
    return sorted.find((a) => resolve(a) > px + 0.5) ?? sorted[0]!
  }
  function stepAnchor(dir: 1 | -1): PaneAnchor {
    const sorted = [...anchors()].sort((a, b) => resolve(a) - resolve(b))
    if (dir > 0) return sorted.find((a) => resolve(a) > px + 0.5) ?? sorted[sorted.length - 1]!
    return [...sorted].reverse().find((a) => resolve(a) < px - 0.5) ?? sorted[0]!
  }

  // Pointer drag
  let startX = 0
  let startPx = 0
  let moved = false
  let samples: { t: number; px: number }[] = []
  let sign = 1

  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0 || !o.enabled() || !o.pane.value) return
    cancelAnimationFrame(raf)
    raf = 0
    busy = true
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    startX = e.clientX
    startPx = px
    moved = false
    samples = [{ t: e.timeStamp, px }]
    // The pane grows toward the handle's movement on the start side, away from it on the end side
    sign = (o.side === 'start' ? 1 : -1) * (isRtl(o.handle.value) ? -1 : 1)
    dragging.value = true
    collapsed.value = null
    document.body.style.userSelect = 'none'
  }
  function onPointerMove(e: PointerEvent) {
    if (!dragging.value) return
    const dx = (e.clientX - startX) * sign
    if (!moved && Math.abs(dx) < TAP_SLOP) return
    moved = true
    write(clamp(startPx + dx))
    samples.push({ t: e.timeStamp, px })
    if (samples.length > 8) samples.shift()
  }
  function onPointerUp(e: PointerEvent) {
    if (!dragging.value) return
    dragging.value = false
    document.body.style.userSelect = ''
    if (!moved) {
      animateTo(nextAnchor())
      return
    }
    // Velocity over the last ~100ms of movement
    const recent = samples.filter((s) => e.timeStamp - s.t <= 100)
    const first = recent[0] ?? samples[0]!
    const last = samples[samples.length - 1]!
    const dt = (last.t - first.t) / 1000
    const velocity = dt > 0 ? (last.px - first.px) / dt : 0
    animateTo(settleAnchor(velocity), velocity)
  }
  function onPointerCancel() {
    if (!dragging.value) return
    dragging.value = false
    document.body.style.userSelect = ''
    animateTo(settleAnchor(0))
  }

  function onKeydown(e: KeyboardEvent) {
    if (!o.enabled()) return
    const key = logicalKey(e, o.handle.value)
    // ArrowRight moves the handle toward the end: the start pane grows, the end pane shrinks
    const grow = o.side === 'start' ? 1 : -1
    let target: PaneAnchor | null = null
    const sorted = () => [...anchors()].sort((a, b) => resolve(a) - resolve(b))
    if (key === 'ArrowRight') target = stepAnchor(grow as 1 | -1)
    else if (key === 'ArrowLeft') target = stepAnchor(-grow as 1 | -1)
    else if (e.key === 'Home') target = o.side === 'start' ? sorted()[0]! : sorted()[sorted().length - 1]!
    else if (e.key === 'End') target = o.side === 'start' ? sorted()[sorted().length - 1]! : sorted()[0]!
    else if (e.key === 'Enter' || e.key === ' ') target = nextAnchor()
    if (target === null) return
    e.preventDefault()
    animateTo(target)
  }

  const handlers = {
    pointerdown: onPointerDown,
    pointermove: onPointerMove,
    pointerup: onPointerUp,
    pointercancel: onPointerCancel,
    keydown: onKeydown,
  }
  return { dragging, collapsed, position, anchor: computed(() => anchor.value), handlers }
}
