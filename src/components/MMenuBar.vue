<script lang="ts">
/** An entry of an MMenuBar menu: an item, a submenu (`children`) or a divider */
export interface MenuBarItem {
  label?: string
  /** Material Symbol before the label */
  icon?: string
  /** Shortcut hint on the end side (`'Ctrl+S'`); only shown, bind the keys yourself */
  shortcut?: string
  disabled?: boolean
  /** Destructive look (error color) */
  danger?: boolean
  /** An on/off setting: checked look while true (flip it yourself in `onSelect` or on `select`) */
  checked?: boolean
  /** One choice of several: selected look while true */
  selected?: boolean
  /** A submenu */
  children?: MenuBarItem[]
  /** A divider line instead of an item */
  divider?: boolean
  /** Called when the item is chosen (the bar also emits `select`) */
  onSelect?: () => void
  /** Anything of yours, to tell items apart in `select` */
  id?: string | number
}

/** One menu of an MMenuBar: its title in the bar and its items */
export interface MenuBarMenu {
  label: string
  /** A Material Symbol shown instead of the label, which becomes the button's accessible name (a ☰ menu) */
  icon?: string
  items: MenuBarItem[]
  disabled?: boolean
}
</script>

<script setup lang="ts">
/**
 * MMenuBar — a desktop menu bar (File, Edit, View…): a row of menu titles that open M3 menus. Not an M3 spec
 * component (M3 has none), built from MMenu the way desktop menu bars behave: once one menu is open, hovering
 * another title opens that one instead; ←/→ move between menus (from the titles or from an open menu), ↑/↓ and
 * Enter work inside it, Escape closes it. Items come as data, with submenus, dividers, checks and shortcut hints.
 * Fits a title bar (`@m3ui-vue/electron`'s MTitleBar takes `menus`), an MWindow's `#actions` or a toolbar.
 *
 * @event select Emitted with the item chosen (and the index of its menu)
 */
import { nextTick, onBeforeUnmount, onMounted, provide, ref } from 'vue'
import MMenu from './MMenu.vue'
import MIcon from './MIcon.vue'
import MMenuBarItems from './_MMenuBarItems.vue'
import { useLocale } from '../composables/useLocale'
import { logicalKey } from '../composables/_rtl'

const props = withDefaults(
  defineProps<{
    menus?: MenuBarMenu[]
    /** Menu titles' height in px */
    height?: number
    /** Accessible name of the bar (defaults to the locale's) */
    label?: string
    /** How fast menus open and close, as a multiple of M3's spring (MMenu's `speed`). Default 1.5, desktop-quick */
    speed?: number
  }>(),
  { menus: () => [], height: 32, speed: 1.5 },
)

const emit = defineEmits<{ select: [item: MenuBarItem, menu: number] }>()

const locale = useLocale()
const root = ref<HTMLElement>()
const menuRefs = ref<InstanceType<typeof MMenu>[]>([])
const titles = ref<HTMLButtonElement[]>([])
const focusIndex = ref(0)

// Its menus share one sibling group: opening one closes the other (MMenu's own mechanism for neighbours)
provide('m-menu-sibling-group', { current: null })

const isOpen = (i: number) => !!(menuRefs.value[i] as unknown as { open?: boolean } | undefined)?.open
const openIndex = () => props.menus.findIndex((_, i) => isOpen(i))

function enabled(i: number) {
  return !props.menus[i]?.disabled
}
function step(from: number, dir: 1 | -1) {
  const n = props.menus.length
  for (let k = 1; k <= n; k++) {
    const i = (from + dir * k + n * k) % n
    if (enabled(i)) return i
  }
  return from
}

/** Opens menu `i` (the title's click goes through MMenu's own trigger, so positioning and focus are its own) */
function openMenu(i: number) {
  if (isOpen(i) || !enabled(i)) return
  focusIndex.value = i
  titles.value[i]?.click()
}

function onHover(i: number) {
  const open = openIndex()
  if (open !== -1 && open !== i) openMenu(i)
}

function onTitleKey(e: KeyboardEvent, i: number) {
  const key = logicalKey(e, root.value)
  if (key === 'ArrowRight' || key === 'ArrowLeft') {
    e.preventDefault()
    const to = step(i, key === 'ArrowRight' ? 1 : -1)
    focusIndex.value = to
    titles.value[to]?.focus()
  } else if (key === 'ArrowDown') {
    e.preventDefault()
    openMenu(i)
  } else if (key === 'Home' || key === 'End') {
    e.preventDefault()
    const to = key === 'Home' ? step(props.menus.length - 1, 1) : step(0, -1)
    focusIndex.value = to
    titles.value[to]?.focus()
  }
}

// ←/→ while a menu is open: to the neighbouring menu, unless the focus is on an item that opens a submenu (→) or
// inside a submenu (←), where they belong to MMenu
function onDocumentKey(e: KeyboardEvent) {
  const open = openIndex()
  if (open === -1) return
  const key = logicalKey(e, root.value)
  if (key !== 'ArrowRight' && key !== 'ArrowLeft') return
  const active = document.activeElement as HTMLElement | null
  if (root.value?.contains(active)) return // the titles handle their own keys
  if (active?.closest('.m3-submenu')) return
  if (key === 'ArrowRight' && active?.getAttribute('aria-haspopup')) return
  e.preventDefault()
  const to = step(open, key === 'ArrowRight' ? 1 : -1)
  openMenu(to)
}

function onSelect(item: MenuBarItem, i: number) {
  emit('select', item, i)
  // Back to the title it came from, as desktop menus do
  nextTick(() => titles.value[i]?.focus())
}

onMounted(() => document.addEventListener('keydown', onDocumentKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onDocumentKey))
</script>

<template>
  <div ref="root" class="m3-menu-bar" role="menubar" :aria-label="label ?? locale.menuBarLabel">
    <MMenu
      v-for="(menu, i) in menus"
      :key="i"
      ref="menuRefs"
      align="start"
      :speed="speed"
    >
      <template #trigger="{ open }">
        <button
          ref="titles"
          type="button"
          role="menuitem"
          aria-haspopup="menu"
          :aria-expanded="open"
          :disabled="menu.disabled"
          :tabindex="i === focusIndex ? 0 : -1"
          :aria-label="menu.icon ? menu.label : undefined"
          :title="menu.icon ? menu.label : undefined"
          class="flex items-center justify-center rounded-full text-label-large outline-none transition-colors focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-secondary focus-visible:outline-offset-2 disabled:opacity-38"
          :class="open ? 'bg-secondary-container text-on-secondary-container' : 'text-on-surface-variant enabled:hover:bg-on-surface/8 enabled:hover:text-on-surface'"
          :style="menu.icon ? { height: `${height}px`, minWidth: `${height}px` } : { height: `${height}px`, paddingInline: '12px' }"
          @pointerenter="onHover(i)"
          @focus="focusIndex = i"
          @keydown="onTitleKey($event, i)"
        >
          <MIcon v-if="menu.icon" :name="menu.icon" :size="20" />
          <template v-else>{{ menu.label }}</template>
        </button>
      </template>
      <MMenuBarItems :items="menu.items" @select="onSelect($event, i)" />
    </MMenu>
  </div>
</template>

<style>
@layer base {
  .m3-menu-bar {
    display: flex;
    align-items: center;
    gap: 2px;
  }
}
</style>
