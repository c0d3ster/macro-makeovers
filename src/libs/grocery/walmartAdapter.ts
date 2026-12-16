import type { GrocerProduct } from '@/libs/basket'

import type { GrocerAdapter, HandoffLine, HandoffRequest, HandoffResult } from './groceryTypes'

import { grocerBuys } from './grocerCoverage'
import { HandoffError } from './groceryTypes'

const ADD_TO_CART_URL = 'https://www.walmart.com/sc/cart/addToCart'

type WalmartConfig = {
  // An Impact tracking link (goto.walmart.com/c/...). When set, the cart link is wrapped in it
  // so orders earn a commission. The link works without it.
  affiliateLink?: string
}

type CartEntry = { id: string; quantity: number }

// What one line puts in the cart: bigger sizes the basket picked under their own ids, and enough
// of the mapped product to cover the rest (grocerBuys)
const cartEntriesFor = (line: HandoffLine, product: GrocerProduct, id: string): CartEntry[] =>
  grocerBuys(line, product).map(({ pack, count }) => ({
    id: pack !== undefined ? (product.sizeProductIds?.[pack] ?? id) : id,
    quantity: count,
  }))

// The cart's items param, with an id that shows up twice added up into one entry
const toItemsParam = (entries: CartEntry[]): string => {
  const totals = new Map<string, number>()
  entries.forEach(({ id, quantity }) => totals.set(id, (totals.get(id) ?? 0) + quantity))
  return Array.from(totals, ([id, quantity]) => `${id}_${quantity}`).join(',')
}

// Walmart's add-to-cart service: a plain link that fills a Walmart cart, with no sign-in on our
// side. It needs a Walmart product id per line, from the price book. Lines without one go back as
// unmatched so the summary lists them for the member to add, and the rest are still sent.
// Still to test before launch: that the link with storeId fills the grocery cart, not a
// ship-to-home one (docs/grocery-services.md, open question 1).
export const createWalmartAdapter = ({ affiliateLink }: WalmartConfig = {}): GrocerAdapter => {
  const handoff = async ({ lines, storeId }: HandoffRequest): Promise<HandoffResult> => {
    const matched = lines.filter(({ products }) => products?.walmart?.productId)
    const unmatched = lines.filter(({ products }) => !products?.walmart?.productId)
    if (matched.length === 0)
      throw new HandoffError('GROCER_NO_MATCHES', "Walmart can't add any of these items.")

    const entries = matched.flatMap((line) => {
      const product = line.products?.walmart
      return product?.productId ? cartEntriesFor(line, product, product.productId) : []
    })
    const params = new URLSearchParams({ items: toItemsParam(entries) })
    if (storeId) params.set('storeId', storeId)
    const cartUrl = `${ADD_TO_CART_URL}?${params.toString()}`
    const url = affiliateLink
      ? `${affiliateLink}${affiliateLink.includes('?') ? '&' : '?'}u=${encodeURIComponent(cartUrl)}`
      : cartUrl

    const substitutes = matched.flatMap((line) => {
      const product = line.products?.walmart?.substitute
      return product ? [{ line, product }] : []
    })
    return {
      grocer: 'walmart',
      url,
      matched,
      unmatched,
      ...(substitutes.length > 0 ? { substitutes } : {}),
    }
  }

  return { id: 'walmart', handoff }
}
