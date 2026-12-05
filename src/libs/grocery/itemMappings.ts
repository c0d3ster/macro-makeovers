import type { BasketItem, PackSize } from '@/libs/basket'

import type { HandoffMeasure } from './groceryTypes'

// How each basket item reads to grocers that match by search (Kroger, Instacart): the item's own
// search term from the price book, or its name made into one. Walmart needs item ids instead,
// which live on the item too (walmartItemId).

// "Chicken breast, boneless skinless (Kroger)" reads as "boneless skinless chicken breast":
// the brand or store in brackets goes, and the words after the comma come first
const termFromName = (name: string): string => {
  const plain = name.replace(/\s*\([^)]*\)/g, '').trim()
  const [head, ...rest] = plain.split(', ')
  return [...rest.reverse(), head].join(' ').toLowerCase()
}

export const searchTermFor = (item: BasketItem): string =>
  item.searchTerm ?? termFromName(item.name)

// Instacart's unit for a size on a shelf label, with the container where it helps matching
// (Instacart takes "fl oz can" and "fl oz jar" but not a bare "fl oz")
const fluidOunceUnit = (pack: string): string => {
  if (/\bcan\b/.test(pack)) return 'fl oz can'
  if (/\bjar\b/.test(pack)) return 'fl oz jar'
  return 'fl oz container'
}

// The amount one pack holds, read from its shelf label: "16 oz tub", "2 lb bag", "12 ct",
// "52 fl oz bottle". Labels without a size, like "bunch", give nothing.
const sizeOfPack = (pack: string): HandoffMeasure | undefined => {
  const fluid = /^(\d+(?:\.\d+)?) fl oz\b/.exec(pack)
  if (fluid) return { quantity: Number(fluid[1]), unit: fluidOunceUnit(pack) }
  const sized = /^(\d+(?:\.\d+)?) (oz|lb|ct)\b/.exec(pack)
  if (!sized) return undefined
  const unit = sized[2] === 'ct' ? 'each' : sized[2]
  return { quantity: Number(sized[1]), unit: unit ?? 'each' }
}

// Countable produce sold by a word, not a size
const countUnitOf = (pack: string): string | undefined => {
  if (pack.startsWith('each')) return 'each'
  if (pack.startsWith('bunch')) return 'bunch'
  if (pack.startsWith('head')) return 'head'
  return undefined
}

const round = (value: number): number => Math.round(value * 100) / 100

// What a line buys, in units Instacart can match: the total size first ("32 oz"), then the pack
// count as a fallback ("2 package"). Items priced by weight go by the pound.
export const measuresFor = (
  purchases: { size: PackSize; count: number }[],
  packCount: number,
  pounds?: number
): HandoffMeasure[] => {
  if (pounds !== undefined) return [{ quantity: round(pounds), unit: 'lb' }]

  const first = purchases[0]?.size.pack ?? ''
  const countUnit = countUnitOf(first)
  if (countUnit) return [{ quantity: packCount, unit: countUnit }]

  const sizes = purchases.map(({ size, count }) => {
    const measure = sizeOfPack(size.pack)
    return measure ? { ...measure, quantity: measure.quantity * count } : undefined
  })
  const [firstSize] = sizes
  const sameUnit =
    firstSize !== undefined &&
    sizes.every((size) => size !== undefined && size.unit === firstSize.unit)
  const packages = { quantity: packCount, unit: 'package' }
  if (!sameUnit) return [packages]

  const total = sizes.reduce(
    (sum, size) => sum + (size?.quantity ?? 0),
    0
  )
  return [{ quantity: round(total), unit: firstSize.unit }, packages]
}
