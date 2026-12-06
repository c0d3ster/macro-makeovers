import type {
  GrocerAdapter,
  GrocerQuote,
  HandoffLine,
  HandoffRequest,
  HandoffResult,
} from './groceryTypes'
import type { KrogerClient } from './krogerApi'

import { unitsToBuy } from './grocerCoverage'
import { HandoffError } from './groceryTypes'
import { krogerShelfPrice } from './krogerApi'
import { krogerInStock, pickKrogerProduct } from './krogerMatching'

// Kroger banners keep their own sites, and the member's cart shows on their banner's site.
// Anything not listed opens kroger.com, which signs in to the same account.
const BANNER_SITES: Record<string, string> = {
  KROGER: 'www.kroger.com',
  RALPHS: 'www.ralphs.com',
  FREDMEYER: 'www.fredmeyer.com',
  KINGSOOPERS: 'www.kingsoopers.com',
  FRYS: 'www.frysfood.com',
  SMITHS: 'www.smithsfoodanddrug.com',
  QFC: 'www.qfc.com',
  MARIANOS: 'www.marianos.com',
  HARRISTEETER: 'www.harristeeter.com',
  DILLONS: 'www.dillons.com',
  PICKNSAVE: 'www.picknsave.com',
  METROMARKET: 'www.metromarket.net',
  CITYMARKET: 'www.citymarket.com',
  BAKERS: 'www.bakersplus.com',
  GERBES: 'www.gerbes.com',
  JAYC: 'www.jaycfoods.com',
  PAYLESS: 'www.pay-less.com',
  FOOD4LESS: 'www.food4less.com',
  FOODSCO: 'www.foodsco.net',
}

export const krogerCartUrl = (chain?: string): string => {
  const site = BANNER_SITES[(chain ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')]
  return `https://${site ?? 'www.kroger.com'}/cart`
}

// Searches run a few at a time so a 30 line basket doesn't fire 30 calls at once
const SEARCH_CONCURRENCY = 5

const mapInBatches = async <T, R>(
  items: T[],
  size: number,
  map: (item: T) => Promise<R>
): Promise<R[]> => {
  const results: R[] = []
  for (let start = 0; start < items.length; start += size) {
    results.push(...(await Promise.all(items.slice(start, start + size).map(map))))
  }
  return results
}

type KrogerAdapterConfig = {
  client: KrogerClient
  // The member's Kroger access token, refreshed if needed. Undefined until they connect Kroger.
  getMemberToken: () => Promise<string | undefined>
}

// Kroger: a real cart at the member's own store, at in-store prices with their digital coupons.
// Each line is searched at the store for a UPC, unless the price book pins one, then the matches
// go into the cart for pickup. The same lookup prices the basket before sending.
// The public Cart API can add but not read or remove, so a second send adds the items again.
export const createKrogerAdapter = ({
  client,
  getMemberToken,
}: KrogerAdapterConfig): GrocerAdapter => {
  // Each line's product and price at the store: the pinned UPC when the price book has one,
  // else the first search match. Quantity is whole units of that product.
  const priceLines = async (lines: HandoffLine[], storeId: string) => {
    const found = await mapInBatches(lines, SEARCH_CONCURRENCY, async (line) => {
      const mapped = line.products?.kroger
      // A pinned product is exact, so it's used unless the store says it's out
      if (mapped?.productId) {
        const pinned = await client.productAt(mapped.productId, storeId).catch(() => undefined)
        if (!pinned || krogerInStock(pinned))
          return {
            line,
            upc: mapped.productId,
            price: pinned ? krogerShelfPrice(pinned) : undefined,
            quantity: unitsToBuy(line, mapped),
          }
      }
      const products = await client.findProducts(mapped?.searchTerm ?? line.searchTerm, storeId)
      const pick = pickKrogerProduct(line, products, unitsToBuy(line, mapped))
      return {
        line,
        upc: pick?.product.upc,
        price: pick ? krogerShelfPrice(pick.product) : undefined,
        quantity: pick?.quantity ?? 0,
      }
    })
    const matched = found.flatMap(({ line, upc, price, quantity }) =>
      upc ? [{ line, upc, price, quantity }] : []
    )
    // Not found, or out of stock at the store
    const unmatched: HandoffLine[] = found.filter(({ upc }) => !upc).map(({ line }) => line)
    const priced = matched.filter(({ price }) => price !== undefined)
    const total = priced.reduce((sum, { quantity, price = 0 }) => sum + price * quantity, 0)
    return { matched, unmatched, total, unpricedCount: matched.length - priced.length }
  }

  const requireStore = (storeId?: string): string => {
    if (!storeId)
      throw new HandoffError('GROCER_STORE_REQUIRED', 'Pick your Kroger store first.')
    return storeId
  }

  // The store's prices before sending, on the app's own token: no Kroger sign-in needed
  const quote = async ({ lines, storeId }: HandoffRequest): Promise<GrocerQuote> => {
    const { total, unpricedCount, unmatched } = await priceLines(lines, requireStore(storeId))
    return { total, unpricedCount, unmatched }
  }

  const handoff = async ({ lines, storeId }: HandoffRequest): Promise<HandoffResult> => {
    const store = requireStore(storeId)
    const memberToken = await getMemberToken()
    if (!memberToken)
      throw new HandoffError(
        'GROCER_AUTH_REQUIRED',
        'Connect your Kroger account to send your basket.'
      )

    const { matched, unmatched, total, unpricedCount } = await priceLines(lines, store)
    if (matched.length === 0)
      throw new HandoffError(
        'GROCER_NO_MATCHES',
        'Kroger found none of these items at your store. Copy the list instead.'
      )

    await client.addToCart(
      memberToken,
      matched.map(({ upc, quantity }) => ({ upc, quantity }))
    )
    // The cart link is a nicety: if the store lookup fails, kroger.com still works
    const chain = await client.storeChain(store).catch(() => undefined)

    const substitutes = matched.flatMap(({ line }) => {
      const product = line.products?.kroger?.substitute
      return product ? [{ line, product }] : []
    })
    return {
      grocer: 'kroger',
      url: krogerCartUrl(chain),
      matched: matched.map(({ line }) => line),
      unmatched,
      // The store's prices for what went in, so the member sees a total before checkout
      storePrices: { total, unpricedCount },
      ...(substitutes.length > 0 ? { substitutes } : {}),
    }
  }

  return { id: 'kroger', handoff, quote, findStores: client.findStores }
}
