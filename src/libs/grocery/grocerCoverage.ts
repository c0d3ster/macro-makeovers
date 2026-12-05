import type { BasketItem, BasketLine } from '@/libs/basket'

import type { GrocerId, WalmartProduct } from './groceryTypes'

// Which basket items each grocer can put in a cart. Kroger and Instacart search their catalog for
// every line, so they take any item. Walmart needs an item id from the price book.

export const walmartProductFor = (item: BasketItem): WalmartProduct | undefined => {
  if (!item.walmartItemId) return undefined
  const sizes = Object.fromEntries(
    (item.sizes ?? []).flatMap(({ pack, walmartItemId }) =>
      walmartItemId ? [[pack, walmartItemId]] : []
    )
  )
  return {
    id: item.walmartItemId,
    ...(Object.keys(sizes).length > 0 ? { sizes } : {}),
    ...(item.walmartPackQuantity ? { packQuantity: item.walmartPackQuantity } : {}),
    ...(item.walmartSubstitute ? { substitute: item.walmartSubstitute } : {}),
  }
}

export const grocerTakes = (grocer: GrocerId, item: BasketItem): boolean =>
  grocer !== 'walmart' || walmartProductFor(item) !== undefined

export type GrocerCart = {
  // What the cart should come to before fees, priced the way the basket prices the trip
  subtotal: number
  // Lines still to buy that this grocer can't take
  missing: BasketLine[]
}

// What sending the basket to a grocer would buy: every line not checked off, and the ones the
// grocer can't take. The real cart can differ where the grocer's product or pack differs.
export const grocerCart = (
  grocer: GrocerId,
  lines: readonly BasketLine[],
  checked: ReadonlySet<string>
): GrocerCart => {
  const toBuy = lines.filter(({ key }) => !checked.has(key))
  return {
    subtotal: toBuy.reduce((total, { cost }) => total + cost, 0),
    missing: toBuy.filter(({ item }) => !grocerTakes(grocer, item)),
  }
}
