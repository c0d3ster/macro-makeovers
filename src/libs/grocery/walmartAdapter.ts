import type {
  GrocerAdapter,
  HandoffLine,
  HandoffRequest,
  HandoffResult,
} from './groceryTypes'
import type { WalmartItem } from './walmartItems'

import { HandoffError } from './groceryTypes'
import { WALMART_ITEMS } from './walmartItems'

const ADD_TO_CART_URL = 'https://www.walmart.com/sc/cart/addToCart'

type WalmartConfig = {
  // Walmart products by basket item key. Defaults to the curated map in walmartItems.
  items?: Record<string, WalmartItem>
  // An Impact tracking link (goto.walmart.com/c/...). When set, the cart link is wrapped in it
  // so orders earn a commission. The link works without it.
  affiliateLink?: string
}

type CartEntry = { id: string; quantity: number }

// What one line puts in the cart. Items priced by weight buy enough Walmart packs to cover the
// pounds. Other items buy each pack size the basket picked, under that size's id when it has one.
const cartEntriesFor = (line: HandoffLine, item: WalmartItem): CartEntry[] => {
  const { pounds, packs, packCount } = line
  if (pounds !== undefined && item.lbPerUnit)
    return [{ id: item.id, quantity: Math.max(1, Math.ceil(pounds / item.lbPerUnit - 1e-9)) }]
  if (pounds !== undefined || packs.length === 0) return [{ id: item.id, quantity: packCount }]
  return packs.map(({ pack, count }) => ({ id: item.sizes?.[pack] ?? item.id, quantity: count }))
}

// The cart's items param, with an id that shows up twice added up into one entry
const toItemsParam = (entries: CartEntry[]): string => {
  const totals = new Map<string, number>()
  entries.forEach(({ id, quantity }) => totals.set(id, (totals.get(id) ?? 0) + quantity))
  return Array.from(totals, ([id, quantity]) => `${id}_${quantity}`).join(',')
}

// Walmart's add-to-cart service: a plain link that fills a Walmart cart, with no sign-in on our
// side. It needs a Walmart item id per line, so lines without one come back unmatched.
// Still to test before launch: that the link with storeId fills the grocery cart, not a
// ship-to-home one (docs/grocery-services.md, open question 1).
export const createWalmartAdapter = ({
  items = WALMART_ITEMS,
  affiliateLink,
}: WalmartConfig = {}): GrocerAdapter => {
  const handoff = async ({ lines, storeId }: HandoffRequest): Promise<HandoffResult> => {
    const matched = lines.filter(({ key }) => items[key])
    const unmatched = lines.filter(({ key }) => !items[key])
    if (matched.length === 0)
      throw new HandoffError(
        'GROCER_NO_MATCHES',
        'None of these items are mapped to Walmart yet. Copy the list instead.'
      )

    const entries = matched.flatMap((line) => cartEntriesFor(line, items[line.key]!))
    const params = new URLSearchParams({ items: toItemsParam(entries) })
    if (storeId) params.set('storeId', storeId)
    const cartUrl = `${ADD_TO_CART_URL}?${params.toString()}`
    const url = affiliateLink
      ? `${affiliateLink}${affiliateLink.includes('?') ? '&' : '?'}u=${encodeURIComponent(cartUrl)}`
      : cartUrl

    return { grocer: 'walmart', url, matched, unmatched }
  }

  return { id: 'walmart', handoff }
}
