<script setup lang="ts">
/**
 * Registers global keyboard shortcuts for as long as it's mounted, with an optional on-screen overlay listing
 * them grouped by category. A binding is a combination (`mod+k`, `shift+/`) or a sequence of them separated by spaces
 * (`g n`: g, then n within a second, as on GitHub or Gmail).
 */
import { onMounted, onBeforeUnmount } from 'vue'

export interface HotkeyBinding {
  /** A combination (`mod+k`) or a sequence separated by spaces (`g n`, `mod+k mod+s`) */
  keys: string
  label: string
  handler: () => void
  group?: string
  disabled?: boolean
}

const props = withDefaults(
  defineProps<{
    /** Array of key combos to register globally; see `HotkeyBinding` */
    bindings: HotkeyBinding[]
    /**
     * Render a visible list of the registered shortcuts (otherwise the component is invisible and only listens)
     */
    showOverlay?: boolean
  }>(),
  { showOverlay: false },
)

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)

function formatKey(raw: string): string {
  return raw
    .replace(/mod/gi, isMac ? '⌘' : 'Ctrl')
    .replace(/ctrl/gi, isMac ? '⌃' : 'Ctrl')
    .replace(/alt/gi, isMac ? '⌥' : 'Alt')
    .replace(/shift/gi, isMac ? '⇧' : 'Shift')
    .replace(/meta/gi, '⌘')
    .replace(/enter/gi, '↵')
    .replace(/escape/gi, 'Esc')
    .replace(/backspace/gi, '⌫')
    .replace(/delete/gi, '⌦')
    .replace(/arrowup/gi, '↑')
    .replace(/arrowdown/gi, '↓')
    .replace(/arrowleft/gi, '←')
    .replace(/arrowright/gi, '→')
}

// Steps of a sequence: spaces separate steps, `+` joins a combination (spaces around a `+` are allowed)
function parseSteps(keys: string): string[] {
  return keys.trim().replace(/\s*\+\s*/g, '+').split(/\s+/)
}
const MODIFIERS = ['ctrl', 'alt', 'shift', 'meta', 'mod']
const MODIFIER_KEYS = ['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock']
// The next step of a sequence has to come within this long
const SEQUENCE_TIMEOUT = 1000

function parseCombo(keys: string) {
  return keys.split('+').map(k => k.trim().toLowerCase())
}

function matchesEvent(combo: string[], e: KeyboardEvent): boolean {
  // `mod` is resolved to the platform's physical key first: comparing it as a fifth modifier
  // made Ctrl count as both `ctrl` and `mod`, so neither `mod+z` nor `ctrl+z` ever matched.
  const wanted = { ctrl: false, alt: false, shift: false, meta: false }
  let key = ''
  for (const part of combo) {
    if (part === 'mod') wanted[isMac ? 'meta' : 'ctrl'] = true
    else if (part in wanted) wanted[part as keyof typeof wanted] = true
    else key = part
  }

  return e.ctrlKey === wanted.ctrl
    && e.altKey === wanted.alt
    && e.shiftKey === wanted.shift
    && e.metaKey === wanted.meta
    && e.key.toLowerCase() === key
}

// How many steps of each sequence binding have been typed, and when the last key came
let progress = new Map<HotkeyBinding, number>()
let lastKeyAt = 0

function onKeydown(e: KeyboardEvent) {
  // Pressing Shift on its way to `shift+/` isn't a step, nor does it break a sequence
  if (MODIFIER_KEYS.includes(e.key)) return
  const tag = (e.target as HTMLElement).tagName
  const editable = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement).isContentEditable
  const now = Date.now()
  if (now - lastKeyAt > SEQUENCE_TIMEOUT) progress = new Map()
  lastKeyAt = now

  const next = new Map<HotkeyBinding, number>()
  let completed: HotkeyBinding | null = null
  let continued = false
  const singles: HotkeyBinding[] = []
  for (const binding of props.bindings) {
    if (binding.disabled) continue
    const steps = parseSteps(binding.keys).map(parseCombo)
    // A key without a modifier is text in a field: the shortcut doesn't fire there
    if (editable && steps.some(c => !c.some(k => MODIFIERS.includes(k)))) continue
    if (steps.length === 1) {
      if (matchesEvent(steps[0]!, e)) singles.push(binding)
      continue
    }
    const done = progress.get(binding) ?? 0
    let reached = 0
    if (done > 0 && matchesEvent(steps[done]!, e)) { reached = done + 1; continued = true }
    else if (matchesEvent(steps[0]!, e)) reached = 1
    if (reached === steps.length) completed ??= binding
    else if (reached > 0) next.set(binding, reached)
  }

  if (completed) {
    progress = new Map()
    e.preventDefault()
    completed.handler()
    return
  }
  progress = next
  // A key that carries a sequence on (the n of `g n`) belongs to it, not to a single-key binding
  if (continued) { e.preventDefault(); return }
  if (singles[0]) {
    e.preventDefault()
    singles[0].handler()
  }
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))

const grouped = () => {
  const map = new Map<string, HotkeyBinding[]>()
  for (const b of props.bindings) {
    const g = b.group ?? ''
    if (!map.has(g)) map.set(g, [])
    map.get(g)!.push(b)
  }
  return map
}
</script>

<template>
  <div v-if="showOverlay" class="flex flex-col gap-4">
    <template v-for="[group, bindings] in grouped()" :key="group">
      <div>
        <p v-if="group" class="mb-2 text-label-small font-medium tracking-wide text-on-surface-variant uppercase">
          {{ group }}
        </p>
        <div class="flex flex-col gap-1">
          <div
            v-for="b in bindings"
            :key="b.keys"
            class="flex items-center justify-between rounded-lg px-3 py-2 transition-colors hover:bg-on-surface/8"
            :class="b.disabled && 'opacity-38'"
          >
            <span class="text-body-medium text-on-surface">{{ b.label }}</span>
            <div class="flex items-center gap-2">
              <span v-for="(step, si) in parseSteps(b.keys)" :key="si" class="flex items-center gap-0.5">
                <kbd
                  v-for="(k, ki) in step.split('+')"
                  :key="ki"
                  class="inline-flex min-w-[24px] items-center justify-center rounded bg-surface-container px-1.5 py-0.5 text-center text-label-small font-medium text-on-surface-variant"
                >
                  {{ formatKey(k.trim()) }}
                </kbd>
              </span>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
