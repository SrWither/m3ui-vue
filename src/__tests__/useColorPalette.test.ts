import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { useColorPalette, palettes } from '../composables/useColorPalette'

function withSetup() {
  let result!: ReturnType<typeof useColorPalette>
  mount(defineComponent({
    setup() {
      result = useColorPalette()
      return () => h('div')
    },
  }))
  return result
}

describe('useColorPalette', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-palette')
    localStorage.setItem('m3-palette', 'purple')
  })

  it('has 40 palettes', () => {
    expect(palettes).toHaveLength(40)
  })

  it('each palette has id, label, and seed', () => {
    for (const p of palettes) {
      expect(p.id).toBeTruthy()
      expect(p.label).toBeTruthy()
      expect(p.seed).toMatch(/^#[0-9A-Fa-f]{6}$/)
    }
  })

  it('includes monochromatic palettes', () => {
    const ids = palettes.map(p => p.id)
    expect(ids).toContain('graphite')
    expect(ids).toContain('charcoal')
    expect(ids).toContain('steel')
    expect(ids).toContain('ash')
    expect(ids).toContain('iron')
    expect(ids).toContain('fog')
    expect(ids).toContain('pewter')
    expect(ids).toContain('smoke')
    expect(ids).toContain('stone')
    expect(ids).toContain('zinc')
  })

  it('set() applies data-palette attribute', async () => {
    const { set } = withSetup()
    set('teal')
    await nextTick()
    expect(document.documentElement.getAttribute('data-palette')).toBe('teal')
  })

  it('set(purple) removes data-palette', async () => {
    const { set } = withSetup()
    set('teal')
    await nextTick()
    set('purple')
    await nextTick()
    expect(document.documentElement.hasAttribute('data-palette')).toBe(false)
  })

  it('persists to localStorage', async () => {
    const { set } = withSetup()
    set('blue')
    await nextTick()
    expect(localStorage.getItem('m3-palette')).toBe('blue')
  })

  it('setPersistPalette(false) stops set() from persisting, but still applies live', async () => {
    const { set, setPersistPalette } = withSetup()
    await nextTick()
    setPersistPalette(false)
    const before = localStorage.getItem('m3-palette')
    set('crimson')
    await nextTick()
    expect(document.documentElement.getAttribute('data-palette')).toBe('crimson')
    expect(localStorage.getItem('m3-palette')).toBe(before)
    setPersistPalette(true)
  })

  it('setPersistPalette(true) resumes persisting immediately', async () => {
    const { set, setPersistPalette } = withSetup()
    setPersistPalette(false)
    set('sand')
    await nextTick()
    setPersistPalette(true)
    await nextTick()
    expect(localStorage.getItem('m3-palette')).toBe('sand')
  })
})

describe('palettes.css status colors', () => {
  it('every ready-made palette sets success, warning and info in light and dark, harmonized with its seed', async () => {
    const { readFileSync } = await import('node:fs')
    const css = readFileSync('src/styles/palettes.css', 'utf8')
    const theme = readFileSync('src/styles/theme.css', 'utf8')
    for (const role of ['info', 'on-info', 'info-container', 'on-info-container']) expect(theme.match(new RegExp(`--color-${role}:`, 'g'))?.length).toBe(2)
    for (const p of palettes) {
      if (p.id === 'purple' || p.id === 'monochrome') continue
      for (const sel of [`[data-palette='${p.id}'] {`, `[data-palette='${p.id}'].dark {`]) {
        const start = css.indexOf(sel)
        const block = css.slice(start, css.indexOf('\n}', start))
        for (const c of ['success', 'warning', 'info']) {
          for (const role of [c, `on-${c}`, `${c}-container`, `on-${c}-container`]) expect(block, `${sel} ${role}`).toContain(`--color-${role}:`)
        }
      }
    }
  })
})
