import type { Metadata } from 'next'
import type { ReactElement } from 'react'

import { notFound, redirect } from 'next/navigation'

import { Badge } from '@/components/atoms'
import { RecipePageContent } from '@/components/organisms'
import { LandingPageTemplate } from '@/components/templates'
import { Env } from '@/libs/Env'
import { logger } from '@/libs/Logger'
import { services } from '@/services'

// Nothing on the site links here, and search engines should skip it too
export const metadata: Metadata = {
  title: `Recipe preview - ${Env.NEXT_PUBLIC_BRAND_NAME}`,
  robots: { index: false, follow: false },
}

// Testers see the saved draft as it is now, so nothing here is cached
export const dynamic = 'force-dynamic'

type DraftRecipePageProps = {
  params: Promise<{ slug: string }>
}

// A draft recipe sent by link for testing: no sign-in, and no listing anywhere on the site.
// Once the recipe is published, the link goes to its public page.
const DraftRecipePage = async ({ params }: DraftRecipePageProps): Promise<ReactElement> => {
  const { slug } = await params
  const shared = await services.recipeService.getDraftRecipe(slug).catch((error: unknown) => {
    logger.error('Could not load a draft recipe', { slug, error })
    return undefined
  })
  if (!shared) notFound()
  if (shared.status === 'published') redirect(`/recipes/${shared.slug}`)

  return (
    <LandingPageTemplate>
      <div className='border-b border-text-muted/20 bg-surface'>
        <p className='mx-auto flex max-w-6xl flex-wrap items-center gap-3 p-3 text-sm text-text-muted sm:px-6 lg:px-8'>
          <Badge>Preview</Badge>
          <span>
            This recipe isn&apos;t on the site yet. You&apos;re seeing it through a link, so
            things may still change.
          </span>
        </p>
      </div>
      <RecipePageContent recipe={shared.recipe} />
    </LandingPageTemplate>
  )
}

export default DraftRecipePage
