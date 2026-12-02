import type { BasketLine } from '@/libs/basket'

import type { WalmartItem } from './walmartItems'

import { WALMART_ITEMS } from './walmartItems'

// Walmart charges a fee on pickup and delivery orders under its minimum, Walmart+ included in
// some areas. Recheck both numbers now and then.
export const WALMART_ORDER_MINIMUM = 35
export const WALMART_SMALL_ORDER_FEE = 6.99

export type WalmartEstimate = {
  // Whole packs of the lines Walmart can take, at our price book's prices
  subtotal: number
  // How far the subtotal is under the minimum. Zero once it clears it.
  shortBy: number
}

// What the Walmart cart should come to before fees: the lines it can take, checked-off items
// left out, priced the way the basket prices the trip. The real cart can differ where Walmart's
// product is a substitute or its packs are bigger.
export const estimateWalmartCart = (
  lines: readonly BasketLine[],
  checked: ReadonlySet<string>,
  items: Record<string, WalmartItem> = WALMART_ITEMS
): WalmartEstimate => {
  const subtotal = lines
    .filter(({ key }) => items[key] && !checked.has(key))
    .reduce((total, { cost }) => total + cost, 0)
  return { subtotal, shortBy: Math.max(0, WALMART_ORDER_MINIMUM - subtotal) }
}
