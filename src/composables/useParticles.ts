// Particles on tsParticles (an optional peer dependency, imported only from the /particles entry): presets in the
// theme's colors that follow theme and palette changes, sized to their element instead of the page, paused under
// reduced motion. The engine is loaded with a dynamic import on mount, so nothing runs on the server.
import { onMounted, onBeforeUnmount, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref, type ShallowRef } from 'vue'
import type { Container, Engine, ISourceOptions } from '@tsparticles/engine'
import { shouldReduceMotion } from './motion'

export type ParticlesPreset = 'links' | 'snow' | 'bubbles' | 'stars' | 'none'

export interface ParticlesOptions {
  /** Starting look. `links`: dots joined by lines; `snow`; `bubbles` rising; `stars` twinkling. `none`: only `options` */
  preset?: ParticlesPreset
  /** tsParticles options, merged over the preset (objects deeply, arrays and values replaced) */
  options?: ISourceOptions
  /** Particle color: a CSS color or `--color-*` token name like `primary`; a list gives each particle one of them. Default `primary` */
  color?: string | string[]
  /** Line color for `links`. Default `primary` */
  linkColor?: string
  /** React to the pointer: grab lines on hover (`links`), push particles on click. Default true for `links` */
  interactive?: boolean
  /** Cover the whole page behind the content instead of the element. Default false */
  fullScreen?: boolean
  /** Stop the animation. Reduced motion pauses it too (one still frame) */
  paused?: boolean
}

export interface UseParticles {
  /** The tsParticles container once loaded (`undefined` before mount and on the server) */
  container: ShallowRef<Container | undefined>
  /** Rebuild with the current options (after changing something the watchers can't see) */
  refresh: () => Promise<void>
  pause: () => void
  play: () => void
}

let enginePromise: Promise<Engine> | undefined

/** The shared engine with the slim bundle registered (once per page) */
function loadEngine(): Promise<Engine> {
  enginePromise ??= (async () => {
    const [{ tsParticles }, { loadSlim }] = await Promise.all([import('@tsparticles/engine'), import('@tsparticles/slim')])
    await loadSlim(tsParticles)
    return tsParticles
  })()
  return enginePromise
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** Deep merge for plain objects; arrays and other values from `b` replace `a`'s */
export function mergeParticlesOptions<T>(a: T, b: unknown): T {
  if (!isObject(a) || !isObject(b)) return (b === undefined ? a : b) as T
  const out: Record<string, unknown> = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = mergeParticlesOptions(out[k], v)
  return out as T
}

/** A token name (`primary`, `on-surface`…) read from the element's CSS, or the value itself as a CSS color */
function resolveColor(el: Element, value: string): string {
  if (/^[a-z]+(-[a-z]+)*$/.test(value)) {
    const v = getComputedStyle(el).getPropertyValue(`--color-${value}`).trim()
    if (v) return v
  }
  return value
}

/** The preset's options in the given colors */
export function particlesPreset(preset: ParticlesPreset, color: string | string[], linkColor: string, interactive: boolean): ISourceOptions {
  const hover = interactive ? { enable: true, mode: preset === 'links' ? 'grab' : 'bubble' } : { enable: false }
  const click = interactive ? { enable: true, mode: 'push' } : { enable: false }
  const interactivity = {
    events: { onHover: hover, onClick: click },
    modes: { grab: { distance: 160, links: { opacity: 0.6 } }, push: { quantity: 3 }, bubble: { distance: 120, size: 8, duration: 0.4, opacity: 0.9 } },
  }
  switch (preset) {
    case 'links':
      return {
        particles: {
          number: { value: 50, density: { enable: true, width: 400, height: 400 } },
          paint: { color: { value: color } },
          links: { enable: true, color: linkColor, distance: 120, opacity: 0.4, width: 1 },
          move: { enable: true, speed: 1.2, outModes: { default: 'bounce' } },
          size: { value: { min: 1.5, max: 3 } },
          opacity: { value: 0.8 },
        },
        interactivity,
      }
    case 'snow':
      return {
        particles: {
          number: { value: 60, density: { enable: true, width: 400, height: 400 } },
          paint: { color: { value: color } },
          move: { enable: true, direction: 'bottom', speed: { min: 0.4, max: 1.4 }, straight: false, outModes: { default: 'out' } },
          wobble: { enable: true, distance: 8, speed: 6 },
          size: { value: { min: 1, max: 4 } },
          opacity: { value: { min: 0.4, max: 0.9 } },
        },
        interactivity,
      }
    case 'bubbles':
      return {
        particles: {
          number: { value: 15, density: { enable: true, width: 400, height: 400 } },
          paint: { color: { value: color }, stroke: { width: 1, color: { value: Array.isArray(color) ? color[0] : color } } },
          move: { enable: true, direction: 'top', speed: { min: 0.5, max: 1.6 }, outModes: { default: 'out' } },
          size: { value: { min: 4, max: 18 } },
          opacity: { value: { min: 0.15, max: 0.45 } },
        },
        interactivity,
      }
    case 'stars':
      return {
        particles: {
          number: { value: 80, density: { enable: true, width: 400, height: 400 } },
          paint: { color: { value: color } },
          move: { enable: true, speed: 0.15, random: true, outModes: { default: 'out' } },
          size: { value: { min: 0.5, max: 2 } },
          opacity: { value: { min: 0.1, max: 1 }, animation: { enable: true, speed: 0.8, sync: false } },
        },
        interactivity,
      }
    default:
      return {}
  }
}

/**
 * Particles drawn into `target` (an element ref): starts on mount, rebuilt when `options` (a getter, ref or
 * reactive source) or the theme/palette change, destroyed on unmount. `MParticles` is this as a component.
 *
 * ```ts
 * const el = ref<HTMLElement>()
 * const { container } = useParticles(el, () => ({ preset: 'snow', color: 'on-primary' }))
 * ```
 */
export function useParticles(
  target: Ref<HTMLElement | null | undefined>,
  options: MaybeRefOrGetter<ParticlesOptions> = {},
): UseParticles {
  const container = shallowRef<Container>()
  const read = (): ParticlesOptions => toValue(options) ?? {}
  let alive = false
  let observer: MutationObserver | undefined
  let run = 0
  let colorKey = ''
  const colorsFor = (el: Element, o: ParticlesOptions) => {
    const c = o.color ?? 'primary'
    return Array.isArray(c) ? c.map((v) => resolveColor(el, v)) : resolveColor(el, c)
  }
  const colorsOf = (el: Element, o: ParticlesOptions) =>
    String(colorsFor(el, o)) + '|' + resolveColor(el, o.linkColor ?? 'primary')

  async function build() {
    const el = target.value
    if (!el || !alive) return
    const id = ++run
    const o = read()
    colorKey = colorsOf(el, o)
    const preset = o.preset ?? 'links'
    const base = particlesPreset(
      preset,
      colorsFor(el, o),
      resolveColor(el, o.linkColor ?? 'primary'),
      o.interactive ?? preset === 'links',
    )
    const full = mergeParticlesOptions<ISourceOptions>(
      { ...base, background: { color: 'transparent' }, detectRetina: true, fpsLimit: 120, fullScreen: { enable: !!o.fullScreen, zIndex: -1 } },
      o.options,
    )
    const engine = await loadEngine()
    if (id !== run || !alive) return
    container.value?.destroy()
    const c = await engine.load({ element: el, options: full })
    if (id !== run || !alive) {
      c?.destroy()
      return
    }
    container.value = c
    if (o.paused || shouldReduceMotion()) c?.pause()
  }

  onMounted(() => {
    alive = true
    void build()
    // Colors come from the theme: rebuild when the scheme or palette changes
    observer = new MutationObserver(() => {
      const el = target.value
      if (el && colorsOf(el, read()) !== colorKey) void build()
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-palette', 'style'] })
  })

  // Pausing doesn't need a rebuild; everything else does
  watch(
    () => {
      const { paused, ...rest } = read()
      return JSON.stringify(rest)
    },
    () => void build(),
  )
  watch(
    () => read().paused,
    (p) => (p || shouldReduceMotion() ? container.value?.pause() : container.value?.play()),
  )

  onBeforeUnmount(() => {
    alive = false
    run++
    observer?.disconnect()
    container.value?.destroy()
    container.value = undefined
  })

  return {
    container,
    refresh: build,
    pause: () => container.value?.pause(),
    play: () => container.value?.play(),
  }
}
