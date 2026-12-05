<script lang="ts">
export type CoinSide = 'heads' | 'tails'
</script>

<script setup lang="ts">
/**
 * MCoinFlip — a coin tossed in 3D that lands heads or tails. `flip('tails')` lands on that side; `flip()` draws it
 * with `crypto.getRandomValues`. The side showing is a `v-model`. The faces are an icon and a word by default, or
 * anything through `#heads` / `#tails` (a logo, a team's crest, a photo).
 *
 * @slot heads The heads face
 * @slot tails The tails face
 * @event flip-start Emitted with the side the coin will land on
 * @event end Emitted with the side once it has landed
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import MIcon from './MIcon.vue'
import { formatMessage, useLocale } from '../composables/useLocale'
import { shouldReduceMotion } from '../composables/motion'
import { SAMPLE_MS } from '../composables/_springAnimation'
import { animationDone, easeOutCubic, randomInt, resolveColor } from '../composables/_gameMotion'


const props = withDefaults(
  defineProps<{
    /** The side showing (v-model) */
    modelValue?: CoinSide
    /** Diameter in px */
    size?: number
    /** Coin color: an M3 role or any CSS color (gold by default) */
    color?: string
    /** Icon on heads (unset with a `#heads` slot) */
    headsIcon?: string
    /** Icon on tails */
    tailsIcon?: string
    /** Milliseconds in the air */
    duration?: number
    /** Tapping the coin tosses it */
    flipOnClick?: boolean
    disabled?: boolean
  }>(),
  { modelValue: 'heads', size: 96, color: '#d9a92e', headsIcon: 'crown', tailsIcon: 'eco', duration: 1600, flipOnClick: true, disabled: false },
)

const emit = defineEmits<{
  'update:modelValue': [side: CoinSide]
  'flip-start': [side: CoinSide]
  end: [side: CoinSide]
}>()

const locale = useLocale()
const coin = ref<HTMLElement>()
const air = ref<HTMLElement>()
const side = ref<CoinSide>(props.modelValue)
const flipping = ref(false)
const announcement = ref('')
const colors = computed(() => resolveColor(props.color)!)
const sideName = (s: CoinSide) => (s === 'heads' ? locale.coinHeads : locale.coinTails)
// Thickness: the faces sit at ±half of it, with discs stacked between them (under 1px apart, so they read as one
// solid edge) for the rim seen while it turns
const thickness = computed(() => Math.max(3, props.size * 0.08))
const edgeLayers = computed(() => {
  const t = thickness.value
  const n = Math.min(24, Math.ceil(t / 0.75))
  return Array.from({ length: n - 1 }, (_, i) => ({ z: -t / 2 + ((i + 1) * t) / n, shade: 62 + Math.round(10 * Math.sin(((i + 1) / n) * Math.PI)) }))
})

let angle = props.modelValue === 'tails' ? 180 : 0
const write = () => { if (coin.value) coin.value.style.transform = `rotateX(${angle}deg)` }
onMounted(write)
watch(() => props.modelValue, (v) => {
  if (flipping.value || v === side.value) return
  side.value = v
  angle = v === 'tails' ? 180 : 0
  write()
})

let anims: Animation[] = []
let current: Promise<CoinSide> | null = null

/** Tosses the coin; it lands on `result` or a random side. Resolves with the side */
function flip(result?: CoinSide): Promise<CoinSide> {
  if (current) return current
  if (props.disabled) return Promise.resolve(side.value)
  const to: CoinSide = result ?? (randomInt(2) ? 'heads' : 'tails')
  const reduce = shouldReduceMotion()
  const from = angle
  const base = Math.ceil(from / 360) * 360
  angle = base + (reduce ? 0 : 360 * (5 + randomInt(2))) + (to === 'tails' ? 180 : 0)
  if (angle === from) angle += 360
  const time = reduce ? 300 : props.duration
  const frames = Math.max(2, Math.round(time / SAMPLE_MS) + 1)
  const turn: Keyframe[] = []
  const toss: Keyframe[] = []
  for (let k = 0; k < frames; k++) {
    const u = k / (frames - 1)
    turn.push({ transform: `rotateX(${from + (angle - from) * easeOutCubic(Math.min(1, u * 1.05))}deg)` })
    // Up and down on a parabola, a little bounce at the end, bigger at the top (closer to the eye)
    const h = reduce ? 0 : u < 0.85 ? 4 * (u / 0.85) * (1 - u / 0.85) : Math.sin(((u - 0.85) / 0.15) * Math.PI) * 0.06
    toss.push({ transform: `translateY(${-h * props.size * 1.6}px) scale(${1 + h * 0.25})` })
  }
  flipping.value = true
  announcement.value = locale.coinFlipping
  emit('flip-start', to)
  write()
  const dur = (frames - 1) * SAMPLE_MS
  anims = [coin.value?.animate?.(turn, { duration: dur, easing: 'linear' }), air.value?.animate?.(toss, { duration: dur, easing: 'linear' })]
    .filter((a): a is Animation => !!a)
  anims.forEach((a) => a.finished.catch(() => {}))
  current = Promise.all(anims.map(animationDone)).then(() => {
    anims.forEach((a) => a.cancel())
    anims = []
    angle = to === 'tails' ? 180 : 0
    write()
    side.value = to
    flipping.value = false
    current = null
    announcement.value = formatMessage(locale.gameResult, { result: sideName(to) }, locale.lang)
    emit('update:modelValue', to)
    emit('end', to)
    return to
  })
  return current
}

onBeforeUnmount(() => anims.forEach((a) => a.cancel()))
defineExpose({ flip, flipping })
</script>

<template>
  <component
    :is="flipOnClick ? 'button' : 'div'"
    :type="flipOnClick ? 'button' : undefined"
    class="m3-coin-flip rounded-full outline-offset-4 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary"
    :class="flipOnClick && !disabled && 'cursor-pointer'"
    :disabled="flipOnClick && (disabled || flipping) ? true : undefined"
    :aria-label="flipOnClick ? `${locale.coinFlip}. ${sideName(side)}` : sideName(side)"
    :role="flipOnClick ? undefined : 'img'"
    :style="{ width: `${size}px`, height: `${size}px`, perspective: `${size * 6}px` }"
    @click="flipOnClick && flip()"
  >
    <span ref="air" class="block size-full">
      <span ref="coin" class="relative block size-full" style="transform-style: preserve-3d">
        <span
          v-for="(l, k) in edgeLayers"
          :key="`edge${k}`"
          class="absolute inset-0 rounded-full"
          :style="{ transform: `translateZ(${l.z}px)`, background: `color-mix(in srgb, ${colors.fill} ${l.shade}%, black)` }"
        />
        <span
          v-for="face in (['heads', 'tails'] as const)"
          :key="face"
          class="absolute inset-0 flex flex-col items-center justify-center rounded-full"
          :style="{
            transform: `${face === 'tails' ? 'rotateX(180deg) ' : ''}translateZ(${thickness / 2}px)`,
            backfaceVisibility: 'hidden',
            background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${colors.fill} 60%, white), ${colors.fill} 55%, color-mix(in srgb, ${colors.fill} 75%, black))`,
            color: colors.text,
            boxShadow: `inset 0 0 0 ${size * 0.06}px color-mix(in srgb, ${colors.fill} 80%, black), inset 0 0 0 ${size * 0.08}px color-mix(in srgb, ${colors.fill} 70%, white)`,
          }"
        >
          <slot :name="face">
            <MIcon :name="face === 'heads' ? headsIcon : tailsIcon" :size="size * 0.38" />
            <span class="font-semibold uppercase tracking-wider" :style="{ fontSize: `${Math.max(9, size * 0.11)}px` }">{{ sideName(face) }}</span>
          </slot>
        </span>
      </span>
    </span>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </component>
</template>

<style>
@layer base {
  .m3-coin-flip {
    display: inline-block;
    border: 0;
    padding: 0;
    background: none;
  }
}
</style>
