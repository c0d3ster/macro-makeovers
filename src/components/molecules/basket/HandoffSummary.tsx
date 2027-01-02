import type { ReactElement } from 'react'

import type { GrocerInfo } from '@/libs/grocery'

import { formatMoney } from '@/libs/basket'
import { smallOrderShortfall } from '@/libs/grocery'

type UnmatchedLine = {
  key: string
  name: string
  display: string
}

type Substitute = {
  key: string
  name: string
  product: string
}

type HandoffSummaryProps = {
  info: GrocerInfo
  url: string
  matchedCount: number
  unmatched: readonly UnmatchedLine[]
  // Lines filled with a different product than the one priced
  substitutes?: readonly Substitute[]
  // What the sent items cost at the member's store, from grocers that report prices
  storeTotal?: number | null
  unpricedCount?: number
  // The member followed the link to the grocer
  onOpen?: () => void
}

// The store's total for what was sent, and the small-order fee if it falls under the minimum
const StoreTotal = ({
  info,
  total,
  unpricedCount,
}: {
  info: GrocerInfo
  total: number
  unpricedCount: number
}): ReactElement => {
  const shortfall = smallOrderShortfall(info.id, total)
  const unpriced =
    unpricedCount > 0
      ? `, plus ${unpricedCount} ${unpricedCount === 1 ? 'item' : 'items'} with no listed price`
      : ''
  return (
    <p className='text-sm text-text-muted'>
      At your store these come to about{' '}
      <span className='font-semibold text-text'>{formatMoney(total)}</span>
      {unpriced}.
      {shortfall &&
        ` ${info.name} adds a ${formatMoney(shortfall.fee)} fee under ` +
          `${formatMoney(shortfall.minimum)}, so add about ${formatMoney(shortfall.shortBy)} ` +
          `more in your cart to skip it.`}
    </p>
  )
}

// What a send did: a link to the grocer, and every line it couldn't take (never dropped quietly)
export const HandoffSummary = ({
  info,
  url,
  matchedCount,
  unmatched,
  substitutes = [],
  storeTotal,
  unpricedCount = 0,
  onOpen,
}: HandoffSummaryProps): ReactElement => (
  <div role='status' className='flex flex-col gap-3 rounded-lg border border-primary/40 p-3'>
    <p className='text-text'>
      {matchedCount} {matchedCount === 1 ? 'item' : 'items'} sent to {info.name}.
    </p>
    {typeof storeTotal === 'number' && (
      <StoreTotal info={info} total={storeTotal} unpricedCount={unpricedCount} />
    )}
    <a
      href={url}
      onClick={onOpen}
      target='_blank'
      rel='noopener noreferrer'
      className='self-start rounded-lg bg-primary px-4 py-2 font-medium text-on-primary hover:bg-primary/90'
    >
      {info.openLabel}
    </a>
    {substitutes.length > 0 && (
      <div>
        <p className='text-sm font-medium text-text'>
          {info.name} doesn&apos;t carry these, so your cart has a close match:
        </p>
        <ul className='mt-1 list-disc pl-5 text-sm text-text-muted'>
          {substitutes.map(({ key, name, product }) => (
            <li key={key}>
              {product} for {name}
            </li>
          ))}
        </ul>
      </div>
    )}
    {unmatched.length > 0 && (
      <div>
        <p className='text-sm font-medium text-text'>
          {info.name} couldn&apos;t match these. Add them yourself:
        </p>
        <ul className='mt-1 list-disc pl-5 text-sm text-text-muted'>
          {unmatched.map(({ key, name, display }) => (
            <li key={key}>
              {name}: {display}
            </li>
          ))}
        </ul>
      </div>
    )}
  </div>
)
