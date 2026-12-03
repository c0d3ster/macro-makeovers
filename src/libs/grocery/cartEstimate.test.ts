import { describe, expect, it } from 'vitest'

import type { BasketLine } from '@/libs/basket'

import { estimateCartSubtotal, smallOrderShortfall } from './cartEstimate'

const line = (key: string, cost: number): BasketLine => ({ key, cost }) as BasketLine

describe('estimateCartSubtotal', () => {
  it('adds up the lines the grocer takes, leaving out checked items', () => {
    const lines = [line('eggs', 2.79), line('milk', 5.32), line('pollo_asado', 15)]
    const takes = (key: string): boolean => key !== 'pollo_asado'

    expect(estimateCartSubtotal(lines, new Set(['milk']), takes)).toBeCloseTo(2.79)
  })

  it('takes every line by default', () => {
    expect(estimateCartSubtotal([line('eggs', 2), line('milk', 3)], new Set())).toBe(5)
  })
})

describe('smallOrderShortfall', () => {
  it('gives the fee and the gap under the minimum', () => {
    expect(smallOrderShortfall('kroger', 30)).toEqual({ minimum: 35, fee: 4.95, shortBy: 5 })
  })

  it('is undefined at the minimum, or for a grocer without a fee', () => {
    expect(smallOrderShortfall('walmart', 35)).toBeUndefined()
    expect(smallOrderShortfall('instacart', 10)).toBeUndefined()
  })
})
