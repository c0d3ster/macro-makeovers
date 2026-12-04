'use client'

import type { ReactElement } from 'react'

import type { BasketStaple } from '@/libs/basket'

import { useBasket } from '@/providers'

type StaplesChecklistProps = {
  staples: readonly BasketStaple[]
}

// The pantry staples the recipes use. The trip assumes they're on hand, so the member ticks
// the ones they're out of and those go on the list, into the cost and into the cart.
export const StaplesChecklist = ({ staples }: StaplesChecklistProps): ReactElement | null => {
  const { neededStaples, toggleNeededStaple } = useBasket()
  if (staples.length === 0) return null

  return (
    <section aria-labelledby='pantry-staples' className='rounded-xl bg-surface px-4 py-3'>
      <h2 id='pantry-staples' className='font-medium text-text'>
        Out of any staples?
      </h2>
      <p className='mb-3 text-sm text-text-muted'>
        We assume you have these. Tick any you need and they go on your list and in your cart.
      </p>
      <ul className='flex flex-wrap gap-x-5 gap-y-2'>
        {staples.map(({ key, item }) => (
          <li key={key}>
            <label className='flex cursor-pointer items-center gap-2 text-sm text-text'>
              <input
                type='checkbox'
                checked={neededStaples.has(key)}
                onChange={() => toggleNeededStaple(key)}
                className='size-4 accent-primary'
              />
              {item.name}
            </label>
          </li>
        ))}
      </ul>
    </section>
  )
}
