// @m3ui-vue/m3ui-vue/kit: what a plugin (a package of components made outside the library) needs to look and
// behave like the library's own. Stable under semver like the main entry; everything else whose file starts
// with `_` stays internal and may change in any release.

// ── Plugins ──────────────────────────────────────────────────────────────────────────────────────
export { defineM3Plugin, installedM3Plugins } from './composables/definePlugin'
export type { M3Plugin, M3PluginDefinition } from './composables/definePlugin'
export { usePluginLocale } from './composables/pluginLocale'
export type { PluginMessages, PluginLocales } from './composables/pluginLocale'
export { registerColors, customColorTokens } from './composables/pluginColors'
export type { PluginColor, CustomColorTokens } from './composables/pluginColors'
export { useLocale, formatMessage } from './composables/useLocale'

// ── Motion: M3 springs, and enter/exit animations the compositor runs ───────────────────────────
export { useSpring } from './composables/_useSpring'
export { motionSprings, motionEasings, motionDurations, cubicBezier, getMotionScheme, appSprings, shouldReduceMotion } from './composables/motion'
export type { SpringSpec, MotionScheme } from './composables/motion'
export { sampleSpring, sampleAt, samplesDuration, playSamples, SAMPLE_MS } from './composables/_springAnimation'

// ── Right to left ────────────────────────────────────────────────────────────────────────────────
export { isRtl, logicalKey, useDocumentRtl, MIRRORED_ICONS } from './composables/_rtl'

// ── Overlays: Escape, scroll lock, focus trap, placement, teleporting ────────────────────────────
export { useEscapeStack } from './composables/_useEscapeStack'
export { useScrollLock } from './composables/_useScrollLock'
export { useFocusTrap, focusableIn } from './composables/_useFocusTrap'
export type { FocusTrapOptions } from './composables/_useFocusTrap'
export { fitPopup, POPUP_MARGIN } from './composables/_popupPosition'
export { default as MPortal } from './components/_MPortal.vue'

// ── Fields, touch, server rendering, storage ─────────────────────────────────────────────────────
export { useFieldBg } from './composables/useFieldBg'
export { useSplitAttrs } from './composables/_splitAttrs'
export { TOUCH_TARGET } from './composables/_touchTarget'
export { isHydrating } from './composables/_hydration'
export { storageKey } from './composables/_storageKeys'

// ── Directives (the same createM3UI registers) ───────────────────────────────────────────────────
export { vRipple } from './directives/vRipple'
export { vStateLayer } from './directives/vStateLayer'
export { vFocusRing } from './directives/vFocusRing'
