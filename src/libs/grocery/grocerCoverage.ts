import type { BasketItem, BasketLine, GrocerProduct } from '@/libs/basket'

import type { GrocerId } from './groceryTypes'

// Which basket items each grocer can put in a cart. Grocers that search their catalog (Kroger,
// Instacart) take any item. Grocers that need a product id (Walmart) take only items whose price
// book entry has one for them.
const NEEDS_PRODUCT_ID: ReadonlySet<GrocerId> = new Set(['walmart'])

const needsProductId = (grocer: GrocerId): boolean => NEEDS_PRODUCT_ID.has(grocer)

const grocerProductFor = (
  grocer: GrocerId,
  item: BasketItem
): GrocerProduct | undefined => item.grocers?.[grocer]

export const grocerTakes = (grocer: GrocerId, item: BasketItem): boolean =>
  !needsProductId(grocer) || Boolean(grocerProductFor(grocer, item)?.productId)

type GrocerCart = {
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

// How many of a grocer's units cover a line. A product that holds a different amount than the
// price book's pack buys enough to cover what the recipes use: 6 eggs from 4-count packs is 2.
// Otherwise it is the line's own pack count.
export const unitsToBuy = (
  { quantity, packCount }: { quantity: number; packCount: number },
  product?: GrocerProduct
): number =>
  product?.packQuantity
    ? Math.max(1, Math.ceil(quantity / product.packQuantity - 1e-9))
    : packCount
