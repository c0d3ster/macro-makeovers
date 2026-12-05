import { describe, expect, it } from 'vitest'

import { smallOrderShortfall } from './cartEstimate'

describe('smallOrderShortfall', () => {
  it('gives the fee and the gap under the minimum', () => {
    expect(smallOrderShortfall('kroger', 30)).toEqual({ minimum: 35, fee: 4.95, shortBy: 5 })
  })

  it('is undefined at the minimum, or for a grocer without a fee', () => {
    expect(smallOrderShortfall('walmart', 35)).toBeUndefined()
    expect(smallOrderShortfall('instacart', 10)).toBeUndefined()
  })
})
