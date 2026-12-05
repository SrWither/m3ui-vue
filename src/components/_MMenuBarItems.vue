<script setup lang="ts">
// MMenuBar's items, recursive for submenus (private: not exported)
import MMenuItem from './MMenuItem.vue'
import MMenuDivider from './MMenuDivider.vue'
import type { MenuBarItem } from './MMenuBar.vue'

defineOptions({ name: 'MMenuBarItems' })
defineProps<{ items: MenuBarItem[] }>()
const emit = defineEmits<{ select: [item: MenuBarItem] }>()

function pick(item: MenuBarItem) {
  item.onSelect?.()
  emit('select', item)
}
</script>

<template>
  <template v-for="(item, i) in items" :key="i">
    <MMenuDivider v-if="item.divider" />
    <MMenuItem
      v-else-if="item.children?.length"
      :icon="item.icon"
      :disabled="item.disabled"
    >
      {{ item.label }}
      <template #children>
        <MMenuBarItems :items="item.children" @select="emit('select', $event)" />
      </template>
    </MMenuItem>
    <MMenuItem
      v-else
      :icon="item.icon"
      :shortcut="item.shortcut"
      :disabled="item.disabled"
      :danger="item.danger"
      :checked="item.checked"
      :selected="item.selected"
      @click="pick(item)"
    >
      {{ item.label }}
    </MMenuItem>
  </template>
</template>
