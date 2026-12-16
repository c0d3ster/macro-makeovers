import { describe, expect, it } from 'vitest'

import type { GrocerProduct } from '@/libs/basket'

import type { HandoffLine } from './groceryTypes'

import { testLine } from './testLines'
import { createWalmartAdapter } from './walmartAdapter'

const PRODUCTS: Record<string, GrocerProduct> = {
  eggs: { productId: '111', sizeProductIds: { '12 ct': '112' } },
  milk: { productId: '222' },
  chicken: { productId: '333', packQuantity: 3 },
  breast: {
    productId: '555',
    packQuantity: 1.65,
    sizeProductIds: { 'family tray (~4.7 lb)': '556' },
  },
  avocado: {
    productId: '444',
    packQuantity: 4,
    substitute: 'Fresh Hass Avocados, 4 count bag',
  },
}

const walmartLine = (key: string, overrides: Partial<HandoffLine> = {}): HandoffLine =>
  testLine(key, {
    ...(PRODUCTS[key] ? { products: { walmart: PRODUCTS[key] } } : {}),
    ...overrides,
  })

const itemsParam = async (...lines: HandoffLine[]): Promise<string | null> => {
  const { url } = await createWalmartAdapter().handoff({ lines })
  return new URL(url).searchParams.get('items')
}

describe('createWalmartAdapter', () => {
  it('builds an add-to-cart link with item ids, pack counts and the store', async () => {
    const result = await createWalmartAdapter().handoff({
      lines: [
        walmartLine('eggs', { packCount: 2, packs: [{ pack: '6 ct', count: 2, packQuantity: 6 }] }),
        walmartLine('milk'),
      ],
      storeId: '5260',
    })
    const url = new URL(result.url)

    expect(url.origin + url.pathname).toBe('https://www.walmart.com/sc/cart/addToCart')
    expect(url.searchParams.get('items')).toBe('111_2,222_1')
    expect(url.searchParams.get('storeId')).toBe('5260')
    expect(result.unmatched).toEqual([])
  })

  it('buys each pack size under its own id', async () => {
    const line = walmartLine('eggs', {
      packCount: 2,
      packs: [
        { pack: '12 ct', count: 1, packQuantity: 12 },
        { pack: '6 ct', count: 1, packQuantity: 6 },
      ],
    })

    expect(await itemsParam(line)).toBe('112_1,111_1')
  })

  it('buys enough Walmart packs to cover items priced by weight', async () => {
    const line = walmartLine('chicken', { packCount: 4, pounds: 3.5, quantity: 3.5, packs: [] })

    expect(await itemsParam(line)).toBe('333_2')
  })

  it('buys a bigger size the basket picked under its own id, even with a pack quantity', async () => {
    const line = walmartLine('breast', {
      quantity: 3.5,
      pounds: 3.5,
      packCount: 4,
      packs: [{ pack: 'family tray (~4.7 lb)', count: 1, packQuantity: 4.7 }],
    })

    expect(await itemsParam(line)).toBe('556_1')
  })

  it('covers what a bigger size leaves with the mapped product', async () => {
    const line = walmartLine('breast', {
      quantity: 6,
      pounds: 6,
      packCount: 6,
      packs: [{ pack: 'family tray (~4.7 lb)', count: 1, packQuantity: 4.7 }],
    })

    expect(await itemsParam(line)).toBe('556_1,555_1')
  })

  it('buys the mapped product when the basket buys loose pounds', async () => {
    const line = walmartLine('breast', { quantity: 1.5, pounds: 1.5, packCount: 2, packs: [] })

    expect(await itemsParam(line)).toBe('555_1')
  })

  it('buys enough units when the Walmart pack holds a different count', async () => {
    const line = walmartLine('avocado', {
      quantity: 6,
      packCount: 1,
      packs: [{ pack: '6 ct', count: 1, packQuantity: 6 }],
    })

    expect(await itemsParam(line)).toBe('444_2')
  })

  it('reports lines filled with a different product', async () => {
    const result = await createWalmartAdapter().handoff({
      lines: [walmartLine('eggs'), walmartLine('avocado', { quantity: 4 })],
    })

    expect(result.substitutes?.map(({ line, product }) => [line.key, product])).toEqual([
      ['avocado', 'Fresh Hass Avocados, 4 count bag'],
    ])
  })

  it('sends what it can and returns lines Walmart has no id for as unmatched', async () => {
    const result = await createWalmartAdapter().handoff({
      lines: [walmartLine('eggs'), testLine('cilantro')],
    })

    expect(new URL(result.url).searchParams.get('items')).toBe('111_1')
    expect(result.matched.map(({ key }) => key)).toEqual(['eggs'])
    expect(result.unmatched.map(({ key }) => key)).toEqual(['cilantro'])
  })

  it('refuses a basket with nothing Walmart can add', async () => {
    const send = createWalmartAdapter().handoff({ lines: [testLine('cilantro')] })

    await expect(send).rejects.toMatchObject({ code: 'GROCER_NO_MATCHES' })
  })

  it('wraps the link in the affiliate link when one is set', async () => {
    const adapter = createWalmartAdapter({ affiliateLink: 'https://goto.walmart.com/c/1/2/3' })
    const { url } = await adapter.handoff({ lines: [walmartLine('eggs')] })
    const wrapped = new URL(url)

    expect(wrapped.origin).toBe('https://goto.walmart.com')
    expect(wrapped.searchParams.get('u')).toBe(
      'https://www.walmart.com/sc/cart/addToCart?items=111_1'
    )
  })
})
