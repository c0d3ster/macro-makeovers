'use client'

import type { ReactElement, ReactNode } from 'react'

import { useEffect, useState } from 'react'

// How long each card holds before fading to the next
const HOLD_MS = 4500

type CardFace = {
  key: string
  card: ReactNode
}

type CardFaderProps = {
  // One card per build, the lead first. Each is a full card, so links and buttons stay correct.
  faces: CardFace[]
  // Names the card group for screen readers, like the recipe's title
  label: string
}

// Some environments, like jsdom in tests, have no matchMedia, and get the motion
const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Stacks a recipe's build cards in one grid cell and fades from one to the next. It pauses while
// hovered or focused so a visitor never clicks a card that is fading out, and holds on the lead
// for anyone who prefers reduced motion. Only the showing card can be clicked or tabbed to.
export const CardFader = ({ faces, label }: CardFaderProps): ReactElement => {
  const [active, setActive] = useState(0)
  const [isPaused, setIsPaused] = useState(false)

  useEffect(() => {
    if (faces.length < 2 || isPaused || prefersReducedMotion()) return undefined

    const timer = window.setInterval(() => {
      setActive((index) => (index + 1) % faces.length)
    }, HOLD_MS)
    return () => window.clearInterval(timer)
  }, [faces.length, isPaused])

  return (
    <div
      role='group'
      aria-label={`${label}, ${faces.length} versions`}
      className='relative grid h-full'
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      {faces.map(({ key, card }, index) => {
        const isActive = index === active
        return (
          <div
            key={key}
            aria-hidden={!isActive}
            inert={!isActive}
            className={`relative col-start-1 row-start-1 transition-opacity duration-700 ease-in-out motion-reduce:transition-none ${
              isActive ? 'z-10 opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            {card}
          </div>
        )
      })}
      <ol
        aria-hidden='true'
        className='pointer-events-none absolute top-3 left-3 z-20 flex gap-1 rounded-full bg-black/40 px-2 py-1'
      >
        {faces.map(({ key }, index) => (
          <li
            key={key}
            className={`size-1.5 rounded-full transition-colors duration-700 ${
              index === active ? 'bg-white' : 'bg-white/40'
            }`}
          />
        ))}
      </ol>
    </div>
  )
}
