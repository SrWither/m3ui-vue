// Colors of plugins as M3 custom colors: each one gets the four roles (`<name>`, `on-<name>`, `<name>-container`,
// `on-<name>-container`) for light and dark, harmonized with the active palette's seed (its hue nudged toward the
// palette's, as Android does with custom colors and as the library's own success/warning/info are). Written as
// CSS variables on <html>, regenerated when the palette or seed changes. On the server nothing is written: the
// plugin's own theme.css provides defaults (`@theme { --color-boat: … }`), which is also what makes Tailwind
// generate `bg-boat` and friends.
import { effectScope, watch } from 'vue'
import { palettes, SEED_PALETTE, __paletteState } from './useColorPalette'

/** A plugin color: a hex value, or one that isn't harmonized (a brand color that must stay exact) */
export type PluginColor = string | { value: string; harmonize?: boolean }

/** Token name (as in `--color-<name>`) → hex, for each scheme */
export interface CustomColorTokens {
  light: Record<string, string>
  dark: Record<string, string>
}

/**
 * The four roles of a custom color (`name`, `on-name`, `name-container`, `on-name-container`) in light and dark.
 * With `seed`, the color is harmonized toward it (unless `harmonize` is false).
 */
export async function customColorTokens(name: string, color: PluginColor, seed?: string): Promise<CustomColorTokens> {
  const mcu = await import('@material/material-color-utilities')
  const value = typeof color === 'string' ? color : color.value
  const blend = !!seed && (typeof color === 'string' || color.harmonize !== false)
  const c = mcu.customColor(mcu.argbFromHex(seed ?? value), { name, value: mcu.argbFromHex(value), blend })
  const roles = (g: typeof c.light) => ({
    [name]: mcu.hexFromArgb(g.color),
    [`on-${name}`]: mcu.hexFromArgb(g.onColor),
    [`${name}-container`]: mcu.hexFromArgb(g.colorContainer),
    [`on-${name}-container`]: mcu.hexFromArgb(g.onColorContainer),
  })
  return { light: roles(c.light), dark: roles(c.dark) }
}

const registered = new Map<string, PluginColor>()
const STYLE_ID = 'm3-plugin-colors'
let scope: ReturnType<typeof effectScope> | undefined
let generation = 0

/** The seed the active scheme was built from: the seed color, or the named palette's; none for monochrome */
function activeSeed(palette: string, seed: string | undefined): string | undefined {
  if (palette === SEED_PALETTE) return seed
  if (palette === 'monochrome') return undefined
  return palettes.find((p) => p.id === palette)?.seed
}

async function write(palette: string, seed: string | undefined) {
  const id = ++generation
  const source = activeSeed(palette, seed)
  const all = await Promise.all([...registered].map(([name, color]) => customColorTokens(name, color, source)))
  if (id !== generation) return
  const block = (pick: (t: CustomColorTokens) => Record<string, string>) =>
    all.flatMap((t) => Object.entries(pick(t)).map(([k, v]) => `  --color-${k}: ${v};`)).join('\n')
  let el = document.getElementById(STYLE_ID)
  if (!el) {
    el = document.createElement('style')
    el.id = STYLE_ID
    document.head.appendChild(el)
  }
  // Unlayered, so it beats the defaults the plugin declares in Tailwind's @theme (a layer)
  el.textContent = `:root {\n${block((t) => t.light)}\n}\n:root.dark {\n${block((t) => t.dark)}\n}\n`
}

/**
 * Adds colors (name → hex) to the theme as M3 custom colors, harmonized with the active palette and kept in sync
 * with it. `defineM3Plugin({ colors })` calls this. Browser only (does nothing on the server). Names follow the
 * token naming: lowercase with dashes (`boat`, `sea-foam`).
 */
export function registerColors(colors: Record<string, PluginColor>): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve()
  for (const [name, color] of Object.entries(colors)) {
    if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name)) throw new Error(`registerColors: '${name}' isn't a valid token name (lowercase-with-dashes)`)
    registered.set(name, color)
  }
  const { current, activeSeed: seed } = __paletteState
  if (!scope) {
    scope = effectScope(true)
    scope.run(() => watch([current, () => seed.value?.seed], ([p, s]) => void write(p, s)))
  }
  return write(current.value, seed.value?.seed)
}
