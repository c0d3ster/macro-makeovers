'use client'

import type { ReactElement } from 'react'

import Link from 'next/link'

import type { BasketEntry, RecipeShare } from '@/libs/basket'

import { ServingsStepper } from '@/components/molecules/recipe'
import { track } from '@/libs/analytics'
import { formatMoney } from '@/libs/basket'
import { buildHref } from '@/libs/recipes/recipeBuilds'
import { useBasket } from '@/providers'

import type { BasketRecipeLookup } from './basketRecipes'

import { recipeInfo } from './basketRecipes'

type BasketRecipeListProps = {
  entries: BasketEntry[]
  recipes: BasketRecipeLookup
  // Each recipe's checkout cost per serving in this trip, and alone
  shares: Map<string, RecipeShare>
  // Each recipe's cost per serving as its recipe page shows it: only what it uses
  perServing: Map<string, number>
}

// The recipes in this trip, each with how many servings to cook and a remove button. Each shows
// two costs: per serving as its recipe page has it (only what it uses), and its part of this trip
// at the register, whole packs included. The trip parts add up to the trip total.
export const BasketRecipeList = ({
  entries,
  recipes,
  shares,
  perServing,
}: BasketRecipeListProps): ReactElement => {
  const { setServings, remove } = useBasket()

  return (
    <ul className='divide-y divide-text-muted/15 rounded-xl bg-surface'>
      {entries.map(({ slug, build, servings }) => {
        const { title } = recipeInfo(recipes, slug, build)
        const share = shares.get(slug)
        const used = perServing.get(slug)

        return (
          <li
            key={slug}
            className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3'
          >
            <div className='min-w-0'>
              <Link
                href={buildHref(slug, build ? { key: build, isDefault: false } : undefined)}
                className='font-medium text-text hover:text-primary'
              >
                {title}
              </Link>
              <p className='text-sm text-text-muted'>
                {used !== undefined && (
                  <>
                    <span className='font-semibold text-text'>{formatMoney(used)}</span>
                    /serving
                  </>
                )}
                {used !== undefined && share && ' · '}
                {share && (
                  <>
                    <span className='font-semibold text-text'>
                      {formatMoney(share.togetherPerServing * servings)}
                    </span>{' '}
                    of this trip
                  </>
                )}
              </p>
            </div>
            <div className='flex items-center gap-4 text-sm'>
              <ServingsStepper
                servings={servings}
                onChange={(next) => setServings(slug, next)}
                recipe={title}
              />
              <button
                type='button'
                onClick={() => {
                  remove(slug)
                  track('basket_remove', { slug, placement: 'basket' })
                }}
                aria-label={`Remove ${title}`}
                className='cursor-pointer text-text-muted underline hover:text-text'
              >
                Remove
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
