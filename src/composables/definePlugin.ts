// A plugin for m3ui-vue: a package of components made with the kit that installs like the library itself. Plain
// `app.use(plugin)` works, and so does `createM3UI({ plugins: [plugin] })`.
import type { App, Plugin } from 'vue'
import { registerColors, type PluginColor } from './pluginColors'

export interface M3PluginDefinition<Options = unknown> {
  /** The package's name (`m3ui-vue-plugin-boats`); also what an app uses to find it in `installedM3Plugins()` */
  name: string
  /** Theme colors the plugin's components use (`bg-boat`, `text-on-boat-container`…): see `registerColors` */
  colors?: Record<string, PluginColor>
  /** Anything else to set up: register components or directives, provide things */
  install?: (app: App, options?: Options) => void
}

export type M3Plugin<Options = unknown> = Plugin<[Options?]> & M3PluginDefinition<Options> & { readonly __m3Plugin: true }

const installed: M3PluginDefinition[] = []

/** The m3ui-vue plugins installed in this page so far */
export function installedM3Plugins(): readonly M3PluginDefinition[] {
  return installed
}

/**
 * Declares a plugin. Installing it registers its `colors` (harmonized with the active palette, in the browser) and
 * runs its `install`.
 *
 * ```ts
 * export default defineM3Plugin({
 *   name: 'm3ui-vue-plugin-boats',
 *   colors: { boat: '#0077b6' },
 *   install(app) { app.component('MBoat', MBoat) },
 * })
 * ```
 */
export function defineM3Plugin<Options = unknown>(definition: M3PluginDefinition<Options>): M3Plugin<Options> {
  return {
    ...definition,
    __m3Plugin: true,
    install(app: App, options?: Options) {
      if (!installed.some((p) => p.name === definition.name)) installed.push(definition as M3PluginDefinition)
      if (definition.colors) void registerColors(definition.colors)
      definition.install?.(app, options)
    },
  } as M3Plugin<Options>
}
