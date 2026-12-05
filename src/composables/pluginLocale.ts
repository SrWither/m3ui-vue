// Built-in text for components made outside the library (plugins). A plugin ships its strings per language; they
// follow the app's language (`createM3UI({ locale })`'s `lang`), and the app can change any of them, or translate
// a plugin to a language it doesn't ship, with `createM3UI({ pluginLocales })`.
import { inject, reactive, shallowRef, toValue, watchEffect, type InjectionKey, type MaybeRef } from 'vue'
import { useLocale } from './useLocale'

/** A plugin's strings: English is required (the fallback), other languages by BCP-47 tag (`es`, `pt-BR`…) */
export type PluginMessages<T extends Record<string, string>> = { en: T } & Record<string, Partial<T>>

/** App-side overrides per plugin namespace, in the app's current language */
export type PluginLocales = Record<string, Record<string, string>>

export const M3_PLUGIN_LOCALES_KEY: InjectionKey<MaybeRef<PluginLocales>> = Symbol('m3-plugin-locales')

// For components rendered outside the app's tree (createApp for an overlay), like useLocale's fallback
const appPluginLocales = shallowRef<{ value: MaybeRef<PluginLocales> } | null>(null)
export function __setAppPluginLocales(value: MaybeRef<PluginLocales> | null) {
  appPluginLocales.value = value ? { value } : null
}

/**
 * The strings of a plugin in the app's language: the `en` set, then the closest language the plugin ships (`pt-BR`,
 * else `pt`), then what the app set for `namespace` in `createM3UI({ pluginLocales })`. Reactive: it follows a
 * language change.
 *
 * ```ts
 * const messages = { en: { anchor: 'Drop anchor' }, es: { anchor: 'Fondear' } }
 * const t = usePluginLocale('boats', messages)
 * // template: {{ t.anchor }}
 * ```
 */
export function usePluginLocale<T extends Record<string, string>>(namespace: string, messages: PluginMessages<T>): T {
  const locale = useLocale()
  const provided = inject(M3_PLUGIN_LOCALES_KEY, null)
  const out = reactive({ ...messages.en }) as T
  watchEffect(() => {
    const lang = locale.lang || 'en'
    const base = lang.split('-')[0]!
    const overrides = toValue(provided ?? appPluginLocales.value?.value ?? {})[namespace]
    Object.assign(out, messages.en, base !== lang ? messages[base] : undefined, messages[lang], overrides)
  })
  return out
}
