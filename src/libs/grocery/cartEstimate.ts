import type { BasketLine } from '@/libs/basket'

import type { GrocerId } from './groceryTypes'

type SmallOrderFee = { minimum: number; fee: number }

// Pickup fees on orders under each grocer's minimum, checked 2026-12-02. Kroger's holds across
// its banners, Harris Teeter included. Instacart's fees vary by store, so it has none here.
export const SMALL_ORDER_FEES: Partial<Record<GrocerId, SmallOrderFee>> = {
  walmart: { minimum: 35, fee: 6.99 },
  kroger: { minimum: 35, fee: 4.95 },
}

// What a cart should come to before fees: the lines the grocer can take, checked-off items left
// out, priced the way the basket prices the trip. The real cart can differ where the grocer's
// product is a substitute or its packs are bigger.
export const estimateCartSubtotal = (
  lines: readonly BasketLine[],
  checked: ReadonlySet<string>,
  takes: (key: string) => boolean = () => true
): number =>
  lines
    .filter(({ key }) => takes(key) && !checked.has(key))
    .reduce((total, { cost }) => total + cost, 0)

// The grocer's fee and how far a cart is under its minimum. Undefined when no fee applies.
export const smallOrderShortfall = (
  grocer: GrocerId,
  subtotal: number
): (SmallOrderFee & { shortBy: number }) | undefined => {
  const rule = SMALL_ORDER_FEES[grocer]
  if (!rule || subtotal >= rule.minimum) return undefined
  return { ...rule, shortBy: rule.minimum - subtotal }
}
