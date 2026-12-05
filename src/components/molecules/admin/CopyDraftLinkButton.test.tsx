import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { CopyDraftLinkButton } from './CopyDraftLinkButton'

describe('CopyDraftLinkButton', () => {
  it("copies the draft's link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    render(<CopyDraftLinkButton slug='chicken-shawarma' />)

    fireEvent.click(screen.getByRole('button', { name: 'Copy draft link' }))

    expect(await screen.findByRole('button', { name: 'Link copied' })).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/recipes/drafts/chicken-shawarma`
    )
  })
})
