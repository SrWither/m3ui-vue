import { useAttrs } from 'vue'

/**
 * Splits a field's fallthrough attrs between its wrapper and its native control: `class`, `style` and `data-*` stay
 * on the field's box (so `[data-testid] input` style selectors keep working), everything else (`id`, `inputmode`,
 * `maxlength`, `aria-*`, native listeners…) belongs on the `<input>`. Use with `defineOptions({ inheritAttrs: false })`.
 *
 * Returns functions, not computeds: `$attrs` isn't reactive (in production a computed over it never updates), but a
 * component re-renders whenever its attrs change, so calling these from the template always reads the current ones.
 */
const isRootAttr = (k: string) => k === 'class' || k === 'style' || k.startsWith('data-')

export function useSplitAttrs() {
  const attrs = useAttrs()
  return {
    rootAttrs: () => {
      const root: Record<string, unknown> = {}
      for (const k in attrs) if (isRootAttr(k)) root[k] = attrs[k]
      return root
    },
    inputAttrs: () => {
      const rest: Record<string, unknown> = {}
      for (const k in attrs) if (!isRootAttr(k)) rest[k] = attrs[k]
      return rest
    },
    /** The consumer's `id`, if given: the control takes it, so `<label for>` and `getElementById` keep working */
    attrId: () => attrs.id as string | undefined,
  }
}
