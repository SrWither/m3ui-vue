<script setup lang="ts">
/**
 * MScratchCard — a scratch-off: the slot's content sits under a cover that a finger or the mouse scratches away.
 * Once `threshold` of it is gone the rest fades out and `revealed` fires. The cover is a color (an M3 role by
 * default) with a hint, an image, or both. Keyboard and screen-reader users get a reveal button instead of
 * scratching. Under the cover is ordinary markup: put the prize there (or fetch it when `revealed` fires).
 *
 * @slot default What's under the cover
 * @slot cover Extra content drawn over the cover (removed once it starts being scratched)
 * @event progress Emitted with the share scratched off (0–1) as it changes
 * @event revealed Emitted once, when the cover is gone
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useLocale } from '../composables/useLocale'
import { shouldReduceMotion } from '../composables/motion'

const props = withDefaults(
  defineProps<{
    /** Cover color: an M3 role (`'secondary'`) or any CSS color */
    coverColor?: string
    /** An image painted on the cover */
    coverImage?: string
    /** Text on the cover (defaults to the locale's "Scratch here"); empty for none */
    hint?: string
    /** Width of the scratch in px */
    brushSize?: number
    /** Share scratched off (0–1) at which the rest clears by itself */
    threshold?: number
    /** No scratching */
    disabled?: boolean
  }>(),
  { coverColor: 'surface-container-highest', brushSize: 36, threshold: 0.55, disabled: false },
)

const emit = defineEmits<{ progress: [share: number]; revealed: [] }>()

const locale = useLocale()
const root = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
const revealed = ref(false)
// The cover stays mounted while it fades; gone once it has
const gone = ref(false)
const touched = ref(false)
let ctx: CanvasRenderingContext2D | null = null
let w = 0, h = 0, dpr = 1
let ro: ResizeObserver | undefined

function cssColor(c: string) {
  if (!/^[a-z-]+$/.test(c) || !root.value) return c
  const v = getComputedStyle(root.value).getPropertyValue(`--color-${c}`).trim()
  return v || c
}

function paint() {
  const el = canvas.value
  if (!el || !root.value) return
  w = root.value.clientWidth
  h = root.value.clientHeight
  dpr = window.devicePixelRatio || 1
  el.width = Math.max(1, Math.round(w * dpr))
  el.height = Math.max(1, Math.round(h * dpr))
  ctx = el.getContext?.('2d') ?? null
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = cssColor(props.coverColor)
  ctx.fillRect(0, 0, w, h)
  // A faint sheen so it reads as foil, not a flat box
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, 'rgba(255,255,255,0.18)')
  g.addColorStop(0.5, 'rgba(255,255,255,0)')
  g.addColorStop(1, 'rgba(0,0,0,0.08)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  const finish = () => {
    const hint = props.hint ?? locale.scratchHint
    if (hint && ctx) {
      ctx.fillStyle = cssColor(props.coverColor.startsWith('surface') ? 'on-surface-variant' : /^[a-z-]+$/.test(props.coverColor) ? `on-${props.coverColor}` : '#ffffff')
      ctx.font = `500 ${Math.max(12, Math.min(20, w / 14))}px ${getComputedStyle(root.value!).fontFamily}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(hint, w / 2, h / 2)
    }
  }
  if (props.coverImage) {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (!ctx || touched.value) return
      const s = Math.max(w / img.width, h / img.height)
      ctx.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s)
      finish()
    }
    img.src = props.coverImage
  } else finish()
}

onMounted(() => {
  paint()
  if (typeof ResizeObserver !== 'undefined' && root.value) {
    let first = true
    ro = new ResizeObserver(() => { if (first) { first = false; return } if (!touched.value && !revealed.value) paint() })
    ro.observe(root.value)
  }
})
onBeforeUnmount(() => ro?.disconnect())
watch(() => [props.coverColor, props.coverImage, props.hint], () => { if (!touched.value && !revealed.value) paint() })

let last: { x: number; y: number } | null = null
let strokes = 0
function at(e: PointerEvent) {
  const r = canvas.value!.getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}
function scratch(p: { x: number; y: number }) {
  if (!ctx) return
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = props.brushSize
  ctx.beginPath()
  ctx.moveTo(last?.x ?? p.x, last?.y ?? p.y)
  ctx.lineTo(p.x + 0.01, p.y)
  ctx.stroke()
  last = p
  if (++strokes % 6 === 0) measure()
}
function onDown(e: PointerEvent) {
  if (props.disabled || revealed.value) return
  canvas.value?.setPointerCapture?.(e.pointerId)
  touched.value = true
  last = null
  scratch(at(e))
}
function onMove(e: PointerEvent) {
  if (!last) return
  // Coalesced events give every point of a fast stroke; the list is empty for synthetic events
  const all = e.getCoalescedEvents?.()
  for (const ev of all?.length ? all : [e]) scratch(at(ev))
}
function onUp() {
  if (!last) return
  last = null
  measure()
}

let shared = 0
/** The share of the cover that's transparent, sampled on a coarse grid */
function measure() {
  if (!ctx || revealed.value) return
  const data = ctx.getImageData(0, 0, canvas.value!.width, canvas.value!.height).data
  const step = Math.max(4, Math.round(Math.min(canvas.value!.width, canvas.value!.height) / 40))
  let clear = 0, all = 0
  for (let y = step / 2; y < canvas.value!.height; y += step) {
    for (let x = step / 2; x < canvas.value!.width; x += step) {
      all++
      if (data[(Math.floor(y) * canvas.value!.width + Math.floor(x)) * 4 + 3]! < 128) clear++
    }
  }
  const share = all ? clear / all : 0
  if (Math.abs(share - shared) > 0.005) { shared = share; emit('progress', share) }
  if (share >= props.threshold) reveal()
}

/** Clears the whole cover: what's left dissolves (fades, lifts a little and blurs) */
function reveal() {
  if (revealed.value) return
  revealed.value = true
  touched.value = true
  last = null
  const el = canvas.value
  const done = () => {
    gone.value = true
    emit('progress', 1)
    emit('revealed')
  }
  const a = !shouldReduceMotion()
    ? el?.animate?.(
        [
          { opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' },
          { opacity: 0, transform: 'scale(1.04)', filter: 'blur(6px)' },
        ],
        // An even ease-in-out over most of a second: a decelerate curve drops most of the opacity in the first
        // frames and still reads as a cut
        { duration: 900, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
      )
    : undefined
  if (a) a.finished.then(done, done)
  else done()
}

/** Puts a fresh cover back */
function reset() {
  canvas.value?.getAnimations?.().forEach((a) => a.cancel())
  revealed.value = false
  gone.value = false
  touched.value = false
  shared = 0
  strokes = 0
  paint()
}

defineExpose({ reveal, reset, revealed })
</script>

<template>
  <div ref="root" class="m3-scratch-card overflow-hidden rounded-md">
    <!-- As tall as the card, so content with h-full (centered prizes) fills it -->
    <div class="h-full" :aria-hidden="!revealed || undefined" :inert="!revealed || undefined"><slot /></div>
    <canvas
      v-show="!gone"
      ref="canvas"
      class="absolute inset-0 size-full touch-none"
      :class="revealed ? 'pointer-events-none' : !disabled && 'cursor-grab active:cursor-grabbing'"
      aria-hidden="true"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    />
    <div v-if="$slots.cover && !touched" class="pointer-events-none absolute inset-0"><slot name="cover" /></div>
    <button
      v-if="!revealed"
      type="button"
      class="sr-only focus:not-sr-only focus:absolute focus:bottom-2 focus:start-1/2 focus:-translate-x-1/2 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-label-large focus:text-on-primary m3-rtl:focus:translate-x-1/2"
      :disabled="disabled"
      @click="reveal"
    >
      {{ locale.scratchReveal }}
    </button>
  </div>
</template>

<style>
@layer base {
  .m3-scratch-card {
    position: relative;
    display: block;
    user-select: none;
  }
}
</style>
