import type {
  GrocerAdapter,
  HandoffLine,
  HandoffRequest,
  HandoffResult,
  WalmartProduct,
} from './groceryTypes'

import { HandoffError } from './groceryTypes'

const ADD_TO_CART_URL = 'https://www.walmart.com/sc/cart/addToCart'

type WalmartConfig = {
  // An Impact tracking link (goto.walmart.com/c/...). When set, the cart link is wrapped in it
  // so orders earn a commission. The link works without it.
  affiliateLink?: string
}

type CartEntry = { id: string; quantity: number }

// What one line puts in the cart. A Walmart product that holds a different amount than the price
// book's pack buys enough units to cover what the recipes use: 6 eggs from 4-count packs is 2.
// Otherwise it buys each pack size the basket picked, under that size's id when it has one.
const cartEntriesFor = (line: HandoffLine, product: WalmartProduct): CartEntry[] => {
  const { pounds, packs, packCount, quantity } = line
  if (product.packQuantity)
    return [
      { id: product.id, quantity: Math.max(1, Math.ceil(quantity / product.packQuantity - 1e-9)) },
    ]
  if (pounds !== undefined || packs.length === 0) return [{ id: product.id, quantity: packCount }]
  return packs.map(({ pack, count }) => ({ id: product.sizes?.[pack] ?? product.id, quantity: count }))
}

// The cart's items param, with an id that shows up twice added up into one entry
const toItemsParam = (entries: CartEntry[]): string => {
  const totals = new Map<string, number>()
  entries.forEach(({ id, quantity }) => totals.set(id, (totals.get(id) ?? 0) + quantity))
  return Array.from(totals, ([id, quantity]) => `${id}_${quantity}`).join(',')
}

// Walmart's add-to-cart service: a plain link that fills a Walmart cart, with no sign-in on our
// side. It needs a Walmart item id per line, from the price book. A basket with any line that
// has none is refused rather than sent short, since the picker already lists those lines.
// Still to test before launch: that the link with storeId fills the grocery cart, not a
// ship-to-home one (docs/grocery-services.md, open question 1).
export const createWalmartAdapter = ({ affiliateLink }: WalmartConfig = {}): GrocerAdapter => {
  const handoff = async ({ lines, storeId }: HandoffRequest): Promise<HandoffResult> => {
    const missing = lines.filter(({ walmart }) => !walmart)
    if (missing.length > 0)
      throw new HandoffError(
        'GROCER_MISSING_ITEMS',
        `Walmart can't add ${missing.map(({ name }) => name).join(', ')}. Check them off if you'll get them elsewhere, or pick another store.`
      )

    const entries = lines.flatMap((line) => (line.walmart ? cartEntriesFor(line, line.walmart) : []))
    const params = new URLSearchParams({ items: toItemsParam(entries) })
    if (storeId) params.set('storeId', storeId)
    const cartUrl = `${ADD_TO_CART_URL}?${params.toString()}`
    const url = affiliateLink
      ? `${affiliateLink}${affiliateLink.includes('?') ? '&' : '?'}u=${encodeURIComponent(cartUrl)}`
      : cartUrl

    const substitutes = lines.flatMap((line) =>
      line.walmart?.substitute ? [{ line, product: line.walmart.substitute }] : []
    )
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
