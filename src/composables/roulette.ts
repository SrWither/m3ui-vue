/**
 * Roulette rules shared by MRoulette (the wheel) and MRouletteTable (the betting layout): pocket order, colors,
 * bets and payouts. Pure functions, so a server can run the same payout math.
 */

/** A pocket: 0–36, or '00' on the American wheel */
export type RouletteNumber = number | '00'
export type RouletteVariant = 'european' | 'american'
export type RouletteColor = 'red' | 'black' | 'green'

/** Pocket order clockwise from 0, as on a real single-zero wheel */
export const EUROPEAN_WHEEL: readonly RouletteNumber[] = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
]
/** Pocket order clockwise from 0, as on a real double-zero wheel */
export const AMERICAN_WHEEL: readonly RouletteNumber[] = [
  0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, '00', 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2,
]
export const RED_NUMBERS: readonly number[] = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]

export const rouletteWheel = (variant: RouletteVariant = 'european') => (variant === 'american' ? AMERICAN_WHEEL : EUROPEAN_WHEEL)

export function rouletteColor(n: RouletteNumber): RouletteColor {
  if (n === 0 || n === '00') return 'green'
  return RED_NUMBERS.includes(n) ? 'red' : 'black'
}

export type RouletteBetKind =
  | 'straight' | 'split' | 'street' | 'trio' | 'corner' | 'first-four' | 'top-line' | 'line'
  | 'column' | 'dozen' | 'low' | 'high' | 'even' | 'odd' | 'red' | 'black'

/** A bet on the table: the numbers it covers and how much is on it */
export interface RouletteBet {
  kind: RouletteBetKind
  numbers: RouletteNumber[]
  amount: number
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)

/** The numbers an outside bet covers (`index` 0–2 for a column or dozen; column 0 is 1, 4, 7…) */
export function outsideNumbers(kind: 'column' | 'dozen' | 'low' | 'high' | 'even' | 'odd' | 'red' | 'black', index = 0): number[] {
  switch (kind) {
    case 'column': return range(1, 36).filter((n) => (n - 1) % 3 === index)
    case 'dozen': return range(index * 12 + 1, index * 12 + 12)
    case 'low': return range(1, 18)
    case 'high': return range(19, 36)
    case 'even': return range(1, 36).filter((n) => n % 2 === 0)
    case 'odd': return range(1, 36).filter((n) => n % 2 === 1)
    case 'red': return [...RED_NUMBERS]
    case 'black': return range(1, 36).filter((n) => !RED_NUMBERS.includes(n))
  }
}

/**
 * What a winning bet pays per unit, not counting the stake back: 35 for a number, 17 a split, 11 a street, 8 a
 * corner, 6 the American top line, 5 a line, 2 a column or dozen, 1 the even-money bets.
 */
export const roulettePayoutRate = (bet: Pick<RouletteBet, 'numbers'>) => Math.floor(36 / bet.numbers.length) - 1

/** A key that is the same for two bets on the same spot (to merge chips) */
export const rouletteBetKey = (bet: Pick<RouletteBet, 'kind' | 'numbers'>) =>
  `${bet.kind}:${[...bet.numbers].map(String).sort().join(',')}`

export interface RouletteSettlement {
  /** Everything staked */
  staked: number
  /** What goes back to the player: winning stakes plus their winnings */
  returned: number
  /** returned − staked */
  net: number
  /** The bets that won */
  winners: RouletteBet[]
}

/** Settles `bets` against the pocket the ball landed in */
export function settleRoulette(bets: RouletteBet[], result: RouletteNumber): RouletteSettlement {
  let staked = 0
  let returned = 0
  const winners: RouletteBet[] = []
  for (const bet of bets) {
    staked += bet.amount
    if (bet.numbers.some((n) => String(n) === String(result))) {
      winners.push(bet)
      returned += bet.amount * (roulettePayoutRate(bet) + 1)
    }
  }
  return { staked, returned, net: returned - staked, winners }
}
