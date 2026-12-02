import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { GROCERS } from '@/libs/grocery'

import { HandoffSummary } from './HandoffSummary'

const renderSummary = (storeTotal?: number | null, unpricedCount = 0): void => {
  render(
    <HandoffSummary
      info={GROCERS.kroger}
      url='https://www.kroger.com/cart'
      matchedCount={5}
      unmatched={[]}
      storeTotal={storeTotal}
      unpricedCount={unpricedCount}
    />
  )
}

describe('HandoffSummary', () => {
  afterEach(() => cleanup())

  it('shows the store total and the small-order fee under the minimum', () => {
    renderSummary(30, 1)

    expect(screen.getByText(/At your store/)).toHaveTextContent(
      'At your store these come to about $30.00, plus 1 item with no listed price. ' +
        'Kroger adds a $4.95 fee under $35.00, so add about $5.00 more in your cart to skip it.'
    )
  })

  it('leaves out the fee at or over the minimum', () => {
    renderSummary(42.5)

    expect(screen.getByText(/At your store/)).toHaveTextContent(
      'At your store these come to about $42.50.'
    )
  })

  it('shows no total for grocers that report no prices', () => {
    renderSummary(null)

    expect(screen.queryByText(/At your store/)).not.toBeInTheDocument()
  })
})
