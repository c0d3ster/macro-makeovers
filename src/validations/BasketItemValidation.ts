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
const walmartItemId = z
  .string()
  .trim()
  .regex(/^\d+$/, 'A Walmart item id is the number at the end of a walmart.com/ip URL')

const packSizeSchema = z.object({
  pack: text.describe('The larger pack as the shelf labels it, like "32 oz tub"'),
  packQuantity: amount.describe("How much of the item's unit this pack holds"),
  price: price.describe('Lowest price found for this pack'),
  walmartItemId: walmartItemId
    .optional()
    .describe("Walmart's item id for this size, when Walmart sells it under its own id"),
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
        'What to search Kroger for, like "boneless beef chuck roast". Leave it out when the name, minus any brand in brackets, reads as a search already.'
      ),
    walmartItemId: walmartItemId
      .optional()
      .describe(
        "Walmart's item id for the base pack: the number at the end of its walmart.com/ip URL. Without one, Send to cart can't use Walmart for a basket with this item, so find one for every item Walmart sells."
      ),
    walmartPackQuantity: amount
      .optional()
      .describe(
        "Only when Walmart's product holds a different amount than pack: how much of unit one Walmart unit holds, like 4 for a 4-count bag when pack is \"6 ct\", or 48 for a 3 lb tray of an item in oz. Trays sold in a weight range use the low end. The cart buys enough Walmart units to cover what the recipes use."
      ),
    walmartSubstitute: text
      .optional()
      .describe(
        'Only when the Walmart item id is a different product from the one priced (another brand or style): its name as Walmart lists it, like "Great Value Marinara". Shown to the member after sending.'
      ),
    sizes: z
      .array(packSizeSchema)
      .optional()
      .describe(
        'Larger sizes of the same product. A recipe is priced from the smallest size that covers it, and a trip buys the cheapest mix.'
      ),
  })
  .superRefine((item, ctx) => {
    ;(['walmartPackQuantity', 'walmartSubstitute'] as const).forEach((field) => {
      if (item[field] !== undefined && !item.walmartItemId) {
        ctx.addIssue({
          code: 'custom',
          path: [field],
          message: 'This needs a Walmart item id',
        })
      }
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
