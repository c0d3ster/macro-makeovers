import { describe, expect, it } from 'vitest'

import type { BasketCatalog, BasketEntry } from './basketTypes'

import {
  bundleSavings,
  compareBundle,
  compareToWritten,
  computeBasket,
  costPerServing,
  costTierFor,
  describePurchase,
  groupBySection,
  pickDistinctBundles,
  rankBundles,
  recipeCosts,
  recipeEntry,
  recipeShares,
  SECTION_ORDER,
  suggestAddition,
  toShoppingListText,
} from './basketMath'
import { readContentCatalog, readContentRecipes } from './contentCatalog'
import { priceRecipe } from './recipePricing'

// The seed price book and recipe lines in content/, as a fresh database holds them
const catalog = readContentCatalog()
const one = (slug: string): BasketEntry => recipeEntry(catalog, slug)
const NO_PANTRY = { neededStaples: new Set<string>() }

describe('seed basket data', () => {
  it('prices every item a recipe or build uses', () => {
    catalog.recipes.forEach(({ slug, lines, builds = {} }) => {
      Object.keys(lines).forEach((key) =>
        expect(catalog.items[key], `${slug}: ${key}`).toBeDefined()
      )
      Object.entries(builds).forEach(([build, { lines: changes }]) =>
        Object.keys(changes).forEach((key) =>
          expect(catalog.items[key], `${slug} ${build}: ${key}`).toBeDefined()
        )
      )
    })
  })

  it('gives every seed recipe a tier that matches its prices', () => {
    readContentRecipes().forEach((recipe) =>
      expect(priceRecipe(catalog.items, recipe).warnings, recipe.slug).toEqual([])
    )
  })

  it('marks the sides and sauces dishes link as components', () => {
    const components = catalog.recipes
      .filter(({ component }) => component)
      .map(({ slug }) => slug)

    expect(components).toEqual(['mango-habanero-salsa', 'spicy-charred-corn-pico'])
  })
})

describe('recipeCosts', () => {
  it('prices the recipe and each build that shops differently', () => {
    const costs = recipeCosts(catalog, 'turkey-taco-grillers')

    expect(costs.map(({ build }) => build)).toEqual([
      undefined,
      'beef',
      'rice-bowl',
      'filling',
    ])
    expect(costs[0]?.perServing).toBeCloseTo(
      costPerServing(catalog, [one('turkey-taco-grillers')])
    )

    costs.forEach(({ perServing, tier }) => expect(tier).toBe(costTierFor(perServing)))
  })

  it('is empty for a recipe with no basket data', () => {
    expect(recipeCosts(catalog, 'not-a-recipe')).toEqual([])
  })
})

describe('costTierFor', () => {
  it('bands a serving by the book tiers', () => {
    expect([2.99, 3, 4.99, 5, 6.99, 7, 9.99, 10, 25].map(costTierFor)).toEqual([
      1, 
2, 
2, 
3, 
3, 
4, 
4, 
5, 
5,
    ])
  })

  it('reads an empty catalog as nothing to price', () => {
    const empty: BasketCatalog = { items: {}, recipes: [] }

    expect(costPerServing(empty, [{ slug: 'x', servings: 4 }])).toBe(0)
  })
})

describe('computeBasket', () => {
  it('shops for the build in the basket', () => {
    const keys = (build?: string, slug = 'turkey-taco-grillers'): string[] =>
      computeBasket(catalog, [{ ...one(slug), build }], NO_PANTRY).lines.map(({ key }) => key)

    expect(keys()).toContain('turkey')
    expect(keys('beef')).toContain('ground_beef')
    expect(keys('beef')).not.toContain('turkey')
    expect(keys('rice-bowl')).toContain('brown_rice')
    expect(keys('rice-bowl')).not.toContain('tortilla')

    // A build with no lines of its own shops like the recipe
    const pollo = 'pollo-asado-chicken-thigh-bowl'

    expect(keys('skin-on', pollo)).toEqual(keys(undefined, pollo))
  })

  it('rounds up to whole packs once across recipes', () => {
    // Both recipes use part of a 16 oz tub of cottage cheese
    const chili = computeBasket(catalog, [one('spicy-turkey-chili')], NO_PANTRY)
    const tacos = computeBasket(catalog, [one('turkey-taco-grillers')], NO_PANTRY)
    const both = computeBasket(catalog, [one('spicy-turkey-chili'), one('turkey-taco-grillers')],      NO_PANTRY    )
    const tubs = (lines: typeof both.lines): number | undefined =>
      lines.find(({ key }) => key === 'cottage')?.packs

    expect(tubs(chili.lines)).toBe(1)
    expect(tubs(tacos.lines)).toBe(1)
    expect(tubs(both.lines)).toBe(1)
    expect(both.tripCost).toBeLessThan(chili.tripCost + tacos.tripCost)
  })

  it('prices items sold by weight exactly, with no leftover', () => {
    const { lines } = computeBasket(catalog, [one('blackened-chicken-alfredo')],      NO_PANTRY    )
    const chicken = lines.find(({ key }) => key === 'chicken_breast')

    expect(chicken?.packs).toBe(1.5)
    expect(chicken?.cost).toBeCloseTo(chicken?.proratedCost ?? 0)
    expect(chicken?.leftoverQuantity).toBe(0)
    expect(chicken && describePurchase(chicken)).toBe('1.5 lb')
  })

  it('describes packs, with a plain count for items sold one at a time', () => {
    const { lines } = computeBasket(catalog, [one('pollo-asado-chicken-thigh-bowl')],      NO_PANTRY    )
    const purchase = (key: string): string | undefined => {
      const line = lines.find((candidate) => candidate.key === key)
      return line && describePurchase(line)
    }

    expect(purchase('lime')).toBe('5')
    // 6 oz of cottage cheese: the 2-cup pack is the cheapest way to cover it
    expect(purchase('cottage')).toBe('1 × 2 × 5.3 oz cups')
  })

  it('prices each recipe from the smallest pack that covers it', () => {
    const tacos = computeBasket(catalog, [one('turkey-taco-grillers')], NO_PANTRY)
    const cheddar = tacos.lines.find(({ key }) => key === 'cheddar')

    // 4 oz of the 8 oz block at $3.98
    expect(cheddar?.proratedCost).toBeCloseTo(1.99, 2)
    expect(cheddar && describePurchase(cheddar)).toBe('1 × 8 oz block')
  })

  it('skips a smaller pack that costs nearly as much as a bigger one', () => {
    const bake = computeBasket(catalog, [one('cheesy-hash-brown-bacon-bake')], NO_PANTRY)
    const bacon = bake.lines.find(({ key }) => key === 'bacon')

    // 2 slices: the 12 oz pack is $4.44 and the 16 oz $4.49, so the 16 oz prices them
    expect(bacon?.proratedCost).toBeCloseTo((2 / 14) * 4.49, 2)
    // The register still buys whichever pack is cheaper
    expect(bacon?.cost).toBeCloseTo(4.44, 2)
  })

  it('buys the cheapest mix of sizes for pooled recipes', () => {
    // 6 oz of cottage cheese across the chili and tacos: the 2-cup pack beats two single cups
    const { lines } = computeBasket(catalog, [one('spicy-turkey-chili'), one('turkey-taco-grillers')],      NO_PANTRY    )
    const cottage = lines.find(({ key }) => key === 'cottage')

    expect(cottage?.quantity).toBeCloseTo(6)
    expect(cottage?.cost).toBeCloseTo(2.24, 2)
    expect(cottage && describePurchase(cottage)).toBe('1 × 2 × 5.3 oz cups')
  })

  it('scales by servings and counts them', () => {
    const single = computeBasket(catalog, [one('spicy-turkey-chili')], NO_PANTRY)
    const double = computeBasket(catalog, [{ slug: 'spicy-turkey-chili', servings: single.servings * 2 }],      NO_PANTRY    )

    expect(double.servings).toBe(single.servings * 2)
    // Never more than twice the cost. A doubled amount can be priced from a bigger, cheaper pack.
    expect(double.proratedCost).toBeLessThanOrEqual(single.proratedCost * 2 + 1e-9)
    expect(double.proratedCost).toBeGreaterThan(single.proratedCost * 1.5)
  })

  it('leaves pantry staples out unless asked', () => {
    const without = computeBasket(catalog, [one('blackened-chicken-alfredo')], NO_PANTRY)
    const withPantry = computeBasket(catalog, [one('blackened-chicken-alfredo')], {
      neededStaples: 'all',
    })

    expect(without.lines.some(({ item }) => item.pantry)).toBe(false)
    expect(withPantry.lines.some(({ item }) => item.pantry)).toBe(true)
  })

  it('buys only the staples the member needs, and lists every staple used', () => {
    const { staples } = computeBasket(catalog, [one('blackened-chicken-alfredo')], NO_PANTRY)
    const [first] = staples
    if (!first) throw new Error('expected a staple')
    const some = computeBasket(catalog, [one('blackened-chicken-alfredo')], {
      neededStaples: new Set([first.key]),
    })

    expect(staples.every(({ item }) => item.pantry)).toBe(true)
    expect(some.lines.filter(({ item }) => item.pantry).map(({ key }) => key)).toEqual([
      first.key,
    ])
    expect(some.staples).toEqual(staples)
  })

  it('ignores a slug with no basket data', () => {
    expect(computeBasket(catalog, [one('not-a-recipe')], NO_PANTRY).lines).toEqual([])
  })

  it('splits the trip into what the recipes use and what is left over', () => {
    const totals = computeBasket(catalog, [one('turkey-taco-grillers')], NO_PANTRY)

    expect(totals.tripCost).toBeCloseTo(
      totals.proratedCost + totals.leftoverCost
    )
    expect(totals.perishableLeftoverCost).toBeLessThanOrEqual(
      totals.leftoverCost
    )
  })
})

describe('bundles', () => {
  it('saves nothing for one recipe and something for two that share items', () => {
    expect(bundleSavings(catalog, [one('spicy-turkey-chili')], NO_PANTRY)).toBe(0)
    expect(
      bundleSavings(catalog, [one('spicy-turkey-chili'), one('turkey-taco-grillers')],        NO_PANTRY      )
    ).toBeGreaterThan(0)
  })

  it('suggests a recipe not already in the basket', () => {
    const suggestion = suggestAddition(catalog, [one('spicy-turkey-chili')], NO_PANTRY)

    expect(suggestion).toBeDefined()
    expect(suggestion?.slug).not.toBe('spicy-turkey-chili')
    expect(suggestion?.saving).toBeGreaterThan(0)
  })

  it('ranks bundles by saving and skips slugs with no data', () => {
    const ranked = rankBundles(catalog, ['spicy-turkey-chili', 'turkey-taco-grillers', 'beef-bulgogi', 'nope'],      2,      NO_PANTRY    )

    expect(ranked).toHaveLength(3)
    expect(ranked.map(({ saving }) => saving)).toEqual(
      ranked.map(({ saving }) => saving).sort((a, b) => b - a)
    )
  })
})

describe('compareBundle', () => {
  it('prices a serving together and alone at the register, with the leftovers of each', () => {
    const pair = [one('spicy-turkey-chili'), one('turkey-taco-grillers')]
    const together = computeBasket(catalog, pair, NO_PANTRY)
    const alone =
      computeBasket(catalog, [one('spicy-turkey-chili')], NO_PANTRY).tripCost +
      computeBasket(catalog, [one('turkey-taco-grillers')], NO_PANTRY).tripCost
    const comparison = compareBundle(catalog, pair, NO_PANTRY)

    expect(comparison.togetherPerServing).toBeCloseTo(
      together.tripCost / together.servings
    )
    expect(comparison.alonePerServing).toBeCloseTo(alone / together.servings)
    expect(comparison.togetherPerServing).toBeLessThan(comparison.alonePerServing)
    expect(comparison.leftoverTogether).toBeLessThan(comparison.leftoverAlone)
    // Shares of what is used add up, so the saving is exactly the leftovers avoided
    expect(comparison.leftoverAlone - comparison.leftoverTogether).toBeCloseTo(
      bundleSavings(catalog, pair, NO_PANTRY)
    )
  })
})

describe('servings', () => {
  it('can lower the cost per serving by filling packs already bought', () => {
    // Doubled tacos fill the cheddar, cottage cheese, corn and milk they open
    const trip = (servings: number) =>
      computeBasket(catalog, [{ slug: 'turkey-taco-grillers', servings }], NO_PANTRY)
    const perServing = (servings: number): number => {
      const { tripCost, servings: count } = trip(servings)
      return tripCost / count
    }

    // One extra serving needs a second turkey tray
    const turkeyPacks = (servings: number): number | undefined =>
      trip(servings).lines.find(({ key }) => key === 'turkey')?.packs

    expect(perServing(8)).toBeLessThan(perServing(4))
    expect(turkeyPacks(5)).toBeGreaterThan(turkeyPacks(4) ?? 0)
  })
})

describe('compareToWritten', () => {
  it('compares a build against the same build as written', () => {
    const costco = { ...one('pollo-asado-chicken-thigh-bowl'), build: 'costco' }

    expect(compareToWritten(catalog, [costco], NO_PANTRY).saving).toBeCloseTo(0, 6)
  })

  it('counts cooking more as a saving against the recipe as written', () => {
    const tacos = recipeEntry(catalog, 'turkey-taco-grillers')
    const doubled = { ...tacos, servings: tacos.servings * 2 }
    const written = computeBasket(catalog, [tacos], NO_PANTRY).tripCost

    const comparison = compareToWritten(catalog, [doubled], NO_PANTRY)

    // Doubled tacos compare against buying the recipe twice as written
    expect(comparison.writtenCost).toBeCloseTo(written * 2)
    expect(comparison.saving).toBeCloseTo(
      written * 2 - computeBasket(catalog, [doubled], NO_PANTRY).tripCost
    )
    expect(comparison.saving).toBeGreaterThan(0)
  })

  it('saves nothing for one recipe as written', () => {
    expect(
      compareToWritten(catalog, [recipeEntry(catalog, 'spicy-turkey-chili')], NO_PANTRY).saving
    ).toBeCloseTo(0)
  })
})

describe('recipeShares', () => {
  it('splits the pooled trip so the parts add up and none costs more than alone', () => {
    const pair = [one('spicy-turkey-chili'), one('turkey-taco-grillers')]
    const shares = recipeShares(catalog, pair, NO_PANTRY)
    const together = computeBasket(catalog, pair, NO_PANTRY)
    const paid = pair.reduce((total, { slug }) => {
      const share = shares.get(slug)
      const servings = computeBasket(catalog, [one(slug)], NO_PANTRY).servings
      return total + (share?.togetherPerServing ?? 0) * servings
    }, 0)

    expect(paid).toBeCloseTo(together.tripCost)

    pair.forEach(({ slug }) => {
      const share = shares.get(slug)

      expect(share?.togetherPerServing).toBeLessThan(share?.writtenPerServing ?? 0)
    })
  })
})

describe('pickDistinctBundles', () => {
  it('skips bundles that reuse a recipe already picked', () => {
    const ranked = [
      { slugs: ['a', 'b'], saving: 9 },
      { slugs: ['a', 'c'], saving: 8 },
      { slugs: ['c', 'd'], saving: 7 },
      { slugs: ['e', 'f'], saving: 6 },
    ]

    expect(pickDistinctBundles(ranked, 2).map(({ slugs }) => slugs)).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ])
  })
})

describe('shopping list', () => {
  it('groups lines by store section in walking order', () => {
    const { lines } = computeBasket(catalog, [one('turkey-taco-grillers')], {
      neededStaples: 'all',
    })
    const sections = groupBySection(lines).map(({ section }) => section)

    expect(sections).toEqual(
      SECTION_ORDER.filter((section) => sections.includes(section))
    )
  })

  it('writes plain text and leaves out checked items', () => {
    const { lines } = computeBasket(catalog, [one('blackened-chicken-alfredo')],      NO_PANTRY    )
    const text = toShoppingListText(lines, new Set(['pasta']))

    expect(text).toContain('Meat and seafood')
    expect(text).toContain('- Chicken breast, boneless skinless: 1.5 lb')
    expect(text).not.toContain('Pasta (Great Value)')
  })
})

describe('family packs', () => {
  // Chicken at $5 per lb loose, or $12 for a 3 lb family pack ($4 per lb)
  const chicken = {
    name: 'Chicken breast',
    pack: 'per lb',
    packQuantity: 1,
    unit: 'lb',
    price: 5,
    section: 'meat' as const,
    pantry: false,
    perishable: false,
    sizes: [{ pack: 'family pack (~3 lb)', packQuantity: 3, price: 12 }],
  }
  const catalogWith = (amounts: Record<string, number>): BasketCatalog => ({
    items: { chicken },
    recipes: Object.entries(amounts).map(([slug, pounds]) => ({
      slug,
      servings: 4,
      lines: { chicken: pounds },
    })),
  })
  const trip = (amounts: Record<string, number>) => {
    const pricing = catalogWith(amounts)
    return computeBasket(
      pricing,
      Object.keys(amounts).map((slug) => recipeEntry(pricing, slug)),
      NO_PANTRY
    )
  }

  it('buys loose pounds when a family pack costs more', () => {
    const [line] = trip({ a: 1 }).lines

    expect(line?.cost).toBe(5)
    expect(line?.purchases).toEqual([])
    expect(line && describePurchase(line)).toBe('1 lb')
  })

  it('buys a family pack when it costs less than loose, leftovers and all', () => {
    const [line] = trip({ a: 1.5, b: 1 }).lines

    expect(line?.cost).toBe(12)
    expect(line?.leftoverQuantity).toBeCloseTo(0.5)
    expect(line && describePurchase(line)).toBe('1 × family pack (~3 lb)')
  })

  it('tops up a family pack with loose pounds', () => {
    const [line] = trip({ a: 2, b: 1.5 }).lines

    expect(line?.cost).toBeCloseTo(14.5)
    expect(line && describePurchase(line)).toBe('1 × family pack (~3 lb) + 0.5 lb')
  })

  it('prices a recipe share at the family rate only when it uses a pack on its own', () => {
    expect(trip({ a: 1 }).proratedCost).toBe(5)
    expect(trip({ a: 3 }).proratedCost).toBe(12)
  })
})
