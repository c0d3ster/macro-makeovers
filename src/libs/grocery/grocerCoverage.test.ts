import { describe, expect, it } from 'vitest'

import type { BasketItem, BasketLine } from '@/libs/basket'

import { grocerCart, grocerTakes, walmartProductFor } from './grocerCoverage'

const item = (overrides: Partial<BasketItem> = {}): BasketItem => ({
  name: 'Item',
  pack: '16 oz tub',
  packQuantity: 16,
  unit: 'oz',
  price: 3,
  section: 'dairy',
  pantry: false,
  perishable: false,
  ...overrides,
})

const line = (key: string, cost: number, walmartItemId?: string): BasketLine =>
  ({ key, cost, item: item(walmartItemId ? { walmartItemId } : {}) }) as BasketLine

describe('walmartProductFor', () => {
  it('collects the base id, size ids by pack, pack quantity, and substitute', () => {
    const product = walmartProductFor(
      item({
        walmartItemId: '1',
        walmartPackQuantity: 3,
        walmartSubstitute: 'Other brand',
        sizes: [
          { pack: '32 oz tub', packQuantity: 32, price: 5, walmartItemId: '2' },
          { pack: '64 oz tub', packQuantity: 64, price: 9 },
        ],
      })
    )

    expect(product).toEqual({
      id: '1',
      sizes: { '32 oz tub': '2' },
      packQuantity: 3,
      substitute: 'Other brand',
    })
  })

  it('is undefined without a base id', () => {
    expect(walmartProductFor(item())).toBeUndefined()
  })
})

describe('grocerTakes', () => {
  it('needs a Walmart id for Walmart and nothing for grocers that search', () => {
    expect(grocerTakes('walmart', item())).toBe(false)
    expect(grocerTakes('walmart', item({ walmartItemId: '1' }))).toBe(true)
    expect(grocerTakes('kroger', item())).toBe(true)
  })
})

describe('grocerCart', () => {
  const lines = [line('eggs', 2.79, '1'), line('milk', 5.32, '2'), line('tahini', 9.98)]

  it('adds up every line still to buy and lists the ones the grocer cannot take', () => {
    const cart = grocerCart('walmart', lines, new Set(['milk']))

    expect(cart.subtotal).toBeCloseTo(12.77)
    expect(cart.missing.map(({ key }) => key)).toEqual(['tahini'])
  })

  it('drops a missing line once it is checked off', () => {
    expect(grocerCart('walmart', lines, new Set(['tahini'])).missing).toEqual([])
  })

  it('misses nothing at a grocer that searches', () => {
    expect(grocerCart('kroger', lines, new Set()).missing).toEqual([])
  })
})
