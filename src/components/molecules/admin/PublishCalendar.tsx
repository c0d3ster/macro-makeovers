'use client'

import type { ReactElement } from 'react'

import { useState } from 'react'

import {
  formatMonth,
  formatPublishDate,
  monthGrid,
  shiftMonth,
} from '@/libs/recipes'

// Another recipe's spot on the calendar
export type CalendarRelease = {
  id: string
  title: string
  publishOn: string
}

type PublishCalendarProps = {
  // The picked day, YYYY-MM-DD
  selected: string
  // The earliest day that can be picked
  minDate: string
  releases: CalendarRelease[]
  onSelect: (date: string) => void
}

const WEEKDAYS = [
  { key: 'sun', label: 'S' },
  { key: 'mon', label: 'M' },
  { key: 'tue', label: 'T' },
  { key: 'wed', label: 'W' },
  { key: 'thu', label: 'T' },
  { key: 'fri', label: 'F' },
  { key: 'sat', label: 'S' },
]

const NAV_CLASS =
  'rounded px-2 py-1 text-text-muted hover:bg-background hover:text-text'

const dayClass = (isSelected: boolean, isOpen: boolean): string => {
  if (isSelected) return 'bg-primary font-semibold text-background'
  if (!isOpen) return 'text-text-muted/40'
  return 'text-text hover:bg-background'
}

// A month to pick a go-live day from, with the recipes already scheduled marked on their days
// and listed underneath. Days before minDate can't be picked.
export const PublishCalendar = ({
  selected,
  minDate,
  releases,
  onSelect,
}: PublishCalendarProps): ReactElement => {
  const [month, setMonth] = useState(() => shiftMonth(selected, 0))
  const byDay = new Map<string, string[]>()
  releases.forEach(({ publishOn, title }) =>
    byDay.set(publishOn, [...(byDay.get(publishOn) ?? []), title])
  )

  return (
    <div className='mt-4'>
      <div className='flex items-center justify-between'>
        <button
          type='button'
          aria-label='Previous month'
          disabled={month <= shiftMonth(minDate, 0)}
          onClick={() => setMonth(shiftMonth(month, -1))}
          className={`${NAV_CLASS} disabled:invisible`}
        >
          ‹
        </button>
        <p className='font-medium text-text'>{formatMonth(month)}</p>
        <button
          type='button'
          aria-label='Next month'
          onClick={() => setMonth(shiftMonth(month, 1))}
          className={NAV_CLASS}
        >
          ›
        </button>
      </div>

      <table className='mt-2 w-full table-fixed text-center'>
        <thead>
          <tr className='text-xs text-text-muted'>
            {WEEKDAYS.map(({ key, label }) => (
              <th key={key} className='pb-1 font-normal'>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(month).map((week) => (
            <tr key={week[0]?.date}>
              {week.map(({ date: day, inMonth }) => {
                if (!inMonth) return <td key={day} />
                const titles = byDay.get(day) ?? []
                const isOpen = day >= minDate
                const label = [formatPublishDate(day), ...titles].join(', ')
                return (
                  <td key={day} className='p-0.5'>
                    <button
                      type='button'
                      disabled={!isOpen}
                      aria-label={label}
                      aria-pressed={day === selected}
                      title={titles.join(', ') || undefined}
                      onClick={() => onSelect(day)}
                      className={`relative h-9 w-full rounded ${dayClass(day === selected, isOpen)}`}
                    >
                      {Number(day.slice(8))}
                      {titles.length > 0 && (
                        <span
                          aria-hidden='true'
                          className={`absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full ${
                            day === selected ? 'bg-background' : 'bg-primary'
                          }`}
                        />
                      )}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      {releases.length > 0 && (
        <div className='mt-3'>
          <p className='font-medium text-text'>Already scheduled</p>
          <ul className='mt-1 space-y-0.5'>
            {releases.map(({ id, title, publishOn }) => (
              <li key={id}>
                <button
                  type='button'
                  onClick={() => setMonth(shiftMonth(publishOn, 0))}
                  className='text-left hover:text-text'
                >
                  {formatPublishDate(publishOn)} · {title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
