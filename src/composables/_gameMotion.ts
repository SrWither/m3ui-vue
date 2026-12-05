import { SAMPLE_MS, sampleAt } from './_springAnimation'

/*
 * Internal (not exported from index.ts): motion and randomness shared by the game components (MSpinWheel,
 * MRoulette, MSlotMachine, MDice, MCoinFlip, MPlayingCard).
 *
 * A spin that has to stop exactly on a result isn't a spring: it's a deceleration to a known end. The curve is
 * sampled up front (one sample per 60Hz frame) and played as a linear Web Animation, like _springAnimation's
 * springs, so the compositor runs it; `sampleAt(samples, anim.currentTime)` reads where it is (for ticks).
 *
 * The components never decide a result that matters: they take it (`spin(index)`), and only pick one themselves
 * when none is given, with crypto.getRandomValues. Money games should pass the server's result.
 */

/** Friction-like stop: fast start, long slow end */
export const easeOutQuart = (t: number) => 1 - (1 - t) ** 4
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3
/** Ends past the target and comes back (a reel landing) */
export const easeOutBack = (t: number, s = 1.2) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2

/** `from` → `to` over `duration` ms on `ease`, one sample per 60Hz frame; the last one is exactly `to` */
export function easeSamples(from: number, to: number, duration: number, ease: (t: number) => number = easeOutQuart): number[] {
  const n = Math.max(2, Math.round(duration / SAMPLE_MS) + 1)
  const out: number[] = []
  for (let i = 0; i < n; i++) out.push(from + (to - from) * ease(i / (n - 1)))
  out[n - 1] = to
  return out
}

/** A uniform number in [0, 1), from crypto when there is one */
export function randomUnit(): number {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined
  if (c?.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32
  return Math.random()
}

/** An integer in [0, n) */
export const randomInt = (n: number) => Math.floor(randomUnit() * n)

/** An index picked with probability proportional to its weight (non-positive weights never win) */
export function pickWeighted(weights: number[]): number {
  const total = weights.reduce((s, w) => s + Math.max(0, w), 0)
  if (total <= 0) return randomInt(weights.length)
  let r = randomUnit() * total
  for (let i = 0; i < weights.length; i++) {
    r -= Math.max(0, weights[i]!)
    if (r < 0) return i
  }
  return weights.length - 1
}

/**
 * Calls `step(value)` every frame with the value `anim` has now, until it finishes or is cancelled; returns a
 * stop function. For side effects that follow a compositor animation (ticks, a flapper), not for styles.
 */
export function followSamples(anim: Animation | null, samples: number[], step: (value: number) => void): () => void {
  if (!anim || typeof requestAnimationFrame === 'undefined') return () => {}
  let raf = 0
  const frame = () => {
    step(sampleAt(samples, anim.currentTime))
    if (anim.playState === 'running' || anim.playState === 'pending' as AnimationPlayState) raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return () => cancelAnimationFrame(raf)
}

/** Resolves when `anim` ends (or right away without one) */
export const animationDone = (anim: Animation | null | undefined) =>
  anim ? anim.finished.then(() => undefined, () => undefined) : Promise.resolve()

/** n wrapped into [0, m) */
export const mod = (n: number, m: number) => ((n % m) + m) % m

/** M3 roles a game component accepts as a color name; anything else is used as a CSS color */
const ROLES = new Set([
  'primary', 'primary-container', 'secondary', 'secondary-container', 'tertiary', 'tertiary-container',
  'error', 'error-container', 'success', 'success-container', 'warning', 'warning-container', 'info', 'info-container',
  'surface', 'surface-container-lowest', 'surface-container-low', 'surface-container', 'surface-container-high',
  'surface-container-highest', 'surface-variant', 'inverse-surface', 'inverse-primary',
])

/** A role name (`'primary-container'`) or any CSS color, as a CSS value; plus the text color that goes on it */
export function resolveColor(color: string | undefined, text?: string): { fill: string; text: string } | null {
  if (!color) return null
  if (ROLES.has(color)) {
    const on = color === 'inverse-primary' ? 'primary' : color === 'inverse-surface' ? 'inverse-on-surface'
      : color.startsWith('surface') ? 'on-surface' : `on-${color}`
    return { fill: `var(--color-${color})`, text: text ? (resolveColor(text)?.fill ?? text) : `var(--color-${on})` }
  }
  return { fill: color, text: text ? (resolveColor(text)?.fill ?? text) : contrastText(color) }
}

/** Black or white text for a hex/rgb color (unknown formats get the theme's on-surface) */
function contrastText(color: string): string {
  let r: number, g: number, b: number
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(color.trim())
  if (hex) {
    const h = hex[1]!.length === 3 ? hex[1]!.replace(/./g, '$&$&') : hex[1]!
    r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16)
  } else if (rgb) {
    r = +rgb[1]!; g = +rgb[2]!; b = +rgb[3]!
  } else return 'var(--color-on-surface)'
  const lin = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) > 0.22 ? '#1d1b20' : '#ffffff'
}
