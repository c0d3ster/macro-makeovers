import z from 'zod'

import { basketItemKeySchema } from './RecipeImportValidation'

const STORE_SECTIONS = [
  'produce',
  'meat',
  'dairy',
  'bakery',
  'frozen',
  'pantry',
  'spices',
] as const

const text = z.string().trim().min(1)
const amount = z.number().positive()
const price = z.number().min(0)
const productId = z
  .string()
  .trim()
  .regex(/^\d+$/, "A product id is digits only, like the number at the end of a walmart.com/ip URL")

const GROCER_KEYS = ['kroger', 'walmart', 'instacart'] as const

const grocerProductSchema = z.object({
  productId: productId
    .optional()
    .describe(
      "The grocer's id for the item's own pack. Walmart: the number at the end of its walmart.com/ip URL, required for Walmart to take the item. Kroger: the 13 digit UPC, which pins the product in place of a search."
    ),
  sizeProductIds: z
    .record(text, productId)
    .optional()
    .describe('Ids for larger sizes the grocer sells under their own id, by the size\'s pack label, like {"12 ct": "145051970"}'),
  packQuantity: amount
    .optional()
    .describe(
      "Only when the grocer's product holds a different amount than pack: how much of unit one of its units holds, like 4 for a 4-count bag when pack is \"6 ct\", or 3 for a 3 lb tray of an item in lb. Trays sold in a weight range use the low end. The cart buys enough units to cover what the recipes use."
    ),
  substitute: text
    .optional()
    .describe(
      'Only when the product is different from the one priced (another brand or style): its name as the grocer lists it, like "Great Value Marinara". Shown to the member after sending.'
    ),
  searchTerm: text
    .optional()
    .describe("What to search this grocer for, when the item's own term finds the wrong thing there"),
})

const packSizeSchema = z.object({
  pack: text.describe('The larger pack as the shelf labels it, like "32 oz tub"'),
  packQuantity: amount.describe("How much of the item's unit this pack holds"),
  price: price.describe('Lowest price found for this pack'),
})

// One product as it is sold, in the shared price book every recipe's basketLines point at
export const basketItemSchema = z
  .object({
    key: basketItemKeySchema.describe(
      'Stable key recipes use in basketLines, like "chicken_breast". Reuse an existing item when the product is the same.'
    ),
    name: text.describe('Product as the list shows it, brand included when it matters'),
    pack: text.describe(
      'The smallest pack as the shelf labels it, like "16 oz tub", "3 heads", or "per lb" for items sold by weight'
    ),
    packQuantity: amount.describe(
      'How much of unit one pack holds. For "per lb" items, 1 with unit "lb".'
    ),
    unit: text.describe(
      'The unit recipe lines use for this item, like "oz", "lb", "clove", "tsp", or "each"'
    ),
    price: price.describe('Lowest price found for one pack, before tax'),
    section: z.enum(STORE_SECTIONS).describe('Where it sits in the store'),
    pantry: z
      .boolean()
      .default(false)
      .describe('A staple most kitchens already have, like oil and spices'),
    perishable: z
      .boolean()
      .default(false)
      .describe('Spoils fast once opened, so a leftover is likely wasted'),
    priceSource: text
      .optional()
      .describe(
        "Where the price came from, as a store code: W Walmart, K Kroger, H H-E-B, S ShopRite, E Acme, C Costco, T Target, M Martin's shelf, U Martin's receipt, X estimate (shows no store)"
      ),
    isEstimate: z
      .boolean()
      .default(false)
      .describe('True when the price was looked up and not yet checked on a shelf or a receipt'),
    pricedOn: z.iso.date().describe('When the price was found, as YYYY-MM-DD'),
    searchTerm: text
      .optional()
      .describe(
        'What to search grocers for, like "boneless beef chuck roast". Leave it out when the name, minus any brand in brackets, reads as a search already.'
      ),
    grocers: z
      .partialRecord(z.enum(GROCER_KEYS), grocerProductSchema)
      .optional()
      .describe(
        'How each grocer stocks the item. Walmart takes only items with a walmart productId, so give every item Walmart sells one. Kroger and Instacart search, so they need an entry only to pin a product, change the search, or note a substitute.'
      ),
    sizes: z
      .array(packSizeSchema)
      .optional()
      .describe(
        'Larger sizes of the same product. A recipe is priced from the smallest size that covers it, and a trip buys the cheapest mix.'
      ),
  })
  .superRefine((item, ctx) => {
    Object.entries(item.grocers ?? {}).forEach(([grocer, product]) => {
      const packs = new Set((item.sizes ?? []).map(({ pack }) => pack))
      Object.keys(product?.sizeProductIds ?? {}).forEach((pack) => {
        if (!packs.has(pack)) {
          ctx.addIssue({
            code: 'custom',
            path: ['grocers', grocer, 'sizeProductIds', pack],
            message: `"${pack}" isn't one of this item's sizes`,
          })
        }
      })
    })
    item.sizes?.forEach((size, index) => {
      if (size.packQuantity <= item.packQuantity) {
        ctx.addIssue({
          code: 'custom',
          path: ['sizes', index, 'packQuantity'],
          message: 'Larger sizes hold more than the pack above',
        })
      }
    })
    const quantities = item.sizes?.map(({ packQuantity }) => packQuantity) ?? []
    quantities.forEach((quantity, index) => {
      if (quantities.indexOf(quantity) !== index) {
        ctx.addIssue({
          code: 'custom',
          path: ['sizes', index, 'packQuantity'],
          message: 'Another size already holds this much',
        })
      }
    })
  })

export const basketItemsSchema = z
  .array(basketItemSchema)
  .min(1)
  .superRefine((items, ctx) => {
    const keys = items.map(({ key }) => key)
    keys.forEach((key, index) => {
      if (keys.indexOf(key) !== index) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'key'],
          message: `"${key}" is listed twice`,
        })
      }
    })
  })

export type BasketItemInput = z.output<typeof basketItemSchema>
