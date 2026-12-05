import type { Metadata } from 'next'
import type { ReactElement } from 'react'

import type { BasketRecipeLookup } from '@/components/organisms'
import type { BasketCatalog } from '@/libs/basket'

import { basketRecipeKey, BasketView } from '@/components/organisms'
import { LandingPageTemplate } from '@/components/templates'
import { EMPTY_CATALOG, hasBasketRecipe } from '@/libs/basket'
import { logger } from '@/libs/Logger'
import { isOwner } from '@/libs/supabase/owner'
import { services } from '@/services'

export const metadata: Metadata = {
  title: 'Your basket',
  description:
    'Pick recipes to cook this week and get one pooled shopping list with the trip cost.',
  // Each visitor's basket is their own, so there is nothing here for search
  robots: { index: false },
}

// Drafts in the owner's catalog, titled so they stand out from live recipes
const loadDraftTitles = async (catalog: BasketCatalog): Promise<BasketRecipeLookup> => {
  const recipes = await services.recipeService.getAdminRecipes()
  return Object.fromEntries(
    recipes
      .filter(({ status, slug }) => status === 'draft' && hasBasketRecipe(catalog, slug))
      .map(({ slug, title }) => [slug, { title: `${title} (draft)` }])
  )
}

// Titles and photos for the recipes that have basket data. The basket still works without
// them, showing names made from the slugs.
const loadBasketRecipes = async (
  catalog: BasketCatalog,
  includeDrafts: boolean
): Promise<BasketRecipeLookup> => {
  try {
    const cards = await services.recipeService.getRecipeCards()
    const drafts = includeDrafts ? await loadDraftTitles(catalog) : {}
    return Object.fromEntries([
      ...Object.entries(drafts),
      ...cards
        // Variants ride on their base recipe's card, and can be in the basket too
        .flatMap((card) => [card, ...(card.variants ?? [])])
        .filter(({ slug }) => hasBasketRecipe(catalog, slug))
        .flatMap(({ slug, title, imageUrl, builds }) => [
          [slug, { title, imageUrl }],
          ...builds
            .filter(({ isDefault }) => !isDefault)
            .map((build) => [
              basketRecipeKey(slug, build.key),
              { title: build.title, imageUrl: build.imageUrl },
            ]),
        ]),
    ])
  } catch (error) {
    logger.error('Could not load recipes for the basket', { error })
    return {}
  }
}

// Prices and every published recipe's lines, drafts too for the owner so a recipe's basket can
// be tested before it goes live. Empty when they can't be loaded, so the page still shows and
// the saved basket is kept.
const loadCatalog = async (includeDrafts: boolean): Promise<BasketCatalog> => {
  try {
    return await services.basketService.getCatalog({ includeDrafts })
  } catch (error) {
    logger.error('Could not load basket prices', { error })
    return EMPTY_CATALOG
  }
}

const BasketPage = async (): Promise<ReactElement> => {
  const owner = await isOwner().catch(() => false)
  const catalog = await loadCatalog(owner)
  const recipes = await loadBasketRecipes(catalog, owner)

  return (
    <LandingPageTemplate activeItem='basket'>
      <main className='mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8'>
        <h1 className='mb-2 text-3xl font-bold text-text sm:text-4xl'>
          Your basket
        </h1>
        <p className='mb-8 text-text-muted'>
          Cook a few recipes in the same stretch and buy for them in one trip.
          Shared ingredients pool, packs round up once, and the list follows the
          store. Totals are estimated subtotals: your store&apos;s prices will
          differ, and state and local sales tax is added on top at checkout.
        </p>
        <BasketView catalog={catalog} recipes={recipes} />
      </main>
    </LandingPageTemplate>
  )
}

export default BasketPage
