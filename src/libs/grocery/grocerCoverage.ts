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

// A basket line in the shape grocerBuys reads, with each pack's size
const coverageOf = ({ item, quantity, packs, purchases }: BasketLine): CoverageLine => {
  const pounds = item.pack === 'per lb' ? quantity / item.packQuantity : undefined
  return {
    quantity,
    packCount: pounds !== undefined ? Math.max(1, Math.ceil(pounds - 1e-9)) : packs,
    packs: purchases.map(({ size, count }) => ({
      pack: size.pack,
      count,
      packQuantity: size.packQuantity,
    })),
    ...(pounds !== undefined ? { pounds } : {}),
  }
}

// What a line costs in this grocer's cart, bought the way grocerBuys buys it. A product with its
// own pack quantity, like a 2.75 lb tray of thighs, goes in as whole units, so 1.5 lb of thighs
// costs the whole tray. A line with nothing grocer-specific costs what the basket prices it at.
const grocerLineCost = (grocer: GrocerId, line: BasketLine): number => {
  const { item, purchases, cost } = line
  const product = grocerProductFor(grocer, item)
  if (!product?.packQuantity && !product?.sizeProductIds) return cost
  const buys = grocerBuys(coverageOf(line), product)
  if (!product.packQuantity && buys.every(({ pack }) => pack === undefined)) return cost
  const unitPrice = item.price / item.packQuantity
  return buys.reduce((total, { pack, count }) => {
    if (pack !== undefined) {
      const size = purchases.find((purchase) => purchase.size.pack === pack)?.size
      return total + count * (size?.price ?? 0)
    }
    if (product.packQuantity) return total + count * product.packQuantity * unitPrice
    return total + count * item.price
  }, 0)
}

// What sending the basket to a grocer would buy: every line not checked off, and the ones the
// grocer can't take. Prices come from the price book, so a grocer that reports its own prices
// (Kroger) can still differ.
export const grocerCart = (
  grocer: GrocerId,
  lines: readonly BasketLine[],
  checked: ReadonlySet<string>
): GrocerCart => {
  const toBuy = lines.filter(({ key }) => !checked.has(key))
  return {
    subtotal: toBuy.reduce((total, line) => total + grocerLineCost(grocer, line), 0),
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

// A line as grocerBuys reads it
export type CoverageLine = {
  quantity: number
  packCount: number
  packs: { pack: string; count: number; packQuantity: number }[]
  pounds?: number
}

// One entry of a grocer's cart: a bigger size under its own id, or (pack undefined) units of the
// grocer's own product
export type GrocerBuy = { pack?: string; count: number }

// What a grocer's cart buys for a line. Bigger sizes the basket picked, like a family tray, go in
// under their own id when the grocer has one. The grocer's own product covers the rest: enough
// units of its pack quantity when it has one, whole pounds for items priced by weight, otherwise
// the line's other packs.
export const grocerBuys = (line: CoverageLine, product?: GrocerProduct): GrocerBuy[] => {
  const sized = line.packs.filter(({ pack }) => product?.sizeProductIds?.[pack])
  const sizedBuys = sized.map(({ pack, count }) => ({ pack, count }))
  const covered = sized.reduce((total, { count, packQuantity }) => total + count * packQuantity, 0)
  const rest = line.quantity - covered
  if (sized.length > 0 && rest <= 1e-9) return sizedBuys

  const ownUnits = (): number => {
    if (product?.packQuantity) return Math.max(1, Math.ceil(rest / product.packQuantity - 1e-9))
    if (line.pounds !== undefined)
      return Math.max(1, Math.ceil((rest * line.pounds) / line.quantity - 1e-9))
    const unsized = line.packs.filter((pack) => !sized.includes(pack))
    return unsized.length > 0
      ? unsized.reduce((total, { count }) => total + count, 0)
      : line.packCount
  }
  return [...sizedBuys, { count: ownUnits() }]
}
