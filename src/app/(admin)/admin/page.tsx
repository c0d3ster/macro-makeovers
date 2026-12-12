import type { Metadata } from 'next'
import type { ReactElement } from 'react'

import Link from 'next/link'

import type { AdminRecipe } from '@/libs/recipes/RecipeRepository'

import { Button } from '@/components/atoms'
import { RecipeDeleteButton, RecipePublishButton } from '@/components/molecules'
import { CleanPageTemplate } from '@/components/templates'
import { Env } from '@/libs/Env'
import { formatPublishDate } from '@/libs/recipes'

import { loadAdminRecipes } from './loadAdminRecipes'

export const metadata: Metadata = {
  title: `Recipes - ${Env.NEXT_PUBLIC_BRAND_NAME}`,
}

const statusLabel = ({
  status,
  publishOn,
}: Pick<AdminRecipe, 'status' | 'publishOn'>): string => {
  if (status === 'published') return 'Published'
  return publishOn ? `Scheduled for ${formatPublishDate(publishOn)}` : 'Draft'
}

const formatDate = (date: Date): string =>
  date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

// The layout has already checked the owner, and the loader checks again
const AdminPage = async (): Promise<ReactElement> => {
  const recipes = await loadAdminRecipes()

  return (
    <CleanPageTemplate
      activeItem='manage'
      title='Recipes'
      subtitle='Drafts and published recipes. Publishing goes live right away.'
      header={
        <div className='flex gap-2'>
          <Button size='sm' href='/admin/recipes/new'>
            New
          </Button>
          <Button size='sm' href='/admin/import'>
            Import
          </Button>
        </div>
      }
    >
      {recipes.length === 0 ? (
        <p className='rounded-xl bg-surface p-8 text-center text-text-muted'>
          No recipes yet. Import one to get started.
        </p>
      ) : (
        <ul className='divide-y divide-text-muted/20 rounded-xl bg-surface'>
          {recipes.map(({ id, title, status, publishOn, updatedAt }) => (
            <li
              key={id}
              className='flex flex-wrap items-center justify-between gap-3 p-4'
            >
              <div className='min-w-0'>
                <Link
                  href={`/admin/recipes/${id}/edit`}
                  className='font-medium text-text hover:underline'
                >
                  {title}
                </Link>
                <p className='text-xs text-text-muted'>
                  {statusLabel({ status, publishOn })}
                  {' · '}
                  Edited {formatDate(updatedAt)}
                </p>
              </div>
              <div className='flex flex-wrap items-center gap-2'>
                {status === 'published' ? (
                  <RecipePublishButton id={id} status={status} />
                ) : (
                  // Publishing goes through the editor, where the checklist is
                  <Link
                    href={`/admin/recipes/${id}/edit`}
                    className='text-sm text-text-muted underline hover:text-text'
                  >
                    Review to publish
                  </Link>
                )}
                <RecipeDeleteButton id={id} title={title} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </CleanPageTemplate>
  )
}

export default AdminPage
