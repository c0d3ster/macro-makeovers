import { describe, expect, it } from 'vitest'

import { withSingleBuild } from '@/tests/fixtures/recipeCard'

import type { RecipeCard } from './recipeCards'

import {
  collectTags,
  countActiveFilters,
  countBarFilters,
  defaultSort,
  filterRecipes,
  parseRecipeFilters,
} from './recipeFilters'

const card = (overrides: Partial<RecipeCard>): RecipeCard =>
  withSingleBuild({
  slug: 'a',
  title: 'A',
  summary: 'A summary',
  servings: 4,
  totalMinutes: 30,
  costTier: 2,
  difficulty: 2,
  tags: [],
  calories: 500,
  proteinG: 30,
  carbsG: 50,
  fatG: 15,
  ...overrides,
  })

// Grams that give these shares of macro calories on a 1000 calorie base
const shares = (
  carbs: number,
  fat: number,
  protein: number
): Pick<RecipeCard, 'carbsG' | 'fatG' | 'proteinG'> => ({
  carbsG: carbs * 2.5,
  fatG: (fat * 10) / 9,
  proteinG: protein * 2.5,
})

const recipes = [
  card({
    slug: 'chili',
    title: 'Chili',
    tags: ['Comfort', 'Beef'],
    calories: 400,
    totalMinutes: 70,
    costTier: 1,
  }),
  card({
    slug: 'burrito',
    title: 'Burrito',
    tags: ['Mexican'],
    calories: 600,
    totalMinutes: 25,
    costTier: 3,
    difficulty: 4,
  }),
  card({
    slug: 'alfredo',
    title: 'Alfredo',
    summary: 'Creamy pasta',
    tags: ['Comfort', 'Pasta'],
    calories: 550,
    totalMinutes: 25,
    costTier: 2,
  }),
]

const slugs = (list: RecipeCard[]): string[] => list.map(({ slug }) => slug)

describe('parseRecipeFilters', () => {
  it('defaults to A to Z with nothing set', () => {
    const filters = parseRecipeFilters({})

    expect(filters.sort).toBe('title')
    expect(countActiveFilters(filters)).toBe(0)
  })

  it('reads limits, text and tag from search params', () => {
    const filters = parseRecipeFilters({
      q: ' pasta ',
      tag: 'Comfort',
      maxCalories: '600',
      maxMinutes: '30',
      maxCost: '2',
      maxDifficulty: '3',
      sort: 'time',
    })

    expect(filters).toEqual({
      q: 'pasta',
      tag: 'comfort',
      maxCalories: 600,
      maxMinutes: 30,
      maxCostTier: 2,
      maxDifficulty: 3,
      sort: 'time',
    })
    expect(countActiveFilters(filters)).toBe(6)
  })

  it('reads macro targets and tag groups', () => {
    const filters = parseRecipeFilters({
      carbs: 'le35',
      fat: '25',
      protein: 'ge30',
      meat: 'Chicken',
      goodFor: 'batch friendly',
    })

    expect(filters.carbs).toEqual({ kind: 'atMost', value: 35 })
    expect(filters.fat).toEqual({ kind: 'near', value: 25 })
    expect(filters.protein).toEqual({ kind: 'atLeast', value: 30 })
    expect(filters.meat).toBe('chicken')
    expect(filters.goodFor).toBe('batch friendly')
  })

  it('drops junk and out-of-range values', () => {
    const filters = parseRecipeFilters({
      maxCalories: 'lots',
      maxCost: '9',
      maxDifficulty: '0',
      carbs: 'about 40',
      sort: 'nonsense',
    })

    expect(countActiveFilters(filters)).toBe(0)
    expect(filters.sort).toBe('title')
  })

  it('uses the first value when a param repeats', () => {
    expect(
      parseRecipeFilters({ maxCalories: ['500', '700'] }).maxCalories
    ).toBe(500)
  })
})

describe('sort defaults', () => {
  it('defaults to Best match when there is search text or a macro target', () => {
    expect(parseRecipeFilters({ q: 'chicken' }).sort).toBe('match')
    expect(parseRecipeFilters({ carbs: '40' }).sort).toBe('match')
    expect(defaultSort(parseRecipeFilters({ fat: '25' }))).toBe('match')
  })

  it('lets an explicit sort win over Best match', () => {
    expect(parseRecipeFilters({ q: 'chicken', sort: 'cost' }).sort).toBe('cost')
  })

  it('ignores Best match when there is nothing to match', () => {
    expect(parseRecipeFilters({ sort: 'match' }).sort).toBe('title')
  })
})

describe('counting filters', () => {
  it('leaves search text and a tag page tag out of the filter bar badge', () => {
    const filters = parseRecipeFilters({
      q: 'pasta',
      tag: 'comfort',
      maxMinutes: '45',
      carbs: '40',
    })

    expect(countActiveFilters(filters)).toBe(4)
    expect(countBarFilters(filters)).toBe(2)
  })
})

describe('filterRecipes', () => {
  const base = parseRecipeFilters({})

  it('sorts A to Z by default', () => {
    expect(slugs(filterRecipes(recipes, base))).toEqual([
      'alfredo',
      'burrito',
      'chili',
    ])
  })

  it('applies every limit together', () => {
    const filters = {
      ...base,
      maxCalories: 560,
      maxMinutes: 30,
      maxCostTier: 2,
    }

    expect(slugs(filterRecipes(recipes, filters))).toEqual(['alfredo'])
  })

  it('filters by tag ignoring case', () => {
    const filters = { ...base, tag: 'comfort' }

    expect(slugs(filterRecipes(recipes, filters))).toEqual(['alfredo', 'chili'])
  })

  it('filters by tag group', () => {
    expect(slugs(filterRecipes(recipes, { ...base, meat: 'beef' }))).toEqual([
      'chili',
    ])
  })

  it('matches every search word against title, summary and tags', () => {
    expect(
      slugs(filterRecipes(recipes, { ...base, q: 'creamy comfort' }))
    ).toEqual(['alfredo'])
    expect(filterRecipes(recipes, { ...base, q: 'sushi' })).toEqual([])
  })

  it('also matches recipes whose ingredients matched the search', () => {
    const filters = { ...base, q: 'salmon' }

    expect(filterRecipes(recipes, filters)).toEqual([])
    expect(slugs(filterRecipes(recipes, filters, new Map([['chili', [{}]]])))).toEqual([
      'chili',
    ])
  })

  it('sorts by the chosen field and breaks ties A to Z', () => {
    expect(slugs(filterRecipes(recipes, { ...base, sort: 'time' }))).toEqual([
      'alfredo',
      'burrito',
      'chili',
    ])
    expect(
      slugs(filterRecipes(recipes, { ...base, sort: 'calories' }))
    ).toEqual(['chili', 'alfredo', 'burrito'])
  })

  it('does not mutate the input list', () => {
    const before = slugs(recipes)
    filterRecipes(recipes, { ...base, sort: 'calories' })

    expect(slugs(recipes)).toEqual(before)
  })
})

describe('macro targets', () => {
  const macros = [
    card({ slug: 'exact', title: 'Exact', ...shares(45, 25, 30) }),
    card({ slug: 'close', title: 'Close', ...shares(42, 27, 31) }),
    card({ slug: 'far', title: 'Far', ...shares(30, 40, 30) }),
    card({ slug: 'low-carb', title: 'Low carb', ...shares(25, 40, 35) }),
  ]

  it('ranks by closeness to the targets and hides nothing', () => {
    const filters = parseRecipeFilters({ carbs: '45', fat: '25', protein: '30' })

    expect(slugs(filterRecipes(macros, filters))).toEqual([
      'exact',
      'close',
      'far',
      'low-carb',
    ])
  })

  it('puts the extreme first for "or less" and "or more"', () => {
    const atMost = parseRecipeFilters({ carbs: 'le35' })
    const atLeast = parseRecipeFilters({ carbs: 'ge45' })

    expect(slugs(filterRecipes(macros, atMost))).toEqual([
      'low-carb',
      'far',
      'close',
      'exact',
    ])
    expect(slugs(filterRecipes(macros, atLeast))).toEqual([
      'exact',
      'close',
      'far',
      'low-carb',
    ])
  })

  it('still hides recipes for the hard filters', () => {
    const filters = parseRecipeFilters({ carbs: '45', maxCalories: '1' })

    expect(filterRecipes(macros, filters)).toEqual([])
  })
})

describe('goals', () => {
  it('reads a goal from the URL and ignores an unknown one', () => {
    expect(parseRecipeFilters({ goal: 'fat-loss' }).goal).toBe('fat-loss')
    expect(parseRecipeFilters({ goal: 'nonsense' }).goal).toBeUndefined()
  })

  it('turns Best match on and makes it the default sort', () => {
    expect(parseRecipeFilters({ goal: 'balanced' }).sort).toBe('match')
  })

  it('puts good fits ahead of closer recipes that break the calorie rule', () => {
    const goalRecipes = [
      // More protein and less fat, but over the 550 calorie ceiling
      card({ slug: 'heavy', title: 'Heavy', calories: 700, ...shares(40, 20, 40) }),
      // Inside the protein and fat limits and under the ceiling, if not as lean
      card({ slug: 'light', title: 'Light', calories: 500, ...shares(42, 27, 33) }),
    ]

    expect(
      slugs(filterRecipes(goalRecipes, parseRecipeFilters({ goal: 'fat-loss' })))
    ).toEqual(['light', 'heavy'])
  })

  it('ranks Fat Loss fits by the most protein and least fat, whatever the carbs', () => {
    const lean = [
      card({ slug: 'chili', title: 'Chili', calories: 500, ...shares(42, 27, 31) }),
      card({ slug: 'bowl', title: 'Bowl', calories: 440, ...shares(24, 27, 49) }),
      card({ slug: 'bulgogi', title: 'Bulgogi', calories: 520, ...shares(40, 24, 36) }),
    ]

    expect(
      slugs(filterRecipes(lean, parseRecipeFilters({ goal: 'fat-loss' })))
    ).toEqual(['bowl', 'bulgogi', 'chili'])
  })

  it('leans lighter for Recomp and heavier for a bulk when the ratio ties', () => {
    const tied = [
      card({ slug: 'light', title: 'Light', calories: 450, ...shares(45, 25, 30) }),
      card({ slug: 'heavy', title: 'Heavy', calories: 700, ...shares(45, 25, 30) }),
    ]

    expect(
      slugs(filterRecipes(tied, parseRecipeFilters({ goal: 'body-recomp' })))
    ).toEqual(['light', 'heavy'])
    expect(
      slugs(filterRecipes(tied, parseRecipeFilters({ goal: 'full-bulk' })))
    ).toEqual(['heavy', 'light'])
  })
})

describe('Best match', () => {
  const macros = [
    card({ slug: 'near', title: 'Near', calories: 700, ...shares(44, 26, 30) }),
    card({ slug: 'exact', title: 'Exact', calories: 650, ...shares(45, 25, 30) }),
    card({ slug: 'off', title: 'Off', calories: 400, ...shares(41, 28, 31) }),
  ]

  it('puts the recipe closest to the targets first', () => {
    const filters = parseRecipeFilters({ carbs: '45', fat: '25', protein: '30' })

    expect(slugs(filterRecipes(macros, filters))).toEqual([
      'exact',
      'near',
      'off',
    ])
  })

  it('sorts a fewest-first target by the extreme', () => {
    const lowCarb = [
      card({ slug: 'a', title: 'A', ...shares(30, 35, 35) }),
      card({ slug: 'b', title: 'B', ...shares(20, 40, 40) }),
    ]

    expect(
      slugs(filterRecipes(lowCarb, parseRecipeFilters({ carbs: 'le35' })))
    ).toEqual(['b', 'a'])
  })

  it('ranks title hits above tag and summary hits', () => {
    const found = [
      card({ slug: 'summary', title: 'Zeta', summary: 'with chicken' }),
      card({ slug: 'tag', title: 'Yankee', tags: ['chicken'] }),
      card({ slug: 'title', title: 'Chicken soup' }),
    ]

    expect(
      slugs(filterRecipes(found, parseRecipeFilters({ q: 'chicken' })))
    ).toEqual(['title', 'tag', 'summary'])
  })

  it('does not override an explicitly chosen sort', () => {
    const filters = parseRecipeFilters({
      carbs: '45',
      fat: '25',
      protein: '30',
      sort: 'calories',
    })

    expect(slugs(filterRecipes(macros, filters))).toEqual([
      'off',
      'exact',
      'near',
    ])
  })
})

describe('macro sorts and reversing', () => {
  const macros = [
    card({ slug: 'a', title: 'A', ...shares(50, 20, 30) }),
    card({ slug: 'b', title: 'B', ...shares(40, 25, 35) }),
    card({ slug: 'c', title: 'C', ...shares(30, 40, 30) }),
  ]
  const sorted = (params: Record<string, string>): string[] =>
    slugs(filterRecipes(macros, parseRecipeFilters(params)))

  it('runs fat lowest first, and carbs and protein highest first', () => {
    expect(sorted({ sort: 'carbs' })).toEqual(['a', 'b', 'c'])
    expect(sorted({ sort: 'fat' })).toEqual(['a', 'b', 'c'])
    expect(sorted({ sort: 'protein' })).toEqual(['b', 'a', 'c'])
  })

  it('flips the direction with reverse', () => {
    expect(sorted({ sort: 'carbs', reverse: '1' })).toEqual(['c', 'b', 'a'])
    expect(sorted({ sort: 'protein', reverse: '1' })).toEqual(['a', 'c', 'b'])
    expect(sorted({ sort: 'title', reverse: '1' })).toEqual(['c', 'b', 'a'])
  })

  it('keeps ties in A to Z order even when reversed', () => {
    expect(sorted({ sort: 'protein', reverse: '1' }).slice(0, 2)).toEqual([
      'a',
      'c',
    ])
  })

  it('reads reverse only from "1"', () => {
    expect(parseRecipeFilters({ reverse: '1' }).reverse).toBe(true)
    expect(parseRecipeFilters({ reverse: 'yes' }).reverse).toBeUndefined()
  })

  it('does not count the direction as a filter', () => {
    expect(countActiveFilters(parseRecipeFilters({ reverse: '1' }))).toBe(0)
  })
})

describe('heat', () => {
  const heat = [
    card({ slug: 'plain', title: 'Plain' }),
    card({ slug: 'mild', title: 'Mild', spiceLevel: 1 }),
    card({ slug: 'medium', title: 'Medium', spiceLevel: 2 }),
    card({ slug: 'hot', title: 'Hot', spiceLevel: 3 }),
    card({ slug: 'fire', title: 'Fire', spiceLevel: 5 }),
  ]
  const found = (params: Record<string, string>): string[] =>
    slugs(filterRecipes(heat, parseRecipeFilters(params))).sort()

  it('keeps only recipes with no chilis for no heat', () => {
    expect(found({ heat: 'none' })).toEqual(['plain'])
  })

  it('counts a recipe that is not spicy as milder than any level', () => {
    expect(found({ heat: 'le1' })).toEqual(['mild', 'plain'])
    expect(found({ heat: 'le2' })).toEqual(['medium', 'mild', 'plain'])
  })

  it('keeps only spicy recipes from a minimum up', () => {
    expect(found({ heat: 'ge1' })).toEqual(['fire', 'hot', 'medium', 'mild'])
    expect(found({ heat: 'ge3' })).toEqual(['fire', 'hot'])
  })

  it('ignores an unknown heat value', () => {
    expect(parseRecipeFilters({ heat: 'ge9' }).heat).toBeUndefined()
  })

  it('sorts hottest first, with recipes that are not spicy last', () => {
    const sorted = (params: Record<string, string>): string[] =>
      slugs(filterRecipes(heat, parseRecipeFilters(params)))

    expect(sorted({ sort: 'heat' })).toEqual([
      'fire',
      'hot',
      'medium',
      'mild',
      'plain',
    ])
    expect(sorted({ sort: 'heat', reverse: '1' })).toEqual([
      'plain',
      'mild',
      'medium',
      'hot',
      'fire',
    ])
  })
})

describe('collectTags', () => {
  it('returns each tag once, A to Z', () => {
    expect(collectTags(recipes)).toEqual([
      'Beef',
      'Comfort',
      'Mexican',
      'Pasta',
    ])
  })
})

describe('build resolution', () => {
  const face = card({
    slug: 'tacos',
    title: 'Turkey Tacos',
    tags: ['turkey'],
    calories: 700,
    ...shares(45, 27, 28),
  })
  const [standard] = face.builds
  if (!standard) throw new Error('The test card has no build')
  const tacos = {
    ...face,
    builds: [
      { ...standard, key: 'grillers', label: 'Grillers' },
      {
        ...standard,
        key: 'beef',
        label: 'Beef grillers',
        isDefault: false,
        title: 'Beef Tacos',
        tags: ['beef'],
        calories: 730,
      },
      {
        ...standard,
        key: 'bowl',
        label: 'Rice bowl',
        isDefault: false,
        calories: 600,
        ...shares(30, 25, 45),
      },
      {
        ...standard,
        key: 'filling',
        label: 'Filling only',
        isDefault: false,
        listed: false,
        calories: 290,
        ...shares(25, 25, 50),
      },
    ],
  }
  const shown = (params: Record<string, string>): string[] =>
    filterRecipes([tacos], parseRecipeFilters(params)).map(
      ({ title, build }) => `${title} ${build.key}`
    )

  it('leads with the default build without filters', () => {
    expect(shown({})).toEqual(['Turkey Tacos grillers'])
  })

  it('picks the build that passes a tag filter', () => {
    expect(shown({ meat: 'beef' })).toEqual(['Beef Tacos beef'])
  })

  it('picks the build under a calorie cap and hides the recipe when none fits', () => {
    expect(shown({ maxCalories: '650' })).toEqual(['Turkey Tacos bowl'])
    expect(shown({ maxCalories: '400' })).toEqual([])
  })

  it('prefers a build whose title matches the search', () => {
    expect(shown({ q: 'beef tacos' })).toEqual(['Beef Tacos beef'])
  })

  it('leads with a build that has the matched ingredient line', () => {
    const matches = new Map([['tacos', [{ onlyBuilds: ['bowl'] }]]])
    const found = filterRecipes([tacos], parseRecipeFilters({ q: 'rice' }), matches)

    expect(found.map(({ build }) => build.key)).toEqual(['bowl'])
  })

  it('picks the best fit for macro targets and never an unlisted build', () => {
    expect(shown({ protein: 'ge45' })).toEqual(['Turkey Tacos bowl'])
  })

  it('counts tags from every listed build', () => {
    expect(collectTags([tacos])).toEqual(['beef', 'turkey'])
  })
})

describe('variants', () => {
  const bake = card({
    slug: 'bacon-bake',
    title: 'Cheesy Bacon Bake',
    tags: ['bake', 'pork'],
    calories: 600,
    ...shares(45, 27, 28),
  })
  const southwest = card({
    slug: 'southwest-bake',
    title: 'Southwest Sausage Bake',
    tags: ['bake', 'sausage'],
    calories: 650,
    ...shares(38, 30, 32),
  })
  const family = { ...bake, variants: [southwest] }

  const shown = (params: Record<string, string>): string[] =>
    filterRecipes([family], parseRecipeFilters(params)).flatMap(
      ({ slug, alternates = [] }) => [slug, ...alternates.map((alt) => `+${alt.slug}`)]
    )

  it('shares one card that leads with the base and fades to the variant', () => {
    expect(shown({})).toEqual(['bacon-bake', '+southwest-bake'])
  })

  it('leads with the variant when only it passes a hiding filter', () => {
    expect(shown({ meat: 'sausage' })).toEqual(['southwest-bake'])
    expect(shown({ maxCalories: '400' })).toEqual([])
  })

  it('holds still on the one that fits the goal', () => {
    expect(shown({ goal: 'balanced' })).toEqual(['southwest-bake'])
    expect(shown({ goal: 'carb-cycling-high' })).toEqual(['bacon-bake'])
  })

  it('fades only when both fit the goal', () => {
    expect(shown({ goal: 'full-bulk' })).toEqual(['bacon-bake', '+southwest-bake'])
  })

  it('holds still when neither fits the goal', () => {
    expect(shown({ goal: 'carb-cycling-low' })).toEqual(['southwest-bake'])
  })

  it('leads with the one whose title matches the search', () => {
    expect(shown({ q: 'southwest' })).toEqual(['southwest-bake'])
    expect(shown({ q: 'bake' })).toEqual(['bacon-bake', '+southwest-bake'])
  })

  it('counts tags from variants', () => {
    expect(collectTags([family])).toEqual(['bake', 'pork', 'sausage'])
  })
})
