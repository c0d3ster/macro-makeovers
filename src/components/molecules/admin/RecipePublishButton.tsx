'use client'

import type { ReactElement } from 'react'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import type { PublishCheck, RecipeStatus } from '@/libs/recipes'

import { useSetRecipeStatus } from '@/apiClients'
import { Button } from '@/components/atoms'

import { ConfirmDialog } from './ConfirmDialog'

type RecipePublishButtonProps = {
  id: string
  status: RecipeStatus
  // What the saved recipe still needs. Publishing with any open shows them first.
  checks?: PublishCheck[]
}

const PublishChecklist = ({ checks }: { checks: PublishCheck[] }): ReactElement => (
  <ul className='mt-2 flex flex-col gap-2'>
    {checks.map(({ id, label, ok, blocking, detail }) => (
      <li key={id} className='flex gap-2'>
        <span
          aria-hidden
          className={ok ? 'text-protein' : blocking ? 'text-red-400' : 'text-yellow-400'}
        >
          {ok ? '✓' : blocking ? '✕' : '!'}
        </span>
        <span>
          <span className='font-medium text-text'>{label}</span>
          {!ok && detail && <span className='block'>{detail}</span>}
        </span>
      </li>
    ))}
  </ul>
)

// Flips a recipe between draft and published through the setRecipeStatus mutation, then
// refreshes the page so the list or editor shows the new status. Publishing a recipe with open
// checks shows the checklist first: a blocking one has to be fixed, the rest can be published past.
export const RecipePublishButton = ({
  id,
  status,
  checks = [],
}: RecipePublishButtonProps): ReactElement => {
  const router = useRouter()
  const setRecipeStatus = useSetRecipeStatus()
  const [isPending, setIsPending] = useState(false)
  const [isReviewing, setIsReviewing] = useState(false)
  const [error, setError] = useState<string>()
  const isPublished = status === 'published'
  const open = checks.filter(({ ok }) => !ok)
  const isBlocked = open.some(({ blocking }) => blocking)

  const toggle = async (): Promise<void> => {
    setError(undefined)
    setIsPending(true)
    try {
      await setRecipeStatus(id, isPublished ? 'draft' : 'published')
      setIsReviewing(false)
      router.refresh()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not change the status.')
    } finally {
      setIsPending(false)
    }
  }

  const onClick = (): void => {
    if (!isPublished && open.length > 0) {
      setError(undefined)
      setIsReviewing(true)
      return
    }
    void toggle()
  }

  return (
    <>
      <Button size='sm' disabled={isPending} onClick={onClick}>
        {isPublished ? 'Unpublish' : 'Publish'}
      </Button>
      {error && !isReviewing && (
        <span role='alert' className='text-sm text-red-400'>
          {error}
        </span>
      )}
      {isReviewing && (
        <ConfirmDialog
          title={isBlocked ? 'Not ready to publish' : 'Publish with gaps?'}
          confirmLabel='Publish anyway'
          pendingLabel='Publishing…'
          isPending={isPending}
          {...(error ? { error } : {})}
          canConfirm={!isBlocked}
          onConfirm={() => void toggle()}
          onCancel={() => setIsReviewing(false)}
        >
          <p>
            {isBlocked
              ? 'Fix the marked item, save, and publish again.'
              : 'It can go live as is, but these are still open.'}
          </p>
          <PublishChecklist checks={checks} />
        </ConfirmDialog>
      )}
    </>
  )
}
