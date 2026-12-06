import { describe, expect, it } from 'vitest'

import type { KrogerProduct } from './krogerApi'

import { krogerSize, pickKrogerProduct } from './krogerMatching'
import { testLine } from './testLines'

const product = (
  upc: string,
  size?: string,
  extra: { description?: string; stockLevel?: string } = {}
): KrogerProduct => ({
  upc,
  description: extra.description ?? upc,
  items: [
    {
      ...(size ? { size } : {}),
      price: { regular: 1, promo: 0 },
      ...(extra.stockLevel ? { inventory: { stockLevel: extra.stockLevel } } : {}),
    },
  ],
})

const lemons = testLine('lemon', {
  name: 'Lemon',
  packCount: 2,
  quantity: 2,
  measures: [{ quantity: 2, unit: 'each' }],
})

describe('krogerSize', () => {
  it('reads counts, ounces, pounds and fluid ounces', () => {
    expect(krogerSize('4 ct')).toEqual({ quantity: 4, unit: 'each' })
    expect(krogerSize('1 each')).toEqual({ quantity: 1, unit: 'each' })
    expect(krogerSize('2 lb')).toEqual({ quantity: 32, unit: 'oz' })
    expect(krogerSize('32 fl oz')).toEqual({ quantity: 32, unit: 'floz' })
    expect(krogerSize('family size')).toBeUndefined()
  })
})

describe('pickKrogerProduct', () => {
  it('covers the line the cheapest way: single lemons over a tray when they cost less', () => {
    const tray = { ...product('tray', '4 ct'), items: [{ size: '4 ct', price: { regular: 3.5 } }] }
    const single = { ...product('one', '1 each'), items: [{ size: '1 each', price: { regular: 0.79 } }] }

    expect(pickKrogerProduct(lemons, [tray, single])).toEqual({ product: single, quantity: 2 })
  })

  it('buys enough of a multi-pack to cover the line, not one per item', () => {
    expect(pickKrogerProduct(lemons, [product('tray', '4 ct')])).toEqual({
      product: product('tray', '4 ct'),
      quantity: 1,
    })
  })

  it('skips what the store is out of', () => {
    const pick = pickKrogerProduct(lemons, [
      product('out', '4 ct', { stockLevel: 'TEMPORARILY_OUT_OF_STOCK' }),
      product('in', '1 each'),
    ])

    expect(pick?.product.upc).toBe('in')
    expect(pick?.quantity).toBe(2)
    expect(
      pickKrogerProduct(lemons, [product('out', '4 ct', { stockLevel: 'TEMPORARILY_OUT_OF_STOCK' })])
    ).toBeUndefined()
  })

  it('passes over organic unless the item asks for it', () => {
    const turmeric = testLine('turmeric', { name: 'Ground turmeric', searchTerm: 'ground turmeric' })
    const products = [
      product('organic', '2 oz', { description: 'Simple Truth Organic Ground Turmeric' }),
      product('plain', '2 oz', { description: 'Kroger Ground Turmeric' }),
    ]

    expect(pickKrogerProduct(turmeric, products)?.product.upc).toBe('plain')
    expect(
      pickKrogerProduct({ ...turmeric, name: 'Organic ground turmeric' }, products)?.product.upc
    ).toBe('organic')
  })

  it('falls back to the given count when the size cannot be read', () => {
    expect(pickKrogerProduct(lemons, [product('bag')], 3)?.quantity).toBe(3)
  })
})
