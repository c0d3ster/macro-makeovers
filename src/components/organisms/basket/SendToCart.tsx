'use client'

import type { ReactElement } from 'react'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import type { GroceryHandoffOptionsQuery } from '@/graphql/generated/graphql'
import type { BasketLine } from '@/libs/basket'
import type { GrocerId } from '@/libs/grocery'

import {
  useGroceryHandoffOptions,
  useGroceryQuote,
  useGroceryStores,
  useSendBasketToGrocer,
} from '@/apiClients'
import { GrocerChoice, HandoffSummary } from '@/components/molecules'
import { Grocer } from '@/graphql/generated/graphql'
import { track } from '@/libs/analytics'
import { formatMoney } from '@/libs/basket'
import {
  ESTIMATE_NOTE,
  GROCER_IDS,
  grocerCart,
  GROCERS,
  isZip,
  smallOrderShortfall,
} from '@/libs/grocery'
import { useBasket } from '@/providers'

type Options = GroceryHandoffOptionsQuery['groceryHandoffOptions']

type Store = { id: string; name: string; address: string }

type Handoff = {
  grocer: GrocerId
  url: string
  matchedCount: number
  unmatched: readonly { key: string; name: string; display: string }[]
  substitutes: readonly { key: string; name: string; product: string }[]
  storeTotal?: number | null
  unpricedCount: number
}

// The GraphQL enum uses the names (Kroger), the lib uses ids (kroger)
const TO_ID: Record<Grocer, GrocerId> = {
  [Grocer.Kroger]: 'kroger',
  [Grocer.Walmart]: 'walmart',
  [Grocer.Instacart]: 'instacart',
}
const TO_GROCER: Record<GrocerId, Grocer> = {
  kroger: Grocer.Kroger,
  walmart: Grocer.Walmart,
  instacart: Grocer.Instacart,
}

const KROGER_CONNECT_URL = '/api/grocery/kroger/connect'

// Kroger sign-in leaves the page, so the picked zip and store wait here for the trip back
const KROGER_PENDING_KEY = 'mm_kroger_pending'

type KrogerReturn = {
  status: 'connected' | 'failed'
  zip?: string
  store?: Store
}

const savePending = (pending: { zip: string; store?: Store }): void => {
  try {
    sessionStorage.setItem(KROGER_PENDING_KEY, JSON.stringify(pending))
  } catch {
    // Storage blocked: sign-in still works, the member just picks the store again
  }
}

// What the Kroger callback put on the URL (?kroger=connected), with the zip and store saved
// before leaving. Read once, then cleared so a reload doesn't reopen the picker.
const readKrogerReturn = (): KrogerReturn | undefined => {
  const params = new URLSearchParams(window.location.search)
  const status = params.get('kroger')
  if (status !== 'connected' && status !== 'failed') return undefined
  params.delete('kroger')
  const query = params.toString()
  window.history.replaceState(
    null,
    '',
    `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
  )
  let pending: { zip?: string; store?: Store } = {}
  try {
    pending = JSON.parse(sessionStorage.getItem(KROGER_PENDING_KEY) ?? '{}') as typeof pending
    sessionStorage.removeItem(KROGER_PENDING_KEY)
  } catch {
    // Nothing saved: the picker opens on the store step
  }
  return {
    status,
    ...(pending.zip ? { zip: pending.zip } : {}),
    ...(pending.store?.id ? { store: pending.store } : {}),
  }
}

const buttonStyles =
  'w-full cursor-pointer rounded-lg bg-primary px-4 py-3 font-medium text-on-primary transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50'

// Back and start over: outlined, so the step's main button stays the one to press
const secondaryButtonStyles =
  'cursor-pointer rounded-lg border border-text-muted/40 px-4 py-3 font-medium text-text transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none'

// Instacart's terms fix the CTA: "Shop on Instacart", 46px tall, 29.5px radius. Their full-color
// logo (22px) goes in front, and their brand colors replace ours, once we have their brand kit.
const instacartButtonStyles =
  'h-[46px] w-full cursor-pointer rounded-[29.5px] bg-primary px-4 font-medium text-on-primary hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50'

// A resolver's error code and message, from Apollo's combined error
const readError = (error: unknown): { code?: string; message: string } => {
  const first =
    typeof error === 'object' && error !== null && 'errors' in error
      ? (error as { errors?: { message?: string; extensions?: { code?: unknown } }[] })
          .errors?.[0]
      : undefined
  return {
    ...(typeof first?.extensions?.code === 'string' ? { code: first.extensions.code } : {}),
    message: first?.message ?? 'Something went wrong sending your basket.',
  }
}

const Placeholder = (): ReactElement => {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <div className='rounded-xl bg-surface p-4'>
      <button
        type='button'
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className={buttonStyles}
      >
        Send to cart
      </button>
      {isOpen && (
        <p className='mt-3 text-sm text-text-muted'>
          Sending your basket straight to a grocery store&apos;s cart is coming
          with the paid plan, with a choice of stores. For now, copy the list
          and take it with you.
        </p>
      )}
    </div>
  )
}

// Free members and signed-out visitors see the button, and this when they tap it
const UpgradePrompt = ({ signedIn }: { signedIn: boolean }): ReactElement => (
  <div className='mt-3 flex flex-col gap-2 text-sm text-text-muted'>
    <p>
      Send to cart is part of the paid plan: pick your grocer and your basket
      lands in that store&apos;s cart, whole packs and all. The basket, the
      shopping list, and copying it stay free.
    </p>
    {!signedIn && (
      <Link href='/login?next=/basket' className='font-medium text-primary hover:underline'>
        Sign in to get started
      </Link>
    )}
  </div>
)

// Under the grocer's minimum, how much more skips its small-order fee. At or over it, or for a
// grocer without one, nothing shows.
const SmallOrderNote = ({
  grocer,
  subtotal,
}: {
  grocer: GrocerId
  subtotal: number
}): ReactElement | null => {
  const shortfall = smallOrderShortfall(grocer, subtotal)
  if (!shortfall || subtotal === 0) return null
  const { name } = GROCERS[grocer]
  return (
    <p className='text-sm text-text-muted'>
      {name} adds a {formatMoney(shortfall.fee)} fee to orders under{' '}
      {formatMoney(shortfall.minimum)}. Add about {formatMoney(shortfall.shortBy)} more, like
      another recipe, to skip it.
    </p>
  )
}

// What a store search found, so the button always answers
const StoreSearchResult = ({
  zip,
  storeCount,
  suggestedName,
}: {
  zip: string
  storeCount: number
  suggestedName?: string
}): ReactElement => (
  <p role='status' className='text-sm text-text-muted'>
    {storeCount > 0
      ? `${storeCount === 1 ? '1 Kroger-family store' : `${storeCount} Kroger-family stores`} near ${zip}.`
      : `No Kroger-family store near ${zip}.`}
    {suggestedName && ` We picked ${suggestedName}, and you can switch below.`}
  </p>
)

type Step = 'store' | 'review' | 'cart'

const STEPS: { id: Step; label: string }[] = [
  { id: 'store', label: 'Store' },
  { id: 'review', label: 'Review' },
  { id: 'cart', label: 'Cart' },
]

// Where the member is in the three steps: pick a store, review what goes in, then the cart
const StepIndicator = ({ step }: { step: Step }): ReactElement => {
  const current = STEPS.findIndex(({ id }) => id === step)
  return (
    <ol className='flex gap-4 text-sm'>
      {STEPS.map(({ id, label }, index) => (
        <li
          key={id}
          aria-current={index === current ? 'step' : undefined}
          className={index === current ? 'font-semibold text-text' : 'text-text-muted'}
        >
          {index + 1}. {label}
        </li>
      ))}
    </ol>
  )
}

type PickerProps = {
  options: Options
  lines: readonly BasketLine[]
  // Back from Kroger sign-in: pick up where the member left off
  krogerReturn?: KrogerReturn
}

const GrocerPicker = ({ options, lines, krogerReturn }: PickerProps): ReactElement => {
  const { entries, neededStaples, checked, toggleChecked } = useBasket()
  const [findStores, storesQuery] = useGroceryStores()
  const [fetchQuote, quoteQuery] = useGroceryQuote()
  const [sendBasket, sendState] = useSendBasketToGrocer()

  const available = options.grocers.map(({ grocer }) => TO_ID[grocer])
  const ordered = GROCER_IDS.filter((id) => available.includes(id))
  const remembered = options.remembered
  const rememberedId = remembered ? TO_ID[remembered.grocer] : undefined
  const suggestion = storesQuery.data?.groceryStores
  const suggestedId = suggestion?.defaultGrocer ? TO_ID[suggestion.defaultGrocer] : undefined
  // With Kroger offered, the zip decides between grocers, so nothing is preselected before it:
  // a guessed Walmart made the search look like it did nothing. Without Kroger, the default stands.
  const fallbackId =
    options.defaultGrocer && !available.includes('kroger')
      ? TO_ID[options.defaultGrocer]
      : undefined

  const [chosen, setChosen] = useState<GrocerId | undefined>(
    krogerReturn ? 'kroger' : undefined
  )
  const [zip, setZip] = useState(krogerReturn?.zip ?? remembered?.zip ?? '')
  const [storeId, setStoreId] = useState<string | undefined>(krogerReturn?.store?.id)
  const [step, setStep] = useState<Step>(krogerReturn?.store ? 'review' : 'store')
  const [handoff, setHandoff] = useState<Handoff | undefined>(undefined)
  const [failure, setFailure] = useState<{ code?: string; message: string } | undefined>(
    krogerReturn?.status === 'failed'
      ? { message: "Kroger sign-in didn't finish. Try connecting again." }
      : undefined
  )

  // The member's own pick wins, then what their zip suggests, then their last grocer
  const grocer = chosen ?? suggestedId ?? rememberedId ?? fallbackId
  const info = grocer ? GROCERS[grocer] : undefined

  const krogerStores: readonly Store[] =
    suggestion?.krogerStores ??
    (krogerReturn?.store
      ? [krogerReturn.store]
      : rememberedId === 'kroger' && remembered?.storeId
        ? [{ id: remembered.storeId, name: remembered.storeName ?? 'Your store', address: '' }]
        : [])
  const selectedStore = krogerStores.find(({ id }) => id === storeId) ?? krogerStores[0]
  const krogerConnected = options.grocers.some(
    ({ grocer: id, connected }) => TO_ID[id] === 'kroger' && connected
  )
  // The zip finds Kroger stores and picks a grocer, so it's asked only when Kroger is offered:
  // on a first visit, or for Kroger without a store yet
  const needsZip =
    ordered.includes('kroger') && (!remembered || (grocer === 'kroger' && !selectedStore))
  const searchedZip = storesQuery.variables?.zip

  const carts = Object.fromEntries(
    ordered.map((id) => [id, grocerCart(id, lines, checked)])
  ) as Partial<Record<GrocerId, ReturnType<typeof grocerCart>>>
  const cart = grocer ? carts[grocer] : undefined
  const missing = cart?.missing ?? []

  const basketInput = (target: GrocerId) => {
    const store = target === 'kroger' ? selectedStore : undefined
    return {
      grocer: TO_GROCER[target],
      entries: entries.map(({ slug, build, servings }) => ({
        slug,
        ...(build ? { build } : {}),
        servings,
      })),
      neededStaples: [...neededStaples],
      checked: [...checked],
      ...(store ? { storeId: store.id, storeName: store.name } : {}),
      ...(isZip(zip) ? { zip } : {}),
    }
  }

  // Kroger prices the basket at the picked store before sending: what it found, what it costs
  // there, and what it's out of
  const quoteStoreId = step === 'review' && grocer === 'kroger' ? selectedStore?.id : undefined
  const checkedKey = [...checked].sort().join(',')
  useEffect(() => {
    if (!quoteStoreId) return
    void fetchQuote({ variables: { input: basketInput('kroger') } })
    // The quote follows the store and what's checked off, not each render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteStoreId, checkedKey])
  const quote = quoteStoreId ? quoteQuery.data?.groceryQuote : undefined
  const notAtStore = quote?.unmatched ?? []

  // Runs on the link's click, before the browser leaves for Kroger
  const rememberStore = (): void => {
    savePending({ zip, ...(selectedStore ? { store: selectedStore } : {}) })
  }

  const lookUp = (): void => {
    if (!isZip(zip)) return
    setStoreId(undefined)
    void findStores({ variables: { zip } })
  }

  const send = async (): Promise<void> => {
    if (!grocer) return
    setFailure(undefined)
    setHandoff(undefined)
    try {
      const result = await sendBasket({ variables: { input: basketInput(grocer) } })
      const sent = result.data?.sendBasketToGrocer
      if (sent) {
        setHandoff({ ...sent, grocer: TO_ID[sent.grocer] })
        setStep('cart')
        track('cart_sent', {
          grocer,
          matched: sent.matchedCount,
          unmatched: sent.unmatched.length,
        })
      }
    } catch (error) {
      const problem = readError(error)
      setFailure(problem)
      track('cart_send_failed', { grocer, code: problem.code ?? 'unknown' })
    }
  }

  const sendLabel = sendState.loading ? 'Sending…' : info?.sendLabel
  // Step one is done once there's a grocer, and a pickup store for Kroger
  const hasStore = Boolean(grocer) && (grocer !== 'kroger' || Boolean(selectedStore))
  // Items the grocer can't add never block sending: the rest go to the cart, and these are named
  // here and again in the summary so the member can add them themselves
  const canSend = hasStore
  const toBuy = lines.filter(({ key }) => !checked.has(key))
  // Checked off on the list, so not sent. Named here, since a check from an earlier trip stays
  // on and would otherwise drop an item without a word.
  const leftOut = lines.filter(({ key }) => checked.has(key))
  // Items the grocer fills with a different product, known before sending
  const swaps = grocer
    ? toBuy.flatMap(({ key, item }) => {
        const product = item.grocers?.[grocer]?.substitute
        return product ? [{ key, name: item.name, product }] : []
      })
    : []

  const startOver = (): void => {
    setHandoff(undefined)
    setFailure(undefined)
    setStep('store')
  }

  return (
    <div className='mt-4 flex flex-col gap-4'>
      <StepIndicator step={step} />

      {step === 'store' && (
        <>
        {needsZip && (
          <div className='flex flex-col gap-2'>
            <label htmlFor='grocer-zip' className='text-sm font-medium text-text'>
              Your zip code
            </label>
            <div className='flex gap-2'>
              <input
                id='grocer-zip'
                inputMode='numeric'
                autoComplete='postal-code'
                maxLength={5}
                value={zip}
                onChange={(event) => setZip(event.target.value.replace(/\D/g, ''))}
                className='w-28 rounded-lg border border-text-muted/40 bg-background px-3 py-2 text-text'
              />
              <button
                type='button'
                onClick={lookUp}
                disabled={!isZip(zip) || storesQuery.loading}
                className='cursor-pointer rounded-lg border border-primary px-3 py-2 text-sm font-medium text-primary hover:bg-primary hover:text-on-primary disabled:cursor-not-allowed disabled:opacity-50'
              >
                {storesQuery.loading ? 'Finding…' : 'Find stores'}
              </button>
            </div>
            <p className='text-xs text-text-muted'>
              We suggest a store with pickup near you. Pickup keeps checkout closest to our
              estimate.
            </p>
            {storesQuery.error && (
              <p role='alert' className='text-sm text-red-400'>
                {readError(storesQuery.error).message}
              </p>
            )}
          </div>
        )}
        {suggestion && searchedZip && (
          <StoreSearchResult
            zip={searchedZip}
            storeCount={suggestion.krogerStores.length}
            {...(suggestedId ? { suggestedName: GROCERS[suggestedId].name } : {})}
          />
        )}

        <fieldset className='flex flex-col gap-2'>
          <legend className='mb-2 text-sm font-medium text-text'>Where to shop</legend>
          {ordered.map((id) => (
            <GrocerChoice
              key={id}
              info={GROCERS[id]}
              checked={grocer === id}
              onSelect={() => setChosen(id)}
              {...(id === 'kroger' ? {} : { estimate: carts[id]?.subtotal ?? 0 })}
              missing={(carts[id]?.missing ?? []).map(({ item }) => item.name)}
            />
          ))}
        </fieldset>

        {grocer === 'kroger' && krogerStores.length > 0 && (
          <div className='flex flex-col gap-2'>
            <label htmlFor='kroger-store' className='text-sm font-medium text-text'>
              Pickup store
            </label>
            <select
              id='kroger-store'
              value={selectedStore?.id}
              onChange={(event) => setStoreId(event.target.value)}
              className='rounded-lg border border-text-muted/40 bg-background px-3 py-2 text-text'
            >
              {krogerStores.map(({ id, name, address }) => (
                <option key={id} value={id}>
                  {address ? `${name}, ${address}` : name}
                </option>
              ))}
            </select>
          </div>
        )}
        {grocer === 'kroger' && suggestion && krogerStores.length === 0 && (
          <p className='text-sm text-text-muted'>
            No Kroger-family store within reach of that zip. Pick another store above.
          </p>
        )}

          <button
            type='button'
            onClick={() => setStep('review')}
            disabled={!hasStore}
            className={buttonStyles}
          >
            {hasStore ? 'Continue' : 'Pick a store'}
          </button>
        </>
      )}

      {step === 'review' && grocer && info && cart && (
        <>
          <div className='flex flex-col gap-1'>
            <p className='font-medium text-text'>
              {info.name}
              {grocer === 'kroger' && selectedStore ? `, ${selectedStore.name}` : ''}
            </p>
            {grocer === 'kroger' ? (
              <p role='status' className='text-sm text-text-muted'>
                {quoteQuery.loading || !quote ? (
                  quoteQuery.error ? (
                    readError(quoteQuery.error).message
                  ) : (
                    'Checking prices at your store…'
                  )
                ) : (
                  <>
                    {toBuy.length === 1 ? '1 item' : `${toBuy.length} items`}, about{' '}
                    <span className='font-semibold text-text'>{formatMoney(quote.total)}</span>{' '}
                    at this store&apos;s prices
                    {quote.unpricedCount > 0 &&
                      `, not counting ${quote.unpricedCount === 1 ? '1 item' : `${quote.unpricedCount} items`} it lists no price for`}
                    {leftOut.length > 0 && ', leaving out what you checked off'}
                  </>
                )}
              </p>
            ) : (
              <p className='text-sm text-text-muted'>
                {toBuy.length === 1 ? '1 item' : `${toBuy.length} items`}, about{' '}
                <span className='font-semibold text-text'>{formatMoney(cart.subtotal)}</span>
                {leftOut.length > 0 && ', leaving out what you checked off'}
              </p>
            )}
          </div>

          {leftOut.length > 0 && (
            <div role='alert' className='border-border rounded-lg border p-3'>
              <p className='text-sm font-medium text-text'>
                Not sending {leftOut.length === 1 ? 'this item' : `these ${leftOut.length} items`},
                checked off on your list:
              </p>
              <ul className='mt-2 grid gap-1'>
                {leftOut.map(({ key, item }) => (
                  <li key={key} className='flex items-center justify-between gap-3 text-sm'>
                    <span className='text-text'>{item.name}</span>
                    <button
                      type='button'
                      onClick={() => toggleChecked(key)}
                      className='min-h-11 cursor-pointer font-medium text-primary hover:underline'
                    >
                      Send it too
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {notAtStore.length > 0 && (
            <p role='alert' className='text-sm text-text'>
              This store doesn&apos;t have {notAtStore.map(({ name }) => name).join(', ')} right
              now. Sending leaves {notAtStore.length === 1 ? 'it' : 'them'} out, so check{' '}
              {notAtStore.length === 1 ? 'it' : 'them'} off if you&apos;ll get{' '}
              {notAtStore.length === 1 ? 'it' : 'them'} elsewhere, or pick another store.
            </p>
          )}

          {grocer === 'kroger' && selectedStore && (
            <p className='text-xs text-text-muted'>
              Kroger adds these to your account&apos;s cart. Set your store to{' '}
              {selectedStore.name} on Kroger&apos;s site before checkout so the prices and pickup
              match.
            </p>
          )}

          {swaps.length > 0 && (
            <div>
              <p className='text-sm font-medium text-text'>
                {info.name} doesn&apos;t carry these, so your cart gets a close match:
              </p>
              <ul className='mt-1 list-disc pl-5 text-sm text-text-muted'>
                {swaps.map(({ key, name, product }) => (
                  <li key={key}>
                    {product} for {name}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {missing.length > 0 && (
            <p role='alert' className='text-sm text-text'>
              {info.name} can&apos;t add {missing.map(({ item }) => item.name).join(', ')}. Sending
              leaves {missing.length === 1 ? 'it' : 'them'} out, and the summary lists{' '}
              {missing.length === 1 ? 'it' : 'them'} so you can add{' '}
              {missing.length === 1 ? 'it' : 'them'} yourself.
            </p>
          )}
          <SmallOrderNote
            grocer={grocer}
            subtotal={grocer === 'kroger' ? (quote?.total ?? 0) : cart.subtotal}
          />

          {options.disclosure && <p className='text-xs text-text-muted'>{options.disclosure}</p>}
          <p className='text-xs text-text-muted'>{ESTIMATE_NOTE}</p>

          {failure && (
            <div role='alert' className='flex flex-col gap-1 text-sm'>
              <p className='font-medium text-text'>{failure.message}</p>
              {failure.code === 'GROCER_AUTH_REQUIRED' || krogerReturn?.status === 'failed' ? (
                <a
                  href={KROGER_CONNECT_URL}
                  onClick={rememberStore}
                  className='font-medium text-primary hover:underline'
                >
                  Connect Kroger again
                </a>
              ) : (
                <p className='text-text-muted'>
                  You can still copy the shopping list above and shop it yourself.
                </p>
              )}
            </div>
          )}

          <div className='flex gap-2'>
            <button
              type='button'
              onClick={() => {
                setFailure(undefined)
                setStep('store')
              }}
              className={secondaryButtonStyles}
            >
              Back
            </button>
            {grocer === 'kroger' && !krogerConnected ? (
              <a
                href={KROGER_CONNECT_URL}
                onClick={rememberStore}
                className={`${buttonStyles} flex-1 text-center`}
              >
                Connect your Kroger account
              </a>
            ) : (
              <button
                type='button'
                onClick={() => void send()}
                disabled={!canSend || sendState.loading}
                className={`${grocer === 'instacart' ? instacartButtonStyles : buttonStyles} flex-1`}
              >
                {sendLabel}
              </button>
            )}
          </div>
        </>
      )}

      {step === 'cart' && handoff && (
        <>
          <HandoffSummary
            info={GROCERS[handoff.grocer]}
            url={handoff.url}
            matchedCount={handoff.matchedCount}
            unmatched={handoff.unmatched}
            substitutes={handoff.substitutes}
            storeTotal={handoff.storeTotal}
            unpricedCount={handoff.unpricedCount}
            onOpen={() => track('grocer_open', { grocer: handoff.grocer })}
          />
          <button type='button' onClick={startOver} className={secondaryButtonStyles}>
            Start over
          </button>
        </>
      )}
    </div>
  )
}

// "Send to cart" (PRD 02 phase 4): a paid feature that hands the basket to the member's grocer. While
// the feature is off or no grocer has keys, it stays the placeholder it was before.
export const SendToCart = ({ lines }: { lines: readonly BasketLine[] }): ReactElement => {
  const { data } = useGroceryHandoffOptions()
  const [isOpen, setIsOpen] = useState(false)
  const [krogerReturn, setKrogerReturn] = useState<KrogerReturn | undefined>(undefined)
  const options = data?.groceryHandoffOptions

  // Back from Kroger sign-in: reopen the picker where the member left it
  useEffect(() => {
    const back = readKrogerReturn()
    if (!back) return
    setKrogerReturn(back)
    setIsOpen(true)
  }, [])

  if (!options?.enabled) return <Placeholder />

  return (
    <div className='rounded-xl bg-surface p-4'>
      {isOpen ? (
        // Open, the steps carry their own buttons, so the opener becomes a header with a close
        <div className='flex items-center justify-between gap-3'>
          <h2 className='text-lg font-semibold text-text'>Send to cart</h2>
          <button
            type='button'
            aria-expanded
            onClick={() => setIsOpen(false)}
            className='cursor-pointer text-sm text-text-muted hover:text-text'
          >
            Close
          </button>
        </div>
      ) : (
        <button
          type='button'
          aria-expanded={false}
          onClick={() => {
            // Without the plan, opening it shows the upgrade prompt instead of the picker
            if (!options.hasPaidAccess) {
              track('upgrade_prompt_seen', { feature: 'send_to_cart' })
            }
            setIsOpen(true)
          }}
          className={buttonStyles}
        >
          Send to cart
        </button>
      )}
      {isOpen &&
        (options.hasPaidAccess ? (
          <GrocerPicker
            options={options}
            lines={lines}
            {...(krogerReturn ? { krogerReturn } : {})}
          />
        ) : (
          <UpgradePrompt signedIn={options.signedIn} />
        ))}
    </div>
  )
}
