<script setup lang="ts">
/**
 * MRoulette — a roulette wheel, European (37 pockets) or American (38), in the real pocket order. `spin(number)`
 * turns the wheel one way and sends the ball the other; the ball drops from the track, bounces, lands in the
 * pocket you asked for and rides it while the wheel slows down. Without a number one is drawn with
 * `crypto.getRandomValues`, but anything with money on it should pass the server's. Pair it with MRouletteTable
 * and `settleRoulette()` for the bets.
 *
 * @slot center Content over the wheel's center (the turret by default)
 * @event spin-start Emitted with the number the ball will land on when a spin starts
 * @event end Emitted with the number and its color when the ball comes to rest
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { formatMessage, useLocale } from '../composables/useLocale'
import { shouldReduceMotion } from '../composables/motion'
import { playSamples, SAMPLE_MS } from '../composables/_springAnimation'
import { animationDone, easeOutCubic, easeOutQuart, mod, randomInt } from '../composables/_gameMotion'
import { rouletteColor, rouletteWheel, type RouletteColor, type RouletteNumber, type RouletteVariant } from '../composables/roulette'

const props = withDefaults(
  defineProps<{
    /** Single zero (37 pockets) or double zero (38) */
    variant?: RouletteVariant
    /** Diameter in px; unset, 320px (or the width a class gives it) */
    size?: number
    /** Milliseconds from the throw until the ball rests */
    duration?: number
    /** Pocket colors; the defaults are casino red, black and green */
    colors?: Partial<Record<RouletteColor, string>>
    /** Keep the last number marked on the wheel */
    highlightResult?: boolean
    /** Accessible name (defaults to the locale's) */
    label?: string
  }>(),
  { variant: 'european', duration: 7000, highlightResult: true },
)

const emit = defineEmits<{
  'spin-start': [number: RouletteNumber]
  end: [number: RouletteNumber, color: RouletteColor]
}>()

const locale = useLocale()
const wheelEl = ref<SVGGElement>()
const ballTurn = ref<SVGGElement>()
const ballDrop = ref<SVGGElement>()
const spinning = ref(false)
const last = ref<RouletteNumber | null>(null)
const announcement = ref('')

const pockets = computed(() => rouletteWheel(props.variant))
const step = computed(() => 360 / pockets.value.length)
const fills = computed(() => ({ red: '#c62828', black: '#212121', green: '#1b7a3d', ...props.colors }))

// Radii (viewBox -100…100)
const RIM = 100, TRACK = 93, NUM_OUT = 86, NUM_IN = 74, POCKET_IN = 62, LAND = 68

const point = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180
  return `${(r * Math.sin(a)).toFixed(3)} ${(-r * Math.cos(a)).toFixed(3)}`
}
const ring = (start: number, end: number, r1: number, r2: number) =>
  `M ${point(start, r2)} A ${r2} ${r2} 0 0 1 ${point(end, r2)} L ${point(end, r1)} A ${r1} ${r1} 0 0 0 ${point(start, r1)} Z`

let wheelRot = 0
let ballAngle = -20
let ballRadius = TRACK
let anims: Animation[] = []
let current: Promise<RouletteNumber> | null = null

function write() {
  wheelEl.value?.setAttribute('transform', `rotate(${wheelRot})`)
  ballTurn.value?.setAttribute('transform', `rotate(${ballAngle})`)
  ballDrop.value?.setAttribute('transform', `translate(0 ${-ballRadius})`)
}
onMounted(write)

// The ball's fall into the pocket ring: drops, hits the frets a few times, settles
function bounce(u: number) {
  const n1 = 7.5625, d1 = 2.75
  if (u < 1 / d1) return n1 * u * u
  if (u < 2 / d1) return n1 * (u -= 1.5 / d1) * u + 0.75
  if (u < 2.5 / d1) return n1 * (u -= 2.25 / d1) * u + 0.9375
  return n1 * (u -= 2.625 / d1) * u + 0.984375
}

/** Throws the ball; it lands on `number` (or a random pocket) and the promise resolves with it at rest */
function spin(number?: RouletteNumber): Promise<RouletteNumber> {
  if (current) return current
  const list = pockets.value
  let index = number == null ? -1 : list.findIndex((p) => String(p) === String(number))
  if (index < 0) index = randomInt(list.length)
  const result = list[index]!
  const reduce = shouldReduceMotion()
  const duration = reduce ? 600 : props.duration
  const frames = Math.max(2, Math.round(duration / SAMPLE_MS) + 1)

  // The wheel turns clockwise and slows to a stop
  const w0 = wheelRot
  const w1 = w0 + (reduce ? 0 : 360 * 2) + 90 + randomInt(180)
  const wheel = Array.from({ length: frames }, (_, i) => w0 + (w1 - w0) * easeOutQuart(i / (frames - 1)))
  // The ball runs the other way, drops at 45–70% and from then on rides its pocket
  const pocketMid = index * step.value
  const landAt = Math.round((frames - 1) * (reduce ? 0.5 : 0.62))
  const dropAt = Math.round((frames - 1) * (reduce ? 0.2 : 0.42))
  const b0 = ballAngle
  const caught = wheel[landAt]! + pocketMid
  // Counter-clockwise from b0 to the pocket's angle (≡ caught), plus whole turns
  const b1 = b0 - mod(b0 - caught, 360) - (reduce ? 0 : 360 * 6)
  const ball: number[] = []
  const radius: number[] = []
  for (let i = 0; i < frames; i++) {
    if (i <= landAt) ball.push(b0 + (b1 - b0) * easeOutCubic(i / landAt))
    else {
      // A small rattle in the pocket that dies out
      const k = (i - landAt) / Math.max(1, frames - 1 - landAt)
      // In its pocket: carried by the wheel from where it landed (b1 ≡ caught, so no jump, not even whole turns)
      ball.push(b1 + (wheel[i]! - wheel[landAt]!) + Math.sin(k * 30) * 3 * (1 - k) ** 3)
    }
    if (i <= dropAt) radius.push(TRACK)
    else if (i <= landAt) radius.push(TRACK - (TRACK - LAND) * bounce((i - dropAt) / (landAt - dropAt)))
    else radius.push(LAND)
  }
  ball[frames - 1] = b1 + (wheel[frames - 1]! - wheel[landAt]!)

  wheelRot = wheel[frames - 1]!
  ballAngle = ball[frames - 1]!
  ballRadius = LAND
  spinning.value = true
  last.value = null
  announcement.value = locale.gameSpinning
  emit('spin-start', result)
  write()
  anims = [
    playSamples(wheelEl.value, wheel, (v) => ({ transform: `rotate(${v}deg)` })),
    playSamples(ballTurn.value, ball, (v) => ({ transform: `rotate(${v}deg)` })),
    playSamples(ballDrop.value, radius, (v) => ({ transform: `translate(0px, ${-v}px)` })),
  ].filter((a): a is Animation => !!a)
  current = Promise.all(anims.map(animationDone)).then(() => {
    wheelRot = mod(wheelRot, 360)
    ballAngle = mod(ballAngle, 360)
    write()
    anims.forEach((a) => a.cancel())
    anims = []
    spinning.value = false
    current = null
    last.value = result
    const color = rouletteColor(result)
    announcement.value = formatMessage(locale.rouletteResult, { number: String(result), color: colorName(color) }, locale.lang)
    emit('end', result, color)
    return result
  })
  return current
}

const colorName = (c: RouletteColor) => (c === 'red' ? locale.rouletteRed : c === 'black' ? locale.rouletteBlack : locale.rouletteGreen)

/** Ball back on the track, no number marked */
function reset() {
  anims.forEach((a) => a.cancel())
  anims = []
  ballRadius = TRACK
  write()
  spinning.value = false
  current = null
  last.value = null
}

onBeforeUnmount(() => anims.forEach((a) => a.cancel()))
defineExpose({ spin, reset, spinning })
</script>

<template>
  <div
    class="m3-roulette"
    role="img"
    :aria-label="label ?? locale.rouletteLabel"
    :style="size ? { width: `${size}px` } : undefined"
  >
    <svg viewBox="-102 -102 204 204" class="block size-full overflow-visible">
      <defs>
        <radialGradient id="m3-roulette-cone" cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stop-color="var(--color-surface-container-highest)" />
          <stop offset="1" stop-color="var(--color-surface-container-high)" />
        </radialGradient>
      </defs>
      <!-- Bowl and ball track -->
      <circle :r="RIM" class="fill-surface-container-high stroke-outline-variant" stroke-width="1.5" />
      <circle :r="TRACK + 4" class="fill-surface-container-low" />
      <circle :r="NUM_OUT + 1" class="fill-surface-container-high" />

      <g ref="wheelEl">
        <g v-for="(n, i) in pockets" :key="String(n)">
          <path
            :d="ring(i * step - step / 2, i * step + step / 2, NUM_IN, NUM_OUT)"
            :fill="fills[rouletteColor(n)]"
            class="stroke-surface-container-high"
            stroke-width="0.5"
          />
          <path
            :d="ring(i * step - step / 2, i * step + step / 2, POCKET_IN, NUM_IN)"
            :fill="fills[rouletteColor(n)]"
            fill-opacity="0.55"
            class="stroke-outline"
            stroke-width="0.6"
          />
          <text
            :transform="`rotate(${i * step}) translate(0 ${-(NUM_OUT + NUM_IN) / 2})`"
            text-anchor="middle"
            dominant-baseline="central"
            fill="#fff"
            :font-size="pockets.length > 37 ? 5.4 : 5.8"
            font-weight="600"
          >{{ n }}</text>
          <path
            v-if="highlightResult && last !== null && String(last) === String(n)"
            :d="ring(i * step - step / 2, i * step + step / 2, POCKET_IN, NUM_OUT)"
            fill="none"
            class="stroke-primary"
            stroke-width="2"
          />
        </g>
        <circle :r="POCKET_IN" fill="url(#m3-roulette-cone)" class="stroke-outline-variant" stroke-width="0.8" />
        <g v-for="k in 4" :key="k" :transform="`rotate(${k * 90 + 45})`">
          <path d="M -2.2 -8 L 0 -40 L 2.2 -8 Z" class="fill-outline" />
          <circle cy="-40" r="2.6" class="fill-outline" />
        </g>
        <circle r="9" class="fill-outline" />
        <circle r="4.5" class="fill-surface-container-highest" />
      </g>

      <g ref="ballTurn">
        <g ref="ballDrop">
          <circle r="3.4" fill="#fafafa" stroke="#9e9e9e" stroke-width="0.5" />
          <circle r="1.1" cx="-1" cy="-1" fill="#fff" />
        </g>
      </g>
    </svg>
    <div v-if="$slots.center" class="absolute inset-0 flex items-center justify-center"><slot name="center" /></div>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<style>
@layer base {
  .m3-roulette {
    position: relative;
    display: inline-block;
    width: 20rem;
    max-width: 100%;
    aspect-ratio: 1;
  }
}
</style>
