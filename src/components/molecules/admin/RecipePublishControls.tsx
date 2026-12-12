import type { ReactElement, ReactNode } from 'react'

import Link from 'next/link'

import type { PublishCheck, RecipeStatus } from '@/libs/recipes'

import { Badge } from '@/components/atoms'
import { formatPublishDate } from '@/libs/recipes'

import type { CalendarRelease } from './PublishCalendar'

import { RecipePublishButton } from './RecipePublishButton'
import { RecipeReleaseButton } from './RecipeReleaseButton'

type RecipePublishControlsProps = {
  id: string
  slug: string
  status: RecipeStatus
  // What the saved recipe still needs before it goes live
  checks?: PublishCheck[]
  // Turns a draft's Publish into the calendar, with the day it goes live when it already is
  schedule?: {
    publishOn?: string
    suggestedDate: string
    minDate: string
    releases: CalendarRelease[]
  }
  // Extra actions after the publish button, like delete
  children?: ReactNode
}

const statusLabel = (status: RecipeStatus, publishOn?: string): string => {
  if (status === 'published') return 'Published'
  return publishOn ? `Scheduled ${formatPublishDate(publishOn)}` : 'Draft'
}

const LINK_CLASS = 'text-sm text-text-muted underline hover:text-text'

// The actions for one recipe, with its status always last on the right. A published recipe links
// to its live page. A draft has no public page yet, so it links to the preview instead. Publishing
// uses what is saved, so unsaved edits are left out.
export const RecipePublishControls = ({
  id,
  slug,
  status,
  checks,
  schedule,
  children,
}: RecipePublishControlsProps): ReactElement => {
  const isPublished = status === 'published'

  return (
    <div className='flex flex-wrap items-center justify-end gap-3'>
      {isPublished ? (
        <Link href={`/recipes/${slug}`} className={LINK_CLASS}>
          View live
        </Link>
      ) : (
        <Link
          href={`/admin/recipes/${id}/preview`}
          title='The saved draft as visitors will see it'
          className={LINK_CLASS}
        >
          Preview
        </Link>
      )}
      {!isPublished && schedule ? (
        <RecipeReleaseButton id={id} {...schedule} {...(checks ? { checks } : {})} />
      ) : (
        <RecipePublishButton id={id} status={status} {...(checks ? { checks } : {})} />
      )}
      {children}
      <Badge>{statusLabel(status, schedule?.publishOn)}</Badge>
    </div>
  )
}
