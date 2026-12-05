import type { ComputedRef, InjectionKey } from 'vue'

/** What an MScheme puts on its own element, so a portal can put it again around content teleported out of it. */
export interface SchemeScope {
  class?: string
  palette?: string
  style?: Record<string, string>
}

export const SCHEME_SCOPE_KEY: InjectionKey<ComputedRef<SchemeScope>> = Symbol('m3-scheme-scope')

/**
 * For content appended to <body> by hand (v-tooltip): copies the scheme of the nearest MScheme around `from` onto
 * `el`, or clears what an earlier call put there.
 */
export function applySchemeOf(from: Element, el: HTMLElement) {
  const scheme = from.closest<HTMLElement>('.m3-scheme')
  el.classList.toggle('m3-scheme', !!scheme)
  el.classList.toggle('dark', !!scheme?.classList.contains('dark'))
  const palette = scheme?.getAttribute('data-palette')
  if (palette) el.setAttribute('data-palette', palette)
  else el.removeAttribute('data-palette')
  for (let i = el.style.length - 1; i >= 0; i--) {
    const prop = el.style.item(i)
    if (prop.startsWith('--color-')) el.style.removeProperty(prop)
  }
  if (!scheme) return
  for (let i = 0; i < scheme.style.length; i++) {
    const prop = scheme.style.item(i)
    if (prop.startsWith('--color-') || prop === 'color-scheme') el.style.setProperty(prop, scheme.style.getPropertyValue(prop))
  }
}
