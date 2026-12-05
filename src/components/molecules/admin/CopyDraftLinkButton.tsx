'use client'

import type { ReactElement } from 'react'

import { useState } from 'react'

import { Button } from '@/components/atoms'

type CopyDraftLinkButtonProps = {
  slug: string
}

type CopyState = 'idle' | 'copied' | 'failed'

// Copies the draft's link, for sending to testers. Anyone with it sees the saved draft without
// signing in, and nothing on the site links to it.
export const CopyDraftLinkButton = ({ slug }: CopyDraftLinkButtonProps): ReactElement => {
  const [state, setState] = useState<CopyState>('idle')

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/recipes/drafts/${slug}`)
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  return (
    <Button
      size='sm'
      variant='outline'
      title='Anyone with this link can see the saved draft, without signing in'
      onClick={() => void copy()}
    >
      {{ idle: 'Copy draft link', copied: 'Link copied', failed: 'Copy failed' }[state]}
    </Button>
  )
}
