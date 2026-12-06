import type { HandoffLine, HandoffMeasure } from './groceryTypes'
import type { KrogerProduct } from './krogerApi'

// Picking a Kroger product for a line and how many to buy. Kroger's search ranks by relevance,
// not by size or stock, so the first hit can be a 4-lemon tray for a line that wants 2 lemons,
// or a product the store is out of.

type Size = { quantity: number; unit: 'each' | 'oz' | 'floz' }

const OUNCES_PER_POUND = 16

// Kroger's size label as an amount: "4 ct", "1 each", "16 oz", "2 lb", "32 fl oz". Labels it
// can't read give nothing, and the line's own pack count is used instead.
export const krogerSize = (label?: string): Size | undefined => {
  const text = (label ?? '').toLowerCase().trim()
  const match = /^(\d+(?:\.\d+)?)\s*(fl oz|oz|lb|lbs|ct|count|each|ea|pk|pack)\b/.exec(text)
  if (!match) return text === 'each' ? { quantity: 1, unit: 'each' } : undefined
  const quantity = Number(match[1])
  const unit = match[2]
  if (!quantity) return undefined
  if (unit === 'fl oz') return { quantity, unit: 'floz' }
  if (unit === 'oz') return { quantity, unit: 'oz' }
  if (unit === 'lb' || unit === 'lbs') return { quantity: quantity * OUNCES_PER_POUND, unit: 'oz' }
  return { quantity, unit: 'each' }
}

// What the line needs, in the same terms as krogerSize
const lineNeed = ({ unit, quantity }: HandoffMeasure): Size | undefined => {
  if (unit === 'each') return { quantity, unit: 'each' }
  if (unit === 'oz') return { quantity, unit: 'oz' }
  if (unit === 'lb') return { quantity: quantity * OUNCES_PER_POUND, unit: 'oz' }
  if (unit.startsWith('fl oz')) return { quantity, unit: 'floz' }
  return undefined
}

const OUT_OF_STOCK = 'TEMPORARILY_OUT_OF_STOCK'

export const krogerInStock = ({ items }: KrogerProduct): boolean => {
  const item = items?.[0]
  if (item?.inventory?.stockLevel === OUT_OF_STOCK) return false
  return item?.fulfillment?.curbside !== false
}

// Units of a product that cover the line: 2 lemons from 4-count trays is 1 tray. Undefined
// when the product's size can't be compared with what the line needs.
const unitsCovering = (line: HandoffLine, product: KrogerProduct): number | undefined => {
  const size = krogerSize(product.items?.[0]?.size)
  if (!size) return undefined
  // Sold by weight is priced per pound, and one unit in the cart is one pound
  if (product.items?.[0]?.soldBy === 'WEIGHT') return undefined
  const need = line.measures
    .map(lineNeed)
    .find((measure) => measure?.unit === size.unit)
  if (!need) return undefined
  return Math.max(1, Math.ceil(need.quantity / size.quantity - 1e-9))
}

export type KrogerPick = { product: KrogerProduct; quantity: number }

const isOrganic = (text?: string): boolean => /\borganic\b/i.test(text ?? '')

// Organic costs more, so it's picked only when the line asks for it, or when the store has
// nothing else
const preferConventional = (
  line: HandoffLine,
  products: readonly KrogerProduct[]
): readonly KrogerProduct[] => {
  if (isOrganic(line.name) || isOrganic(line.searchTerm)) return products
  const conventional = products.filter(({ description }) => !isOrganic(description))
  return conventional.length > 0 ? conventional : products
}

// Only the top matches are weighed, so a cheaper but unrelated product further down can't win
const CANDIDATES = 5

const shelfPrice = ({ items }: KrogerProduct): number | undefined => {
  const { regular, promo } = items?.[0]?.price ?? {}
  if (promo && promo > 0) return promo
  return regular && regular > 0 ? regular : undefined
}

// The cheapest way among the top in-stock matches to cover the line, comparing products whose
// size can be read: 2 single lemons over a 4-lemon tray when the singles cost less. With no
// readable size, the most relevant match at the fallback count. Undefined when nothing is in
// stock.
export const pickKrogerProduct = (
  line: HandoffLine,
  products: readonly KrogerProduct[],
  fallbackQuantity: number = line.packCount
): KrogerPick | undefined => {
  const inStock = preferConventional(line, products.filter(krogerInStock)).slice(0, CANDIDATES)
  const sized = inStock.flatMap((product) => {
    const quantity = unitsCovering(line, product)
    return quantity === undefined ? [] : [{ product, quantity }]
  })
  const cost = ({ product, quantity }: KrogerPick): number =>
    (shelfPrice(product) ?? Number.POSITIVE_INFINITY) * quantity
  // Stable on ties, so relevance breaks them
  const [best] = [...sized].sort((a, b) => cost(a) - cost(b))
  if (best) return best
  const [first] = inStock
  return first ? { product: first, quantity: fallbackQuantity } : undefined
}
