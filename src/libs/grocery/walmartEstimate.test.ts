import { describe, expect, it } from 'vitest'

import type { BasketLine } from '@/libs/basket'

import { estimateWalmartCart } from './walmartEstimate'

const ITEMS = { eggs: { id: '111' }, milk: { id: '222' } }

const line = (key: string, cost: number): BasketLine => ({ key, cost }) as BasketLine

describe('estimateWalmartCart', () => {
  it('adds up the lines Walmart can take, leaving out checked items', () => {
    const lines = [line('eggs', 2.79), line('milk', 5.32), line('pollo_asado', 15)]

    const { subtotal, shortBy } = estimateWalmartCart(lines, new Set(['milk']), ITEMS)

    expect(subtotal).toBeCloseTo(2.79)
    expect(shortBy).toBeCloseTo(32.21)
  })

  it('is not short once the subtotal clears the minimum', () => {
    const lines = [line('eggs', 20), line('milk', 15)]

    expect(estimateWalmartCart(lines, new Set(), ITEMS).shortBy).toBe(0)
  })
})
