import type { ReactElement } from 'react'

import type { PublishCheck } from '@/libs/recipes'

type PublishChecklistProps = {
  checks: PublishCheck[]
}

// What a recipe has and still needs before it goes live
export const PublishChecklist = ({
  checks,
}: PublishChecklistProps): ReactElement => (
  <ul className='mt-2 flex flex-col gap-2'>
    {checks.map(({ id, label, ok, detail }) => (
      <li key={id} className='flex gap-2'>
        <span aria-hidden className={ok ? 'text-protein' : 'text-yellow-400'}>
          {ok ? '✓' : '!'}
        </span>
        <span>
          <span className='font-medium text-text'>{label}</span>
          {!ok && detail && <span className='block'>{detail}</span>}
        </span>
      </li>
    ))}
  </ul>
)
