import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MSpinWheel from '../components/MSpinWheel.vue'
import MRoulette from '../components/MRoulette.vue'
import MRouletteTable from '../components/MRouletteTable.vue'
import MSlotMachine from '../components/MSlotMachine.vue'
import MDice from '../components/MDice.vue'
import MCoinFlip from '../components/MCoinFlip.vue'
import MScratchCard from '../components/MScratchCard.vue'
import MPlayingCard from '../components/MPlayingCard.vue'
import MBetChip from '../components/MBetChip.vue'
import { M3_LOCALE_KEY } from '../composables/useLocale'
import { esLocale, deLocale } from '../locales'
import { outsideNumbers, roulettePayoutRate, rouletteColor, settleRoulette, EUROPEAN_WHEEL, AMERICAN_WHEEL, type RouletteBet } from '../composables/roulette'
import { pickWeighted } from '../composables/_gameMotion'

// happy-dom's timeline doesn't advance: finish every running animation under the component
async function finishAll(root: Element) {
  for (let i = 0; i < 4; i++) {
    await flushPromises()
    for (const el of [root, ...root.querySelectorAll('*')]) (el as HTMLElement).getAnimations?.().forEach((a) => a.playState !== 'finished' && a.finish())
    await flushPromises()
  }
}

describe('roulette rules', () => {
  it('wheels have every pocket once, in the real order', () => {
    expect(EUROPEAN_WHEEL).toHaveLength(37)
    expect(new Set(EUROPEAN_WHEEL).size).toBe(37)
    expect(AMERICAN_WHEEL).toHaveLength(38)
    expect(EUROPEAN_WHEEL.slice(0, 4)).toEqual([0, 32, 15, 19])
    expect(rouletteColor(0)).toBe('green')
    expect(rouletteColor('00')).toBe('green')
    expect(rouletteColor(32)).toBe('red')
    expect(rouletteColor(15)).toBe('black')
  })

  it('pays the standard rates', () => {
    expect(roulettePayoutRate({ numbers: [17] })).toBe(35)
    expect(roulettePayoutRate({ numbers: [17, 20] })).toBe(17)
    expect(roulettePayoutRate({ numbers: [1, 2, 3] })).toBe(11)
    expect(roulettePayoutRate({ numbers: [1, 2, 4, 5] })).toBe(8)
    expect(roulettePayoutRate({ numbers: [0, '00', 1, 2, 3] })).toBe(6)
    expect(roulettePayoutRate({ numbers: [1, 2, 3, 4, 5, 6] })).toBe(5)
    expect(roulettePayoutRate({ numbers: outsideNumbers('dozen', 1) })).toBe(2)
    expect(roulettePayoutRate({ numbers: outsideNumbers('red') })).toBe(1)
  })

  it('settles a table', () => {
    const bets: RouletteBet[] = [
      { kind: 'straight', numbers: [17], amount: 10 },
      { kind: 'red', numbers: outsideNumbers('red'), amount: 20 },
      { kind: 'column', numbers: outsideNumbers('column', 1), amount: 5 },
    ]
    // 17 is black, in the middle column (2, 5, 8 … 17)
    const r = settleRoulette(bets, 17)
    expect(r.staked).toBe(35)
    expect(r.returned).toBe(10 * 36 + 5 * 3)
    expect(r.net).toBe(340)
    expect(r.winners.map((b) => b.kind)).toEqual(['straight', 'column'])
    expect(settleRoulette(bets, 0).returned).toBe(0)
  })

  it('weighted picks never choose a zero weight', () => {
    for (let i = 0; i < 200; i++) expect(pickWeighted([0, 1, 0])).toBe(1)
  })
})

describe('MSpinWheel', () => {
  const segments = [{ label: 'A' }, { label: 'B' }, { label: 'C' }, { label: 'D' }]
  it('spin(index) stops on that slice and announces it', async () => {
    const w = mount(MSpinWheel, { props: { segments }, attachTo: document.body })
    const p = (w.vm as any).spin(2)
    expect(w.emitted('spin-start')?.[0]).toEqual([2])
    await finishAll(w.element)
    expect(await p).toBe(2)
    expect(w.emitted('end')?.[0]?.[0]).toBe(2)
    expect(w.text()).toContain('Result: C')
    w.unmount()
  })

  it('the center button spins; disabled does not', async () => {
    const w = mount(MSpinWheel, { props: { segments, disabled: true } })
    await w.find('button').trigger('click')
    expect(w.emitted('spin-start')).toBeUndefined()
  })

  it('dims the other slices after a spin, until the next one', async () => {
    const w = mount(MSpinWheel, { props: { segments }, attachTo: document.body })
    const p = (w.vm as any).spin(1)
    await finishAll(w.element)
    await p
    const slices = w.findAll('.m3-spin-wheel-slice')
    expect(slices.map((s) => s.classes('m3-spin-wheel-dim'))).toEqual([true, false, true, true])
    ;(w.vm as any).spin(0)
    await flushPromises()
    expect(w.findAll('.m3-spin-wheel-dim')).toHaveLength(0)
    w.unmount()
  })

  it('icons get their computed size, not the icon font class 24px', () => {
    const w = mount(MSpinWheel, { props: { segments: segments.map((s) => ({ ...s, icon: 'star' })) } })
    const icon = w.find('.m3-spin-wheel-icon')
    expect(icon.classes()).not.toContain('material-symbols-outlined')
    expect(parseFloat((icon.element as SVGElement).style.fontSize)).toBeLessThanOrEqual(14)
  })

  it('labels go upright when they fit, radial when slices are too thin', () => {
    const few = mount(MSpinWheel, { props: { segments } })
    expect(few.findAll('text').some((t) => t.attributes('transform')?.includes('translate'))).toBe(false)
    const many = mount(MSpinWheel, { props: { segments: Array.from({ length: 40 }, (_, i) => ({ label: `Prize number ${i}` })) } })
    expect(many.findAll('text').every((t) => t.attributes('transform')?.includes('translate'))).toBe(true)
    // Different sizes: the thin slice goes radial on its own
    const mixed = mount(MSpinWheel, { props: { sizeByWeight: true, segments: [{ label: 'Common', weight: 97 }, { label: 'Legendary', weight: 3 }] } })
    expect(mixed.findAll('text').map((t) => !!t.attributes('transform')?.includes('translate'))).toEqual([false, true])
    const forced = mount(MSpinWheel, { props: { segments, labels: 'radial' } })
    expect(forced.findAll('text')).toHaveLength(4)
    expect(forced.find('text').attributes('transform')).toContain('translate')
  })

  it('weights decide the result when none is given', async () => {
    const w = mount(MSpinWheel, { props: { segments: [{ label: 'never', weight: 0 }, { label: 'always' }] } })
    const p = (w.vm as any).spin()
    await finishAll(w.element)
    expect(await p).toBe(1)
  })
})

describe('MRoulette', () => {
  it('lands on the number asked for and reports its color', async () => {
    const w = mount(MRoulette, { props: { variant: 'american' } })
    const p = (w.vm as any).spin('00')
    await finishAll(w.element)
    expect(await p).toBe('00')
    expect(w.emitted('end')?.[0]).toEqual(['00', 'green'])
  })
})

describe('MRoulette ball path', () => {
  it('the ball reaches its pocket before it rides it: no jump when it lands', async () => {
    for (const from of [0, 17, 32, 5, 26]) {
      const w = mount(MRoulette, { props: { duration: 3000 } })
      const p = (w.vm as any).spin(from)
      await finishAll(w.element)
      await p
      // Second spin starts from wherever the first left the ball, the case that went wrong
      const q = (w.vm as any).spin(17)
      const [wheelG, ballG] = [...w.element.querySelectorAll('svg > g')] as SVGGElement[]
      const angles = (el: Element) => (el.getAnimations()[0]!.effect as KeyframeEffect).getKeyframes()
        .map((k) => Number(/rotate\((-?[\d.e-]+)deg\)/.exec(String(k.transform))![1]))
      const ball = angles(ballG!)
      const wheel = angles(wheelG!)
      // Relative to the wheel, after the fast start, the ball never moves more than a few degrees a frame
      const rel = ball.map((b, i) => b - wheel[i]!)
      const half = Math.floor(rel.length / 2)
      for (let i = half; i < rel.length - 1; i++) expect(Math.abs(rel[i + 1]! - rel[i]!)).toBeLessThan(20)
      // …and it ends in 17's pocket (index 8 on the European wheel)
      const end = (((rel[rel.length - 1]! % 360) + 360) % 360)
      expect(Math.abs(end - (8 * 360) / 37)).toBeLessThan(4)
      await finishAll(w.element)
      await q
      w.unmount()
    }
  })
})

describe('MRouletteTable', () => {
  it('a tap adds a chip, a secondary click takes it back', async () => {
    const w = mount(MRouletteTable, { props: { chipValue: 5, modelValue: [] } })
    const cell = w.findAll('button').find((b) => b.attributes('aria-label') === '17')!
    await cell.trigger('click')
    const bets = w.emitted('update:modelValue')![0]![0] as RouletteBet[]
    expect(bets).toEqual([{ kind: 'straight', numbers: [17], amount: 5 }])
    await w.setProps({ modelValue: bets })
    await cell.trigger('click')
    expect((w.emitted('update:modelValue')![1]![0] as RouletteBet[])[0]!.amount).toBe(10)
    await cell.trigger('contextmenu')
    expect(w.emitted('update:modelValue')![2]![0]).toEqual([])
  })

  it('has split and corner zones, 00 on the American table, and no betting when disabled', async () => {
    const w = mount(MRouletteTable, { props: { variant: 'american' } })
    const labels = w.findAll('button').map((b) => b.attributes('aria-label'))
    expect(labels).toContain('00')
    expect(labels).toContain('1, 4')
    expect(labels).toContain('1, 2, 4, 5')
    expect(labels).toContain('0, 00, 1, 2, 3')
    await w.setProps({ disabled: true })
    await w.findAll('button').find((b) => b.attributes('aria-label') === '00')!.trigger('click')
    expect(w.emitted('update:modelValue')).toBeUndefined()
  })
})

describe('MSlotMachine', () => {
  it('stops each reel on the given symbols', async () => {
    const symbols = [{ id: 'cherry', text: '🍒' }, { id: 'seven', text: '7' }, { id: 'bell', text: '🔔' }]
    const w = mount(MSlotMachine, { props: { symbols } })
    const p = (w.vm as any).spin(['seven', 'seven', 'bell'])
    await finishAll(w.element)
    expect(await p).toEqual(['seven', 'seven', 'bell'])
    expect(w.emitted('reel-stop')).toHaveLength(3)
    // Back to one screen of rows per reel, the middle one showing the result
    const reels = w.findAll('.will-change-transform')
    expect(reels.map((r) => r.findAll(':scope > div')[1]!.text())).toEqual(['7', '7', '🔔'])
  })
})

describe('MDice', () => {
  it('rolls to the given values and updates v-model', async () => {
    const w = mount(MDice, { props: { modelValue: [1, 1] } })
    const p = (w.vm as any).roll([3, 6])
    await finishAll(w.element)
    expect(await p).toEqual([3, 6])
    expect(w.emitted('update:modelValue')?.[0]).toEqual([[3, 6]])
    expect(w.text()).toContain('total 9')
  })
})

describe('MCoinFlip', () => {
  it('lands on the side asked for', async () => {
    const w = mount(MCoinFlip, { global: { provide: { [M3_LOCALE_KEY as symbol]: esLocale } } })
    const p = (w.vm as any).flip('tails')
    await finishAll(w.element)
    expect(await p).toBe('tails')
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['tails'])
    expect(w.attributes('aria-label')).toContain('Cruz')
  })
})

describe('MScratchCard', () => {
  it('reveal() uncovers the content and fires revealed once', async () => {
    const w = mount(MScratchCard, { slots: { default: '<b>You won</b>' } })
    expect(w.find('[inert]').exists()).toBe(true)
    ;(w.vm as any).reveal()
    ;(w.vm as any).reveal()
    await flushPromises()
    // Still on screen while it dissolves (it used to vanish at once)
    expect((w.find('canvas').element as HTMLElement).style.display).not.toBe('none')
    await finishAll(w.element)
    expect((w.find('canvas').element as HTMLElement).style.display).toBe('none')
    expect(w.emitted('revealed')).toHaveLength(1)
    expect(w.find('[inert]').exists()).toBe(false)
  })
})

describe('MPlayingCard', () => {
  it('names the card in the app language', () => {
    const es = mount(MPlayingCard, { props: { rank: 'Q', suit: 'hearts' }, global: { provide: { [M3_LOCALE_KEY as symbol]: esLocale } } })
    expect(es.attributes('aria-label')).toBe('Reina de corazones')
    const de = mount(MPlayingCard, { props: { rank: 'A', suit: 'spades' }, global: { provide: { [M3_LOCALE_KEY as symbol]: deLocale } } })
    expect(de.attributes('aria-label')).toBe('Pik-Ass')
    const down = mount(MPlayingCard, { props: { rank: '7', suit: 'clubs', faceDown: true } })
    expect(down.attributes('aria-label')).toBe('Face-down card')
  })

  it('draws the real pip count and is a button when clickable', () => {
    const w = mount(MPlayingCard, { props: { rank: '9', suit: 'diamonds', clickable: true } })
    expect(w.element.tagName).toBe('BUTTON')
    expect(w.text().split('♦').length - 1).toBe(9 + 2)
  })
})

describe('MBetChip', () => {
  it('shows the value compact and colors by denomination', () => {
    const w = mount(MBetChip, { props: { value: 2500 } })
    expect(w.text()).toBe('2.5K')
    expect(w.find('circle').attributes('fill')).toBe('#ef6c00')
    expect(w.element.tagName).toBe('SPAN')
    expect(mount(MBetChip, { props: { value: 5, clickable: true } }).element.tagName).toBe('BUTTON')
  })
})
