import { describe, expect, it } from 'vitest'

import { readContentCatalog } from '@/libs/basket/contentCatalog'

import { WALMART_ITEMS } from './walmartItems'

const { items: BASKET_ITEMS } = readContentCatalog()

describe('WALMART_ITEMS', () => {
  it('only maps items the basket has', () => {
    Object.keys(WALMART_ITEMS).forEach((key) => {
      expect(BASKET_ITEMS[key], key).toBeDefined()
    })
  })

  it('names sizes the price book sells, and pounds only for items priced by weight', () => {
    Object.entries(WALMART_ITEMS).forEach(([key, { lbPerUnit, sizes }]) => {
      const item = BASKET_ITEMS[key]!
      const packs = (item.sizes ?? []).map(({ pack }) => pack)
      Object.keys(sizes ?? {}).forEach((pack) => expect(packs, key).toContain(pack))
      if (lbPerUnit !== undefined) expect(item.pack, key).toBe('per lb')
    })
  })

  it('uses numeric Walmart item ids', () => {
    Object.entries(WALMART_ITEMS).forEach(([key, { id, sizes }]) => {
      ;[id, ...Object.values(sizes ?? {})].forEach((value) => expect(value, key).toMatch(/^\d+$/))
    })
  })
})
