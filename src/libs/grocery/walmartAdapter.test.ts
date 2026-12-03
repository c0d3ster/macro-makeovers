import { describe, expect, it } from 'vitest'

import { testLine } from './testLines'
import { createWalmartAdapter } from './walmartAdapter'

const ITEMS = {
  eggs: { id: '111', sizes: { '12 ct': '112' } },
  milk: { id: '222' },
  chicken: { id: '333', lbPerUnit: 3 },
}

const itemsParam = async (...lines: ReturnType<typeof testLine>[]): Promise<string | null> => {
  const { url } = await createWalmartAdapter({ items: ITEMS }).handoff({ lines })
  return new URL(url).searchParams.get('items')
}

describe('createWalmartAdapter', () => {
  it('builds an add-to-cart link with item ids, pack counts and the store', async () => {
    const adapter = createWalmartAdapter({ items: ITEMS })
    const result = await adapter.handoff({
      lines: [
        testLine('eggs', { packCount: 2, packs: [{ pack: '6 ct', count: 2 }] }),
        testLine('milk'),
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
    const line = testLine('eggs', {
      packCount: 2,
      packs: [
        { pack: '12 ct', count: 1 },
        { pack: '6 ct', count: 1 },
      ],
    })

    expect(await itemsParam(line)).toBe('112_1,111_1')
  })

  it('buys enough Walmart packs to cover items priced by weight', async () => {
    const line = testLine('chicken', { packCount: 4, pounds: 3.5, packs: [] })

    expect(await itemsParam(line)).toBe('333_2')
  })

  it('returns lines without an item id as unmatched', async () => {
    const adapter = createWalmartAdapter({ items: ITEMS })
    const result = await adapter.handoff({ lines: [testLine('eggs'), testLine('cilantro')] })

    expect(result.matched.map(({ key }) => key)).toEqual(['eggs'])
    expect(result.unmatched.map(({ key }) => key)).toEqual(['cilantro'])
  })

  it('wraps the link in the affiliate link when one is set', async () => {
    const adapter = createWalmartAdapter({
      items: ITEMS,
      affiliateLink: 'https://goto.walmart.com/c/1/2/3',
    })
    const { url } = await adapter.handoff({ lines: [testLine('eggs')] })
    const wrapped = new URL(url)

    expect(wrapped.origin).toBe('https://goto.walmart.com')
    expect(wrapped.searchParams.get('u')).toBe(
      'https://www.walmart.com/sc/cart/addToCart?items=111_1'
    )
  })

  it('fails when nothing is mapped yet', async () => {
    const adapter = createWalmartAdapter({ items: {} })

    await expect(adapter.handoff({ lines: [testLine('eggs')] })).rejects.toMatchObject({
      code: 'GROCER_NO_MATCHES',
    })
  })
})
