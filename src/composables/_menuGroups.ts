import { Fragment, type FunctionalComponent, type VNode, type VNodeChild } from 'vue'
import MMenuDivider from '../components/MMenuDivider.vue'

function flattenVNodes(vnodes: VNode[]): VNode[] {
  const out: VNode[] = []
  for (const vnode of vnodes) {
    if (vnode.type === Fragment && Array.isArray(vnode.children)) out.push(...flattenVNodes(vnode.children as VNode[]))
    else out.push(vnode)
  }
  return out
}

function isGapDivider(vnode: VNode): boolean {
  if (vnode.type !== MMenuDivider) return false
  const gap = (vnode.props as { gap?: unknown } | null)?.gap
  return gap === '' || gap === true || gap === 'true'
}

/**
 * Splits a menu's slot content into groups at each `<MMenuDivider gap />`, for the expressive variant's
 * independently-rounded group boxes (MMenu, MContextMenu, and MMenuItem's flyout submenus). A plain
 * `<MMenuDivider />` stays an in-line divider inside its group. Returns empty groups filtered out.
 */
export function splitMenuGroups(vnodes: VNode[]): VNode[][] {
  const result: VNode[][] = [[]]
  for (const vnode of flattenVNodes(vnodes)) {
    if (isGapDivider(vnode)) result.push([])
    else result[result.length - 1]!.push(vnode)
  }
  return result.filter((g) => g.length > 0)
}

/**
 * Renders VNodes built elsewhere (a menu group, a push submenu's header or content). A stable component type: an
 * inline `<component :is="() => nodes" />` is a new function on every render, so Vue treats it as a different
 * component each time and unmounts and re-creates everything inside it (items lost focus and DOM identity on any
 * re-render of the menu).
 */
export const RenderNodes: FunctionalComponent<{ nodes?: () => VNodeChild }> = (props) => (props.nodes?.() ?? null) as VNode | null
RenderNodes.props = ['nodes']
