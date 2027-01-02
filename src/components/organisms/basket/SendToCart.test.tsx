import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { BasketLine } from '@/libs/basket'

import { Grocer } from '@/graphql/generated/graphql'
import { BASKET_STORAGE_KEY } from '@/libs/basket'
import { BasketProvider } from '@/providers'

import { SendToCart } from './SendToCart'

const mocks = vi.hoisted(() => ({
  options: undefined as unknown,
  findStores: vi.fn(),
  stores: undefined as unknown,
  fetchQuote: vi.fn(),
  quote: undefined as unknown,
  send: vi.fn(),
  track: vi.fn(),
}))

vi.mock('@/libs/analytics', () => ({ track: mocks.track }))

vi.mock('@/apiClients', () => ({
  useGroceryHandoffOptions: () => ({
    data: mocks.options ? { groceryHandoffOptions: mocks.options } : undefined,
  }),
  useGroceryStores: () => [
    mocks.findStores,
    { loading: false, data: mocks.stores ? { groceryStores: mocks.stores } : undefined },
  ],
  useGroceryQuote: () => [
    mocks.fetchQuote,
    { loading: false, data: mocks.quote ? { groceryQuote: mocks.quote } : undefined },
  ],
  useSendBasketToGrocer: () => [mocks.send, { loading: false }],
}))

const options = (overrides: Record<string, unknown> = {}) => ({
  enabled: true,
  signedIn: true,
  hasPaidAccess: true,
  grocers: [
    { grocer: Grocer.Kroger, connected: true },
    { grocer: Grocer.Instacart, connected: true },
  ],
  remembered: null,
  defaultGrocer: null,
  disclosure: 'We may earn a commission when you check out through Instacart.',
  ...overrides,
})

// A basket line for the picker: what it costs, and whether Walmart has a product id for it
const line = (key: string, cost: number, walmartId?: string): BasketLine =>
  ({
    key,
    cost,
    item: {
      name: `${key} name`,
      ...(walmartId ? { grocers: { walmart: { productId: walmartId } } } : {}),
    },
  }) as BasketLine

const renderSendToCart = (lines: BasketLine[] = []): void => {
  render(
    <BasketProvider>
      <SendToCart lines={lines} />
    </BasketProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Send to cart' }))
}

// Step one to step two: the store is picked, so on to the review
const continueToReview = (): void => {
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
}

describe('SendToCart', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem(
      BASKET_STORAGE_KEY,
      JSON.stringify({ entries: [{ slug: 'spicy-turkey-chili' }] })
    )
    mocks.options = undefined
    mocks.stores = undefined
    mocks.quote = undefined
    sessionStorage.clear()
    vi.clearAllMocks()
  })

  afterEach(() => cleanup())

  it('stays a placeholder while the handoff is off', () => {
    renderSendToCart()

    expect(screen.getByText(/coming with the paid plan/)).toBeInTheDocument()
  })

  it('shows each grocer an estimate, and the Walmart fee only under the minimum', () => {
    mocks.options = options({
      grocers: [{ grocer: Grocer.Walmart, connected: true }],
      defaultGrocer: Grocer.Walmart,
    })
    renderSendToCart([line('eggs', 12, '1'), line('milk', 8, '2')])

    expect(screen.getByRole('radio', { name: /Walmart/ })).toHaveAccessibleName(/about \$20\.00/)

    continueToReview()

    expect(screen.getByText(/Add about \$15\.00 more/)).toBeInTheDocument()
  })

  it('names what a check left on from an earlier trip leaves out, and sends it on request', () => {
    localStorage.setItem(
      BASKET_STORAGE_KEY,
      JSON.stringify({ entries: [{ slug: 'spicy-turkey-chili' }], checked: ['turkey'] })
    )
    mocks.options = options({
      grocers: [{ grocer: Grocer.Walmart, connected: true }],
      defaultGrocer: Grocer.Walmart,
    })
    renderSendToCart([line('eggs', 12, '1'), line('turkey', 6, '2')])
    continueToReview()

    expect(screen.getByText(/Not sending this item/)).toBeInTheDocument()
    expect(screen.getByText('turkey name')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Send it too' }))

    expect(screen.queryByText(/Not sending/)).not.toBeInTheDocument()
  })

  it("flags Kroger's small-order fee too", () => {
    mocks.options = options({
      remembered: { grocer: Grocer.Kroger, storeId: 's1', storeName: 'Kroger', zip: '45202' },
    })
    mocks.quote = { total: 30, unpricedCount: 0, unmatched: [] }
    renderSendToCart([line('eggs', 30)])
    continueToReview()

    expect(screen.getByText(/Kroger adds a \$4\.95 fee/)).toHaveTextContent(
      'Kroger adds a $4.95 fee to orders under $35.00. Add about $5.00 more'
    )
  })

  it('says nothing about the Walmart fee at or over the minimum', () => {
    mocks.options = options({
      grocers: [{ grocer: Grocer.Walmart, connected: true }],
      defaultGrocer: Grocer.Walmart,
    })
    renderSendToCart([line('eggs', 35, '1')])
    continueToReview()

    expect(screen.queryByText(/adds a \$6\.99 fee/)).not.toBeInTheDocument()
  })

  it("sends Walmart what it can, and names what it can't add", () => {
    mocks.options = options({
      grocers: [{ grocer: Grocer.Walmart, connected: true }],
      defaultGrocer: Grocer.Walmart,
    })
    renderSendToCart([line('eggs', 12, '1'), line('tahini', 10)])

    expect(screen.getByRole('radio', { name: /Walmart/ })).toHaveAccessibleName(
      /Can't add 1 item: tahini name/
    )

    continueToReview()

    expect(screen.getByRole('alert')).toHaveTextContent(/Sending leaves it out/)
    expect(screen.getByRole('button', { name: 'Send to my Walmart cart' })).toBeEnabled()
  })

  it('preselects nothing before the zip search when Kroger is offered', () => {
    mocks.options = options({ defaultGrocer: Grocer.Kroger })
    renderSendToCart([line('eggs', 12)])

    expect(screen.getByLabelText('Your zip code')).toBeInTheDocument()

    screen.getAllByRole('radio').forEach((radio) => expect(radio).not.toBeChecked())
  })

  it('asks no zip when Kroger is not offered', () => {
    mocks.options = options({ grocers: [{ grocer: Grocer.Walmart, connected: true }] })
    renderSendToCart([line('eggs', 12, '1')])

    expect(screen.queryByLabelText('Your zip code')).not.toBeInTheDocument()
  })

  it('shows free members the upgrade prompt, not the picker', () => {
    mocks.options = options({ hasPaidAccess: false })
    renderSendToCart()

    expect(screen.getByText(/part of the paid plan/)).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(mocks.track).toHaveBeenCalledWith('upgrade_prompt_seen', { feature: 'send_to_cart' })
  })

  it('counts no upgrade prompt for a paying member', () => {
    mocks.options = options()
    renderSendToCart()

    expect(mocks.track).not.toHaveBeenCalled()
  })

  it('counts a failed send by grocer and error code', async () => {
    mocks.options = options({
      grocers: [{ grocer: Grocer.Walmart, connected: true }],
      defaultGrocer: Grocer.Walmart,
    })
    mocks.send.mockRejectedValue({
      errors: [{ message: 'Walmart is down', extensions: { code: 'GROCER_DOWN' } }],
    })
    renderSendToCart([line('eggs', 12, '1')])
    continueToReview()

    fireEvent.click(screen.getByRole('button', { name: 'Send to my Walmart cart' }))

    await screen.findByText('Walmart is down')

    expect(mocks.track).toHaveBeenCalledWith('cart_send_failed', {
      grocer: 'walmart',
      code: 'GROCER_DOWN',
    })
  })

  it('asks a first-time member for a zip, then preselects Kroger and its store', () => {
    mocks.options = options()
    mocks.stores = {
      defaultGrocer: Grocer.Kroger,
      krogerStores: [{ id: 's1', name: 'Kroger Downtown', address: '1 Main St' }],
    }
    renderSendToCart()

    fireEvent.change(screen.getByLabelText('Your zip code'), { target: { value: '45202' } })
    fireEvent.click(screen.getByRole('button', { name: 'Find stores' }))

    expect(mocks.findStores).toHaveBeenCalledWith({ variables: { zip: '45202' } })
    expect(screen.getByRole('radio', { name: /Kroger/ })).toBeChecked()
    expect(screen.getByLabelText('Pickup store')).toHaveValue('s1')

    continueToReview()

    expect(screen.getByText('Kroger, Kroger Downtown')).toBeInTheDocument()
    expect(screen.getByText(/We may earn a commission/)).toBeInTheDocument()
  })

  it('warns about Instacart prices and uses its required button text', () => {
    mocks.options = options()
    renderSendToCart()

    fireEvent.click(screen.getByRole('radio', { name: /Instacart/ }))

    expect(screen.getByText(/charge more than their shelf prices/)).toBeInTheDocument()

    continueToReview()

    expect(screen.getByRole('button', { name: 'Shop on Instacart' })).toBeEnabled()
  })

  it('sends the basket and lists what the grocer could not match', async () => {
    mocks.options = options({
      remembered: { grocer: Grocer.Instacart, storeId: null, storeName: null, zip: '45202' },
      defaultGrocer: Grocer.Instacart,
    })
    mocks.send.mockResolvedValue({
      data: {
        sendBasketToGrocer: {
          grocer: Grocer.Instacart,
          url: 'https://instacart.example/list',
          matchedCount: 9,
          unmatched: [{ key: 'achiote', name: 'Achiote paste', display: '1 × 3.5 oz' }],
          substitutes: [{ key: 'marinara', name: 'Filippo Berio marinara', product: 'Great Value Marinara' }],
        },
      },
    })
    renderSendToCart()
    continueToReview()

    fireEvent.click(screen.getByRole('button', { name: 'Shop on Instacart' }))

    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Open your list on Instacart' })).toHaveAttribute(
        'href',
        'https://instacart.example/list'
      )
    )

    expect(mocks.track).toHaveBeenCalledWith('cart_sent', {
      grocer: 'instacart',
      matched: 9,
      unmatched: 1,
    })
    expect(screen.getByText(/Achiote paste/)).toBeInTheDocument()
    expect(screen.getByText('Great Value Marinara for Filippo Berio marinara')).toBeInTheDocument()
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('3. Cart')
    expect(mocks.send).toHaveBeenCalledWith({
      variables: {
        input: expect.objectContaining({
          grocer: Grocer.Instacart,
          neededStaples: [],
          checked: [],
          zip: '45202',
          entries: [{ slug: 'spicy-turkey-chili', servings: expect.any(Number) }],
        }),
      },
    })
  })

  it('sends a member who has not connected Kroger to sign in', () => {
    mocks.options = options({
      grocers: [{ grocer: Grocer.Kroger, connected: false }],
      remembered: { grocer: Grocer.Kroger, storeId: 's1', storeName: 'Kroger', zip: '45202' },
      defaultGrocer: Grocer.Kroger,
    })
    renderSendToCart()
    continueToReview()

    const connect = screen.getByRole('link', { name: 'Connect your Kroger account' })

    expect(connect).toHaveAttribute('href', '/api/grocery/kroger/connect')

    connect.addEventListener('click', (event) => event.preventDefault())
    fireEvent.click(connect)

    expect(JSON.parse(sessionStorage.getItem('mm_kroger_pending') ?? '{}')).toMatchObject({
      zip: '45202',
      store: { id: 's1' },
    })
  })

  it("prices Kroger at the picked store and names what it doesn't have", () => {
    mocks.options = options({
      remembered: { grocer: Grocer.Kroger, storeId: 's1', storeName: 'Kroger Hilltop', zip: '45202' },
    })
    mocks.quote = {
      total: 52.4,
      unpricedCount: 0,
      unmatched: [{ key: 'tahini', name: 'Tahini', display: '1 × 11 oz jar' }],
    }
    renderSendToCart([line('eggs', 30), line('tahini', 10)])

    expect(screen.getByRole('radio', { name: /Kroger/ })).toHaveAccessibleName(
      /priced at your store/
    )

    continueToReview()

    expect(mocks.fetchQuote).toHaveBeenCalledWith({
      variables: { input: expect.objectContaining({ grocer: Grocer.Kroger, storeId: 's1' }) },
    })
    expect(screen.getByText(/\$52\.40/)).toBeInTheDocument()
    expect(screen.getByText(/doesn't have Tahini right now/)).toBeInTheDocument()
    expect(screen.getByText(/Set your store to Kroger Hilltop/)).toBeInTheDocument()
  })

  it('reopens on the review step after Kroger sign-in, with the store picked before', () => {
    mocks.options = options()
    sessionStorage.setItem(
      'mm_kroger_pending',
      JSON.stringify({ zip: '45202', store: { id: 's9', name: 'Kroger Oakley', address: '' } })
    )
    window.history.replaceState(null, '', '/basket?kroger=connected')
    render(
      <BasketProvider>
        <SendToCart lines={[line('eggs', 30)]} />
      </BasketProvider>
    )

    expect(screen.getByText('Kroger, Kroger Oakley')).toBeInTheDocument()
    expect(window.location.search).toBe('')
    expect(sessionStorage.getItem('mm_kroger_pending')).toBeNull()
  })

  it('shows a clear message when the send fails, and points back to the list', async () => {
    mocks.options = options({
      remembered: { grocer: Grocer.Instacart, storeId: null, storeName: null, zip: null },
    })
    mocks.send.mockRejectedValue({
      errors: [{ message: 'Instacart could not make your list.', extensions: { code: 'GROCER_UNAVAILABLE' } }],
    })
    renderSendToCart()
    continueToReview()

    fireEvent.click(screen.getByRole('button', { name: 'Shop on Instacart' }))

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Instacart could not make your list.')
    )

    expect(screen.getByRole('alert')).toHaveTextContent(/copy the shopping list/)
  })

  it('names known swaps before sending, and goes back to the store step', () => {
    mocks.options = options({
      grocers: [{ grocer: Grocer.Walmart, connected: true }],
      defaultGrocer: Grocer.Walmart,
    })
    const marinara = {
      key: 'marinara',
      cost: 5,
      item: {
        name: 'Filippo Berio marinara',
        grocers: { walmart: { productId: '1', substitute: 'Bertolli Organic Marinara' } },
      },
    } as BasketLine
    renderSendToCart([marinara])
    continueToReview()

    expect(screen.getByText('Bertolli Organic Marinara for Filippo Berio marinara')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Back' }))

    expect(screen.getByRole('radio', { name: /Walmart/ })).toBeInTheDocument()
  })

  it('turns the opener into a header with a close button', () => {
    mocks.options = options()
    renderSendToCart()

    expect(screen.queryByRole('button', { name: 'Send to cart' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.getByRole('button', { name: 'Send to cart' })).toBeInTheDocument()
  })
})
