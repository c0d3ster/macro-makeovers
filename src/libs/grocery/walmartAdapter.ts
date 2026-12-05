import type { GrocerProduct } from '@/libs/basket'

import type { GrocerAdapter, HandoffLine, HandoffRequest, HandoffResult } from './groceryTypes'

import { unitsToBuy } from './grocerCoverage'
import { HandoffError } from './groceryTypes'

const ADD_TO_CART_URL = 'https://www.walmart.com/sc/cart/addToCart'

type WalmartConfig = {
  // An Impact tracking link (goto.walmart.com/c/...). When set, the cart link is wrapped in it
  // so orders earn a commission. The link works without it.
  affiliateLink?: string
}

type CartEntry = { id: string; quantity: number }

// What one line puts in the cart. A product with its own pack quantity buys enough units to cover
// what the recipes use. Otherwise it buys each pack size the basket picked, under that size's id
// when it has one, and items priced by weight buy whole pounds.
const cartEntriesFor = (line: HandoffLine, product: GrocerProduct, id: string): CartEntry[] => {
  if (product.packQuantity || line.pounds !== undefined || line.packs.length === 0)
    return [{ id, quantity: unitsToBuy(line, product) }]
  return line.packs.map(({ pack, count }) => ({
    id: product.sizeProductIds?.[pack] ?? id,
    quantity: count,
  }))
}

// The cart's items param, with an id that shows up twice added up into one entry
const toItemsParam = (entries: CartEntry[]): string => {
  const totals = new Map<string, number>()
  entries.forEach(({ id, quantity }) => totals.set(id, (totals.get(id) ?? 0) + quantity))
  return Array.from(totals, ([id, quantity]) => `${id}_${quantity}`).join(',')
}

// Walmart's add-to-cart service: a plain link that fills a Walmart cart, with no sign-in on our
// side. It needs a Walmart product id per line, from the price book. A basket with any line that
// has none is refused rather than sent short, since the picker already lists those lines.
// Still to test before launch: that the link with storeId fills the grocery cart, not a
// ship-to-home one (docs/grocery-services.md, open question 1).
export const createWalmartAdapter = ({ affiliateLink }: WalmartConfig = {}): GrocerAdapter => {
  const handoff = async ({ lines, storeId }: HandoffRequest): Promise<HandoffResult> => {
    const missing = lines.filter(({ products }) => !products?.walmart?.productId)
    if (missing.length > 0)
      throw new HandoffError(
        'GROCER_MISSING_ITEMS',
        `Walmart can't add ${missing.map(({ name }) => name).join(', ')}. Check them off if you'll get them elsewhere, or pick another store.`
      )

    const entries = lines.flatMap((line) => {
      const product = line.products?.walmart
      return product?.productId ? cartEntriesFor(line, product, product.productId) : []
    })
    const params = new URLSearchParams({ items: toItemsParam(entries) })
    if (storeId) params.set('storeId', storeId)
    const cartUrl = `${ADD_TO_CART_URL}?${params.toString()}`
    const url = affiliateLink
      ? `${affiliateLink}${affiliateLink.includes('?') ? '&' : '?'}u=${encodeURIComponent(cartUrl)}`
      : cartUrl

    const substitutes = lines.flatMap((line) => {
      const product = line.products?.walmart?.substitute
      return product ? [{ line, product }] : []
    })
    return {
      grocer: 'walmart',
      url,
      matched: lines,
      unmatched: [],
      ...(substitutes.length > 0 ? { substitutes } : {}),
    }
  }

  return { id: 'walmart', handoff }
}
