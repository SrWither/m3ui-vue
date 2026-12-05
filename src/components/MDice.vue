<script setup lang="ts">
/**
 * MDice — six-sided dice drawn in 3D that tumble and land on their values. `roll([3, 5])` lands on those (from your
 * server, for anything that matters); `roll()` draws them with `crypto.getRandomValues`. The values are a
 * `v-model`; tapping the dice rolls them (`rollOnClick`). Opposite faces add up to 7 like real dice.
 *
 * @event roll-start Emitted with the values the dice will land on
 * @event end Emitted with the values when every die has landed
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { formatMessage, useLocale } from '../composables/useLocale'
import { shouldReduceMotion } from '../composables/motion'
import { SAMPLE_MS } from '../composables/_springAnimation'
import { animationDone, easeOutCubic, randomInt, resolveColor } from '../composables/_gameMotion'

const props = withDefaults(
  defineProps<{
    /** The faces showing (v-model); its length is how many dice there are, unless `count` says otherwise */
    modelValue?: number[]
    /** How many dice (when there's no v-model) */
    count?: number
    /** Edge of a die in px */
    size?: number
    /** Body color: an M3 role or any CSS color (ivory by default, with a red single pip like real dice) */
    color?: string
    /** Pip color; unset, the body's on-color */
    pipColor?: string
    /** Milliseconds a roll lasts */
    duration?: number
    /** Tapping the dice rolls them */
    rollOnClick?: boolean
    disabled?: boolean
  }>(),
  { count: 1, size: 64, color: '#f7f4ec', duration: 1400, rollOnClick: true, disabled: false },
)

const emit = defineEmits<{
  'update:modelValue': [values: number[]]
  'roll-start': [values: number[]]
  end: [values: number[]]
}>()

const locale = useLocale()
const n = computed(() => Math.max(1, props.modelValue?.length || props.count))
const values = ref<number[]>([])
const rolling = ref(false)
const clamp = (v: number) => Math.min(6, Math.max(1, Math.round(v) || 1))

const colors = computed(() => resolveColor(props.color, props.pipColor)!)
const announcement = ref('')
const cubes = ref<HTMLElement[]>([])
const hops = ref<HTMLElement[]>([])

// Cube rotation (rotateZ, then X, then Y) that shows each face at the front
const FACE: Record<number, [number, number]> = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] }
// Where each face sits on the cube, and its pips on a 3×3 grid
const SIDES: { v: number; t: string }[] = [
  { v: 1, t: 'rotateY(0deg)' }, { v: 6, t: 'rotateY(180deg)' }, { v: 3, t: 'rotateY(90deg)' },
  { v: 4, t: 'rotateY(-90deg)' }, { v: 2, t: 'rotateX(90deg)' }, { v: 5, t: 'rotateX(-90deg)' },
]
const PIPS: Record<number, number[]> = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }

const angles: [number, number, number][] = []
const tf = ([z, x, y]: [number, number, number]) => `rotateZ(${z}deg) rotateX(${x}deg) rotateY(${y}deg)`
function place(i: number) {
  const [x, y] = FACE[values.value[i]!]!
  angles[i] = [angles[i]?.[0] ?? (i * 37) % 30 - 15, x, y]
  const el = cubes.value[i]
  if (el) el.style.transform = tf(angles[i]!)
}
onMounted(() => cubes.value.forEach((_, i) => place(i)))

watch(
  () => [props.modelValue, n.value] as const,
  () => {
    values.value = Array.from({ length: n.value }, (_, i) => clamp(props.modelValue?.[i] ?? values.value[i] ?? i % 6 + 1))
    if (!rolling.value) cubes.value.forEach((_, i) => place(i))
  },
  { immediate: true, deep: true },
)

let anims: Animation[] = []
let current: Promise<number[]> | null = null

/** Rolls the dice; they land on `to` (one value per die) or on random faces. Resolves with the values */
function roll(to?: number[]): Promise<number[]> {
  if (current) return current
  if (props.disabled) return Promise.resolve(values.value)
  const target = Array.from({ length: n.value }, (_, i) => (to?.[i] != null ? clamp(to[i]!) : randomInt(6) + 1))
  const reduce = shouldReduceMotion()
  rolling.value = true
  announcement.value = locale.diceRolling
  emit('roll-start', target)
  anims = []
  cubes.value.forEach((el, i) => {
    const from = angles[i] ?? [0, 0, 0]
    const [fx, fy] = FACE[target[i]!]!
    const spins = reduce ? 0 : 2 + randomInt(2)
    const dir = () => (randomInt(2) ? 1 : -1)
    // Any whole number of turns lands on the same face: more turns, more tumbling
    const to3: [number, number, number] = [
      from[0] + (reduce ? 0 : dir() * (90 + randomInt(3) * 90)) + randomInt(31) - 15,
      fx + (reduce ? 0 : 360 * (spins + 1) * dir()),
      fy + (reduce ? 0 : 360 * (spins + 1) * dir()),
    ]
    const time = (reduce ? 300 : props.duration) + i * (reduce ? 0 : 120)
    const frames = Math.max(2, Math.round(time / SAMPLE_MS) + 1)
    const keys: Keyframe[] = []
    const hopKeys: Keyframe[] = []
    for (let k = 0; k < frames; k++) {
      const u = k / (frames - 1)
      const e = easeOutCubic(u)
      keys.push({ transform: tf([0, 1, 2].map((j) => from[j]! + (to3[j]! - from[j]!) * e) as [number, number, number]) })
      // Thrown up, two bounces on the table
      const hop = reduce ? 0 : u < 0.45 ? Math.sin((u / 0.45) * Math.PI) * 1 : u < 0.75 ? Math.sin(((u - 0.45) / 0.3) * Math.PI) * 0.3 : Math.sin(((u - 0.75) / 0.25) * Math.PI) * 0.08
      hopKeys.push({ transform: `translateY(${-hop * props.size * 0.9}px)` })
    }
    angles[i] = to3
    el.style.transform = tf(to3)
    const a = el.animate?.(keys, { duration: (frames - 1) * SAMPLE_MS, easing: 'linear' })
    const b = hops.value[i]?.animate?.(hopKeys, { duration: (frames - 1) * SAMPLE_MS, easing: 'linear' })
    for (const x of [a, b]) if (x) { x.finished.catch(() => {}); anims.push(x) }
  })
  values.value = target
  current = Promise.all(anims.map(animationDone)).then(() => {
    anims.forEach((a) => a.cancel())
    anims = []
    // Keep the angles small so the next roll doesn't start from thousands of degrees
    angles.forEach((a, i) => { angles[i] = [a[0] % 360, FACE[target[i]!]![0], FACE[target[i]!]![1]]; place(i) })
    rolling.value = false
    current = null
    announcement.value = formatMessage(locale.diceResult, { values: target.join(', '), total: String(target.reduce((s, v) => s + v, 0)) }, locale.lang)
    emit('update:modelValue', target)
    emit('end', target)
    return target
  })
  return current
}

onBeforeUnmount(() => anims.forEach((a) => a.cancel()))
defineExpose({ roll, rolling })

const label = computed(() => formatMessage(locale.diceShowing, { values: values.value.join(', ') }, locale.lang))
</script>

<template>
  <component
    :is="rollOnClick ? 'button' : 'div'"
    :type="rollOnClick ? 'button' : undefined"
    class="m3-dice rounded-md outline-offset-4 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary"
    :class="rollOnClick && !disabled && 'cursor-pointer'"
    :disabled="rollOnClick && (disabled || rolling) ? true : undefined"
    :aria-label="rollOnClick ? `${locale.diceRoll}. ${label}` : label"
    :role="rollOnClick ? undefined : 'img'"
    :style="{ gap: `${size * 0.45}px`, padding: `${size * 0.25}px` }"
    @click="rollOnClick && roll()"
  >
    <span v-for="(_, i) in values" :key="i" ref="hops" class="block" :style="{ width: `${size}px`, height: `${size}px`, perspective: `${size * 8}px` }">
      <span ref="cubes" class="relative block size-full" style="transform-style: preserve-3d">
        <span
          v-for="side in SIDES"
          :key="side.v"
          class="absolute inset-0 grid grid-cols-3 grid-rows-3 rounded-[18%] border border-black/10"
          :style="{
            transform: `${side.t} translateZ(${size / 2}px)`,
            background: colors.fill,
            padding: `${size * 0.14}px`,
            gap: `${size * 0.04}px`,
            backfaceVisibility: 'hidden',
            boxShadow: 'inset 0 0 0 1px rgb(255 255 255 / 0.15), inset 0 -6px 10px rgb(0 0 0 / 0.08)',
          }"
        >
          <span v-for="cell in 9" :key="cell" class="flex items-center justify-center">
            <span v-if="PIPS[side.v]!.includes(cell - 1)" class="block aspect-square w-[78%] rounded-full" :style="{ background: side.v === 1 && color === '#f7f4ec' && !pipColor ? '#c62828' : colors.text }" />
          </span>
        </span>
      </span>
    </span>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </component>
</template>

<style>
@layer base {
  .m3-dice {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    border: 0;
    background: none;
  }
}
</style>
