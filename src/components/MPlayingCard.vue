<script lang="ts">
export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs'
export type CardRank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'joker'
</script>

<script setup lang="ts">
/**
 * MPlayingCard — a French-suited playing card: corner indices, the pips laid out as on a real deck for 2–10, a big
 * suit for the ace, a framed letter for the court cards (no copyrighted art) and a joker. `faceDown` turns it over
 * with a 3D flip; the back is a pattern in a role color, or yours through `#back`. Clickable cards are buttons,
 * and `selected` lifts one (to pick cards from a hand). Screen readers hear "Queen of hearts" in the app's language.
 *
 * @slot back The card's back
 * @slot face Replaces the whole face (`{ rank, suit }`), for decks of your own
 * @event click Emitted when a clickable card is pressed
 */
import { computed, useAttrs } from 'vue'
import MIcon from './MIcon.vue'
import { formatMessage, useLocale } from '../composables/useLocale'
import { resolveColor } from '../composables/_gameMotion'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    rank: CardRank
    /** Ignored for the joker */
    suit?: CardSuit
    /** Shows the back; changing it flips the card */
    faceDown?: boolean
    /** Width in px (the height follows the 2.5 × 3.5 poker ratio) */
    width?: number
    /** Back color: an M3 role or any CSS color */
    backColor?: string
    /** Lifted, with a primary outline */
    selected?: boolean
    /** A button (also when it has a click listener) */
    clickable?: boolean
    disabled?: boolean
    /** Red suits' color */
    redColor?: string
    /** Black suits' color */
    blackColor?: string
  }>(),
  { suit: 'spades', faceDown: false, width: 96, backColor: 'primary', selected: false, clickable: false, disabled: false, redColor: '#c62828', blackColor: '#1d1b20' },
)

const attrs = useAttrs()
const locale = useLocale()

// U+FE0E asks for the text glyph, not the emoji one
const SYMBOL: Record<CardSuit, string> = { spades: '♠︎', hearts: '♥︎', diamonds: '♦︎', clubs: '♣︎' }
const ink = computed(() => (props.rank === 'joker' ? props.blackColor : props.suit === 'hearts' || props.suit === 'diamonds' ? props.redColor : props.blackColor))
const sym = computed(() => SYMBOL[props.suit])
const height = computed(() => props.width * 1.4)
const asButton = computed(() => props.clickable || 'onClick' in attrs)
const back = computed(() => resolveColor(props.backColor)!)

// Pip positions in % of the face (x, y); the ones below the middle are drawn upside down, as on real cards
const PIPS: Record<string, [number, number][]> = {
  '2': [[50, 18], [50, 82]],
  '3': [[50, 18], [50, 50], [50, 82]],
  '4': [[28, 18], [72, 18], [28, 82], [72, 82]],
  '5': [[28, 18], [72, 18], [50, 50], [28, 82], [72, 82]],
  '6': [[28, 18], [72, 18], [28, 50], [72, 50], [28, 82], [72, 82]],
  '7': [[28, 18], [72, 18], [50, 34], [28, 50], [72, 50], [28, 82], [72, 82]],
  '8': [[28, 18], [72, 18], [50, 34], [28, 50], [72, 50], [50, 66], [28, 82], [72, 82]],
  '9': [[28, 18], [72, 18], [28, 39], [72, 39], [50, 50], [28, 61], [72, 61], [28, 82], [72, 82]],
  '10': [[28, 18], [72, 18], [50, 29], [28, 39], [72, 39], [28, 61], [72, 61], [50, 71], [28, 82], [72, 82]],
}
const pips = computed(() => PIPS[props.rank] ?? [])
const court = computed(() => props.rank === 'J' || props.rank === 'Q' || props.rank === 'K')

const rankName = computed(() => ({ A: locale.playingCardAce, J: locale.playingCardJack, Q: locale.playingCardQueen, K: locale.playingCardKing, joker: locale.playingCardJoker } as Record<string, string>)[props.rank] ?? props.rank)
const suitName = computed(() => ({ spades: locale.playingCardSpades, hearts: locale.playingCardHearts, diamonds: locale.playingCardDiamonds, clubs: locale.playingCardClubs })[props.suit])
const ariaLabel = computed(() =>
  props.faceDown ? locale.playingCardFaceDown : props.rank === 'joker' ? locale.playingCardJoker : formatMessage(locale.playingCardName, { rank: rankName.value, suit: suitName.value }, locale.lang),
)
const fs = (k: number) => `${props.width * k}px`
</script>

<template>
  <component
    :is="asButton ? 'button' : 'div'"
    v-bind="$attrs"
    :type="asButton ? 'button' : undefined"
    :disabled="asButton && disabled ? true : undefined"
    :aria-pressed="asButton ? String(selected) : undefined"
    :role="asButton ? undefined : 'img'"
    :aria-label="ariaLabel"
    class="m3-playing-card rounded-[7%/5%] outline-offset-2 transition-transform duration-200 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary"
    :class="[selected && '-translate-y-3', asButton && !disabled && 'cursor-pointer', disabled && 'opacity-38']"
    :style="{ width: `${width}px`, height: `${height}px`, perspective: `${width * 8}px` }"
  >
    <span class="m3-playing-card-inner relative block size-full" :class="faceDown && 'm3-playing-card-down'">
      <!-- Face -->
      <span
        class="absolute inset-0 overflow-hidden rounded-[7%/5%] border bg-[#fffdf8] shadow-elevation-1"
        :class="selected ? 'border-primary ring-2 ring-primary' : 'border-black/15'"
        style="backface-visibility: hidden"
        :style="{ color: ink }"
      >
        <slot name="face" :rank="rank" :suit="suit">
          <template v-if="rank === 'joker'">
            <span class="absolute flex flex-col items-center font-bold leading-[0.95]" :style="{ top: fs(0.06), left: fs(0.07), fontSize: fs(0.11) }">
              <span v-for="(c, k) in 'JOKER'" :key="k">{{ c }}</span>
            </span>
            <span class="absolute inset-0 flex items-center justify-center"><MIcon name="star" :size="width * 0.5" filled /></span>
          </template>
          <template v-else>
            <!-- Corner indices -->
            <span
              v-for="corner in [0, 1]"
              :key="corner"
              class="absolute flex flex-col items-center font-semibold leading-none"
              :class="corner ? 'rotate-180' : ''"
              :style="corner ? { bottom: fs(0.05), right: fs(0.05), fontSize: fs(0.16) } : { top: fs(0.05), left: fs(0.05), fontSize: fs(0.16) }"
            >
              <span :class="rank === '10' && 'tracking-[-0.08em]'">{{ rank }}</span>
              <span :style="{ fontSize: fs(0.13) }">{{ sym }}</span>
            </span>
            <!-- Center -->
            <span class="absolute" :style="{ inset: `${height * 0.1}px ${width * 0.18}px` }">
              <span v-if="rank === 'A'" class="absolute inset-0 flex items-center justify-center leading-none" :style="{ fontSize: fs(0.5) }">{{ sym }}</span>
              <span
                v-else-if="court"
                class="absolute inset-0 flex flex-col items-center justify-center gap-[4%] rounded-[6%] border-2"
                :style="{ borderColor: 'currentColor', background: 'color-mix(in srgb, currentColor 7%, transparent)' }"
              >
                <span class="font-semibold leading-none" :style="{ fontSize: fs(0.36) }">{{ rank }}</span>
                <span class="leading-none" :style="{ fontSize: fs(0.22) }">{{ sym }}</span>
              </span>
              <span
                v-for="([x, y], i) in pips"
                v-else
                :key="i"
                class="absolute -translate-x-1/2 -translate-y-1/2 leading-none"
                :class="y > 50 && 'rotate-180'"
                :style="{ left: `${x}%`, top: `${y}%`, fontSize: fs(0.2) }"
              >{{ sym }}</span>
            </span>
          </template>
        </slot>
      </span>
      <!-- Back -->
      <span
        class="absolute inset-0 overflow-hidden rounded-[7%/5%] border-[3px] border-white shadow-elevation-1"
        :class="selected && 'ring-2 ring-primary'"
        style="backface-visibility: hidden; transform: rotateY(180deg)"
        :style="{ background: back.fill }"
      >
        <slot name="back">
          <span
            class="absolute inset-[6%] rounded-[5%] opacity-40"
            :style="{
              border: `1.5px solid ${back.text}`,
              backgroundImage: `repeating-linear-gradient(45deg, ${back.text} 0 1.5px, transparent 1.5px 9px), repeating-linear-gradient(-45deg, ${back.text} 0 1.5px, transparent 1.5px 9px)`,
            }"
          />
        </slot>
      </span>
    </span>
  </component>
</template>

<style>
@layer base {
  .m3-playing-card {
    position: relative;
    display: inline-block;
    flex-shrink: 0;
    padding: 0;
    border: 0;
    background: none;
    text-align: start;
    font-family: inherit;
  }
}
.m3-playing-card-inner {
  transform-style: preserve-3d;
  /* M3 emphasized decelerate */
  transition: transform 450ms cubic-bezier(0.05, 0.7, 0.1, 1);
}
.m3-playing-card-down {
  transform: rotateY(180deg);
}
@media (prefers-reduced-motion: reduce) {
  .m3-playing-card-inner { transition: none; }
}
</style>
