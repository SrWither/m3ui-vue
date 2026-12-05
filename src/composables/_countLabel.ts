import { formatMessage } from './useLocale'

/**
 * A count with its noun, e.g. "3 records". `template` is a locale string with `{count}` (and maybe a plural block,
 * see `formatMessage`); a bare word without placeholders, as older locale overrides and props gave, is shown after
 * the number untouched (no English "s" bolted on).
 */
export function countLabel(template: string, count: number, lang?: string): string {
  return template.includes('{') ? formatMessage(template, { count }, lang) : `${count} ${template}`
}
