'use client'

import type { ReactElement } from 'react'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import type { PublishCheck } from '@/libs/recipes'

import { useScheduleRecipe, useSetRecipeStatus } from '@/apiClients'
import { Button } from '@/components/atoms'
import { NEWSLETTER_NAME } from '@/libs/newsletter/newsletterName'
import { formatPublishDate, isSameWeek } from '@/libs/recipes'

import type { CalendarRelease } from './PublishCalendar'

import { ConfirmDialog } from './ConfirmDialog'
import { PublishCalendar } from './PublishCalendar'
import { PublishChecklist } from './PublishChecklist'

type RecipeReleaseButtonProps = {
  id: string
  // The day it goes live, when already scheduled
  publishOn?: string
  // The next Monday with no recipe in its week
  suggestedDate: string
  // The earliest day it can be scheduled for
  minDate: string
  // The other scheduled recipes
  releases: CalendarRelease[]
  // What the saved recipe still needs
  checks?: PublishCheck[]
}

type Action = 'schedule' | 'unschedule' | 'publish'

// Publishing a draft: a calendar with the other releases on it, starting on the next open Monday.
// Scheduling is the main action, and Publish now is there for a recipe that can't wait. A
// scheduled draft can be moved, published early, or taken off the schedule.
export const RecipeReleaseButton = ({
  id,
  publishOn,
  suggestedDate,
  minDate,
  releases,
  checks = [],
}: RecipeReleaseButtonProps): ReactElement => {
  const router = useRouter()
  const scheduleRecipe = useScheduleRecipe()
  const setRecipeStatus = useSetRecipeStatus()
  const [isOpen, setIsOpen] = useState(false)
  const [pending, setPending] = useState<Action>()
  const [date, setDate] = useState(publishOn ?? suggestedDate)
  const [error, setError] = useState<string>()
  const gaps = checks.filter(({ ok }) => !ok)
  const sameWeek = releases.filter(({ publishOn: day }) => isSameWeek(day, date))

  const run = async (action: Action): Promise<void> => {
    setError(undefined)
    setPending(action)
    try {
      if (action === 'publish') await setRecipeStatus(id, 'published')
      else await scheduleRecipe(id, action === 'schedule' ? date : null)
      setIsOpen(false)
      router.refresh()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save that.')
    } finally {
      setPending(undefined)
    }
  }

  const open = (): void => {
    setError(undefined)
    setDate(publishOn ?? suggestedDate)
    setIsOpen(true)
  }

  const isPending = pending !== undefined

  return (
    <>
      <Button size='sm' onClick={open}>
        {publishOn ? 'Reschedule' : 'Publish'}
      </Button>
      {isOpen && (
        <ConfirmDialog
          title='When should it go live?'
          confirmLabel={`Schedule for ${formatPublishDate(date)}`}
          pendingLabel={pending === 'schedule' ? 'Saving…' : 'Please wait…'}
          isDanger={false}
          isPending={isPending}
          {...(error ? { error } : {})}
          extraActions={
            <>
              {publishOn && (
                <Button
                  size='sm'
                  variant='outline'
                  disabled={isPending}
                  onClick={() => void run('unschedule')}
                >
                  {pending === 'unschedule' ? 'Removing…' : 'Unschedule'}
                </Button>
              )}
              <Button
                size='sm'
                variant='outline'
                disabled={isPending}
                onClick={() => void run('publish')}
              >
                {pending === 'publish' ? 'Publishing…' : 'Publish now'}
              </Button>
            </>
          }
          onConfirm={() => void run('schedule')}
          onCancel={() => setIsOpen(false)}
        >
          <p>
            It goes live that morning, Eastern time, and into the next {NEWSLETTER_NAME}{' '}
            on Monday. Paid members see it a week early.
          </p>
          <PublishCalendar
            selected={date}
            minDate={minDate}
            releases={releases}
            onSelect={setDate}
          />
          {sameWeek.length > 0 && (
            <p className='mt-3 text-amber-400'>
              Same week as {sameWeek.map(({ title }) => title).join(' and ')}.
            </p>
          )}
          {gaps.length > 0 && (
            <div className='mt-4'>
              <p>Still open on the saved recipe:</p>
              <PublishChecklist checks={gaps} />
            </div>
          )}
        </ConfirmDialog>
      )}
    </>
  )
}
