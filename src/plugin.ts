import type { App, MaybeRef } from 'vue'
import type { Palette, PaletteId } from './composables/useColorPalette'
import { __defaultContrast, __defaultPalette, __defaultSeed, __forcePalette, palettes } from './composables/useColorPalette'
import type { ContrastLevel } from './composables/useColorPalette'
import type { SeedOptions } from './composables/dynamicColor'
import { syncThemeColor } from './composables/_themeColor'
import type { M3Locale } from './composables/useLocale'
import { M3_LOCALE_KEY, __setAppLocale } from './composables/useLocale'
import { M3_PLUGIN_LOCALES_KEY, __setAppPluginLocales, type PluginLocales } from './composables/pluginLocale'
import type { Plugin } from 'vue'
import { vRipple } from './directives/vRipple'
import { vReveal } from './directives/vReveal'
import { vStateLayer } from './directives/vStateLayer'
import { vTooltip } from './directives/vTooltip'
import { vFocusRing } from './directives/vFocusRing'
import { vScrollElevation } from './directives/vScrollElevation'
import { vLongPress } from './directives/vLongPress'
import { vSwipe } from './directives/vSwipe'
import { vClickOutside } from './directives/vClickOutside'
import { vSkeleton } from './directives/vSkeleton'
import { vSparkle } from './directives/vSparkle'
import { M3_HYDRATING_KEY } from './composables/_hydration'
import { M3_DIR_KEY } from './composables/_rtl'
import { M3_INITIAL_STATE_KEY, enableCookies, readCookie, trackViewport, writeCookie, type M3InitialState, type ResolvedInitialState } from './composables/_ssrState'
import { THEME_KEY, setStoragePrefix, storageKey } from './composables/_storageKeys'
import type { Theme } from './composables/useTheme'
import { CONTRAST_KEY, PALETTE_KEY, SEED_PALETTE } from './composables/useColorPalette'

export interface M3UIOptions {
  palette?: PaletteId | (string & {})
  /**
   * Set to `false` to make `palette` a hard default that always wins on boot, ignoring
   * whatever is already stored in localStorage, and to stop future `useColorPalette().set()`
   * calls from persisting either. Palette switching still works live within the session
   * (`set()` still applies immediately) — only the "remember it for next time" part is disabled.
   * Defaults to `true`, matching prior behavior (`palette` only seeds the very first visit,
   * and any later choice persists and wins over it).
   */
  persistPalette?: boolean
  /**
   * Palettes of your own, added to `useColorPalette().palettes` so palette pickers built from
   * that list show them. An entry whose `id` matches a built-in palette replaces it. Each one
   * still needs its CSS: `[data-palette='<id>'] { --color-primary: ...; }` plus a
   * `[data-palette='<id>'].dark { ... }` block, overriding the same tokens as `palettes.css`.
   */
  customPalettes?: Palette[]
  /**
   * Generate the whole color scheme (light and dark) from one color instead of using a named palette: Google's
   * dynamic color, the way Android builds a theme from a wallpaper. `palette` wins when both are given, and like
   * `palette` it's only the first-visit default unless `persistPalette` is `false`.
   */
  seed?: string
  /** How `seed` becomes a scheme: `variant` (`'tonal-spot'` by default) and `contrast` (0 standard, 0.5 medium, 1 high). */
  seedOptions?: SeedOptions
  /**
   * M3's contrast level: `'standard'`, `'medium'`, `'high'`, or `'system'` (follows the OS's `prefers-contrast`).
   * Like `palette`, only the first-visit default unless `persistPalette` is `false`. Built-in palettes need
   * `@m3ui-vue/m3ui-vue/palettes-contrast` imported for medium and high; seed palettes are regenerated.
   */
  contrast?: ContrastLevel
  locale?: MaybeRef<Partial<M3Locale>>
  /**
   * Strings of plugins (packages made with `@m3ui-vue/m3ui-vue/kit`) in the app's language, by the plugin's
   * namespace: `{ boats: { anchor: 'Fondear' } }`. Changes any of a plugin's strings, or translates it to a
   * language it doesn't ship. A ref switches them live with the app's locale.
   */
  pluginLocales?: MaybeRef<PluginLocales>
  /**
   * Plugins to install with the library: `defineM3Plugin()` packages (or any Vue plugin), each given to
   * `app.use()`. A `[plugin, options]` pair passes options to it.
   */
  plugins?: (Plugin | [Plugin, unknown])[]
  /**
   * Keep `<meta name="theme-color">` (the color phones give the browser bar and status bar) in sync with a color
   * role of the active palette, following palette, seed and dark mode changes. `'surface'` matches a top app
   * bar, as Material apps on Android do; any role name works (`'primary'`, `'surface-container'`…). Off by default:
   * when set, the library owns that meta (it's created if missing, and a light/dark `media` pair becomes one).
   * Note that Chrome and Samsung Internet on Android ignore it in a regular tab while the system is in dark
   * mode (they keep their own dark bar); installed apps (PWA) still get it.
   */
  themeColor?: 'surface' | 'surface-container' | 'primary' | (string & {})
  /**
   * Server-side rendering: tells the components whether the app is still hydrating the server's HTML (Nuxt's
   * `() => nuxtApp.isHydrating`, which `@m3ui-vue/nuxt` passes). The adaptive layouts (`MNavigationSuite`,
   * `MListDetail`, `MSupportingPane`) and `useWindowSizeClass()` then render their first frame at the server's size
   * (compact: it has no window) so it matches the HTML, and adapt once mounted.
   */
  isHydrating?: () => boolean
  /**
   * Also keep the theme, the palette and the contrast level in cookies (`m3-theme`, `m3-palette`, `m3-contrast`,
   * a year, `SameSite=Lax`), and the window's size (`m3-viewport`, `<width>x<height>`), so a server can read them
   * and render with the user's choice and for their screen through `initialState`.
   */
  cookies?: boolean
  /**
   * A prefix for every key the library stores in localStorage and cookies (`'admin'` → `admin-m3-theme`,
   * `admin-m3-palette`…), so apps served from the same origin under different paths (`example.com/admin`,
   * `example.com/shop`) each keep their own theme, palette, contrast and recent colors/emoji instead of sharing them.
   * Letters, digits, `-` and `_` (it's also part of the cookie names). Pass the same one to `themeInitScript()` and
   * `viewportFromHeaders()` when you use them.
   */
  storagePrefix?: string
  /**
   * Server-side rendering: the user's theme, palette and contrast as the server knows them (from the cookies that
   * `cookies` writes), on the server and on the client alike. `useTheme()` and `useColorPalette()` report them on
   * the server, and on the client while hydrating (with `isHydrating`), so what's rendered from them matches the
   * server's HTML. What's missing falls back to this plugin's defaults, like a first visit. With `viewport`, the
   * adaptive layouts (`MNavigationSuite`, `MListDetail`, `MSupportingPane`) and `useWindowSizeClass()` render for
   * that window size instead of compact.
   */
  initialState?: M3InitialState
  /**
   * Server-side rendering of a right-to-left app: the page's reading direction (the `dir` its `<html>` gets). The
   * server has no page to read it from, so without it what's placed by the direction at render time (which edge
   * `MNavigationDrawer` sits on) renders left to right there and jumps once hydrated. Not needed in an app rendered
   * only in the browser, where the components read `dir` from the page; a `dir` set on an inner element is still
   * followed by layout either way.
   */
  dir?: 'ltr' | 'rtl'
  /**
   * `false` turns off the press ripple everywhere (buttons, chips, cards, list and menu items, selection
   * controls, `v-ripple`), leaving the state layer as the only press feedback. Same as `data-m3-ripple="off"`
   * on `<html>`, which a server-rendered page can set itself.
   */
  ripple?: boolean
  /**
   * The app's motion scheme (M3 asks for one per product): `'standard'` (default) or `'expressive'`, bouncier
   * springs for sheets, drawers, menus and the other components that follow it. Components that are Expressive by
   * design (FAB menu, loading indicator) keep their own. Same as `data-m3-motion-scheme` on `<html>`.
   */
  motionScheme?: 'standard' | 'expressive'
  /**
   * `'always'` cuts animations down as if the user had turned on "reduce motion", whatever the device says (an
   * in-app setting, a kiosk). `'system'` (default) follows the device. Same as `data-m3-motion="reduce"` on `<html>`.
   */
  reducedMotion?: 'system' | 'always'
}

function readStored(key: string): string | null {
  try { return localStorage.getItem(storageKey(key)) } catch { return null }
}

const THEMES: readonly Theme[] = ['light', 'dark', 'system']
const CONTRASTS: readonly string[] = ['standard', 'medium', 'high', 'system']

/** `initialState` with what it lacks (or holds invalid, cookies being user input) taken from the plugin's defaults,
 * by the same rules as the client: a stored choice wins unless `persistPalette` is false. */
function resolveInitialState(options: M3UIOptions): ResolvedInitialState {
  const state = options.initialState ?? {}
  const forced = options.persistPalette === false
  const fallbackPalette = options.palette ?? (options.seed ? SEED_PALETTE : 'purple')
  const contrast = state.contrast && CONTRASTS.includes(state.contrast) ? state.contrast : undefined
  const size = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n > 0 && n < 100_000
  const viewport = state.viewport && size(state.viewport.width) && size(state.viewport.height) ? state.viewport : undefined
  return {
    viewport,
    host: typeof state.host === 'string' && state.host ? state.host.toLowerCase() : undefined,
    theme: state.theme && THEMES.includes(state.theme) ? state.theme : 'system',
    palette: forced ? fallbackPalette : state.palette || fallbackPalette,
    contrast: (forced && options.contrast) || contrast || options.contrast || 'standard',
  }
}

export function createM3UI(options: M3UIOptions = {}) {
  return {
    install(app: App) {
      app.directive('ripple', vRipple)
      app.directive('reveal', vReveal)
      app.directive('state-layer', vStateLayer)
      app.directive('tooltip', vTooltip)
      app.directive('focus-ring', vFocusRing)
      app.directive('scroll-elevation', vScrollElevation)
      app.directive('long-press', vLongPress)
      app.directive('swipe', vSwipe)
      app.directive('click-outside', vClickOutside)
      app.directive('skeleton', vSkeleton)
      app.directive('sparkle', vSparkle)
      if (options.ripple === false && typeof document !== 'undefined') document.documentElement.dataset.m3Ripple = 'off'
      if (typeof document !== 'undefined') {
        const root = document.documentElement.dataset
        if (options.motionScheme === 'expressive') root.m3MotionScheme = 'expressive'
        if (options.reducedMotion === 'always') root.m3Motion = 'reduce'
      }
      // First: the stored choices below (and those the modules read when they loaded) are this app's own
      if (typeof window !== 'undefined') setStoragePrefix(options.storagePrefix ?? '')
      if (options.isHydrating) app.provide(M3_HYDRATING_KEY, options.isHydrating)
      if (options.dir) app.provide(M3_DIR_KEY, options.dir)
      if (options.initialState) app.provide(M3_INITIAL_STATE_KEY, resolveInitialState(options))
      if (options.cookies && typeof window !== 'undefined') enableCookies()
      for (const custom of options.customPalettes ?? []) {
        const i = palettes.findIndex((p) => p.id === custom.id)
        if (i === -1) palettes.push(custom)
        else palettes[i] = custom
      }
      // Palette, seed, contrast and theme-color live on the page and in localStorage: on the server (SSR) there's
      // neither, and the client applies them when it installs the plugin
      if (typeof window !== 'undefined') {
        if (options.persistPalette === false) {
          if (options.palette) __forcePalette(options.palette, false)
          else if (options.seed) void __defaultSeed(options.seed, options.seedOptions, false)
        } else if (!readStored(PALETTE_KEY) && !readCookie(storageKey(PALETTE_KEY))) {
          // `palette`/`seed` are only the first-visit default — once the user picks a palette via
          // `useColorPalette().set()` (or a seed via `setSeed()`) it's persisted to localStorage, and that choice
          // must win on every later boot instead of being clobbered back to the plugin's static default.
          if (options.palette && options.palette !== 'purple') __defaultPalette(options.palette)
          else if (!options.palette && options.seed) void __defaultSeed(options.seed, options.seedOptions, true)
        }
        if (options.contrast) __defaultContrast(options.contrast, options.persistPalette !== false)
        if (options.themeColor) syncThemeColor(options.themeColor)
        // Cookies for what's already stored (a user from before `cookies`, or the defaults just applied); a cookie
        // without a stored value (cleared storage, or set by a server) stays
        if (options.cookies) {
          for (const key of [THEME_KEY, PALETTE_KEY, CONTRAST_KEY]) {
            const value = readStored(key)
            if (value != null) writeCookie(storageKey(key), value)
          }
          trackViewport()
        }
      }
      if (options.locale) {
        app.provide(M3_LOCALE_KEY, options.locale)
        __setAppLocale(options.locale)
      }
      if (options.pluginLocales) {
        app.provide(M3_PLUGIN_LOCALES_KEY, options.pluginLocales)
        __setAppPluginLocales(options.pluginLocales)
      }
      for (const entry of options.plugins ?? []) {
        if (Array.isArray(entry)) app.use(entry[0], entry[1])
        else app.use(entry)
      }
    },
  }
}

// The directives createM3UI() registers, typed for templates (vue-tsc / Volar check `v-tooltip="…"` against them)
declare module 'vue' {
  interface GlobalDirectives {
    vRipple: typeof vRipple
    vReveal: typeof vReveal
    vStateLayer: typeof vStateLayer
    vTooltip: typeof vTooltip
    vFocusRing: typeof vFocusRing
    vScrollElevation: typeof vScrollElevation
    vLongPress: typeof vLongPress
    vSwipe: typeof vSwipe
    vClickOutside: typeof vClickOutside
    vSkeleton: typeof vSkeleton
    vSparkle: typeof vSparkle
  }
}
