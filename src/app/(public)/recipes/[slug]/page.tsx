import type { Metadata } from 'next'
import type { ReactElement } from 'react'

import { notFound } from 'next/navigation'

import { Badge, TrackEvent } from '@/components/atoms'
import { EmailSignup, OwnerEditLink } from '@/components/molecules'
import { RecipePageContent } from '@/components/organisms'
import { LandingPageTemplate } from '@/components/templates'
import { logger } from '@/libs/Logger'
import { formatPublishDate, toMetaDescription } from '@/libs/recipes'

import { loadRecipe, loadRecipeSlugs } from './loadRecipe'

type RecipePageProps = {
  params: Promise<{ slug: string }>
}

// Public data, so each page is cached and refreshed at most once a minute
export const revalidate = 60

// Build the known recipes ahead of time. Slugs added later render on first visit, and a
// failed lookup here just means every page renders on demand instead of failing the build.
export const generateStaticParams = async (): Promise<{ slug: string }[]> => {
  try {
    const slugs = await loadRecipeSlugs()
    return slugs.map((slug) => ({ slug }))
  } catch (error) {
    logger.error('Could not list recipes to prebuild', { error })
    return []
  }
}

export const generateMetadata = async ({
  params,
}: RecipePageProps): Promise<Metadata> => {
  const { slug } = await params
  const recipe = await loadRecipe(slug)
  if (!recipe) return {}

  const description = toMetaDescription(recipe.summary)
  return {
    title: recipe.title,
    description,
    alternates: { canonical: `/recipes/${slug}` },
    openGraph: { title: recipe.title, description, type: 'article' },
    // A scheduled recipe opens by link before launch, but search engines wait for the real page
    ...(recipe.publishOn ? { robots: { index: false, follow: false } } : {}),
  }
}

const RecipePage = async ({
  params,
}: RecipePageProps): Promise<ReactElement> => {
  const { slug } = await params
  const recipe = await loadRecipe(slug)
  if (!recipe) notFound()

  return (
    <LandingPageTemplate activeItem='recipes'>
      {recipe.publishOn && (
        <div className='border-b border-text-muted/20 bg-surface'>
          <p className='mx-auto flex max-w-6xl flex-wrap items-center gap-3 p-3 text-sm text-text-muted sm:px-6 lg:px-8'>
            <Badge>Early look</Badge>
            <span>
              This recipe goes live {formatPublishDate(recipe.publishOn)}. Add to basket opens
              then.
            </span>
          </p>
        </div>
      )}
      <RecipePageContent
        recipe={recipe}
        corner={<OwnerEditLink recipeId={recipe.id} />}
      />
      <EmailSignup
        className='mx-auto max-w-3xl px-4 pb-12 sm:px-6'
        heading='Get The Weekly Makeover'
        blurb='One recipe a week with the full macros, protein included. Unsubscribe any time.'
      />
      <TrackEvent event='recipe_view' properties={{ slug }} />
    </LandingPageTemplate>
  )
}

export default RecipePage
