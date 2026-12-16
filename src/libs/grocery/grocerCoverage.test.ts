import { describe, expect, it } from 'vitest'

import type { BasketItem, BasketLine } from '@/libs/basket'

import { grocerCart, grocerTakes, unitsToBuy } from './grocerCoverage'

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

const line = (key: string, cost: number, walmartId?: string): BasketLine =>
  ({
    key,
    cost,
    item: item(walmartId ? { grocers: { walmart: { productId: walmartId } } } : {}),
  }) as BasketLine

describe('grocerTakes', () => {
  it('needs a product id at Walmart and nothing at grocers that search', () => {
    expect(grocerTakes('walmart', item())).toBe(false)
    expect(grocerTakes('walmart', item({ grocers: { walmart: { substitute: 'x' } } }))).toBe(
      false
    )
    expect(grocerTakes('walmart', item({ grocers: { walmart: { productId: '1' } } }))).toBe(true)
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

  it("buys whole units of a grocer's own pack, like a whole tray for part of one", () => {
    const thighs = {
      key: 'thighs',
      cost: 5.88,
      quantity: 1.5,
      purchases: [],
      item: item({
        pack: 'per lb',
        packQuantity: 1,
        unit: 'lb',
        price: 3.92,
        grocers: { walmart: { productId: '1', packQuantity: 2.75 } },
      }),
    } as BasketLine

    expect(grocerCart('walmart', [thighs], new Set()).subtotal).toBeCloseTo(10.78)
    expect(grocerCart('kroger', [thighs], new Set()).subtotal).toBeCloseTo(5.88)
  })

  it('prices a bigger size the basket picked at its own price', () => {
    const tray = { pack: 'family tray (~4.7 lb)', packQuantity: 4.7, price: 12.08 }
    const breasts = {
      key: 'breasts',
      cost: 12.08,
      quantity: 3,
      purchases: [{ size: tray, count: 1 }],
      item: item({
        pack: 'per lb',
        packQuantity: 1,
        unit: 'lb',
        price: 4.99,
        sizes: [tray],
        grocers: {
          walmart: {
            productId: '1',
            packQuantity: 1.65,
            sizeProductIds: { 'family tray (~4.7 lb)': '2' },
          },
        },
      }),
    } as BasketLine

    expect(grocerCart('walmart', [breasts], new Set()).subtotal).toBeCloseTo(12.08)
  })

  it('misses nothing at a grocer that searches', () => {
    expect(grocerCart('kroger', lines, new Set()).missing).toEqual([])
  })
})

describe('unitsToBuy', () => {
  it("covers what the recipes use in the grocer's own pack size", () => {
    expect(unitsToBuy({ quantity: 6, packCount: 1 }, { packQuantity: 4 })).toBe(2)
    expect(unitsToBuy({ quantity: 3.5, packCount: 4 }, { packQuantity: 3 })).toBe(2)
  })

  it("buys the basket's pack count when the grocer's pack matches", () => {
    expect(unitsToBuy({ quantity: 6, packCount: 1 })).toBe(1)
    expect(unitsToBuy({ quantity: 6, packCount: 1 }, { productId: '1' })).toBe(1)
  })
})
