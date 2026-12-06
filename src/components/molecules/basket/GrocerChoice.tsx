import type { ReactElement } from 'react'

import type { GrocerInfo } from '@/libs/grocery'

import { formatMoney } from '@/libs/basket'

type GrocerChoiceProps = {
  info: GrocerInfo
  checked: boolean
  onSelect: () => void
  // What the basket should cost there before fees. Left out for grocers priced at the store in
  // the next step (Kroger).
  estimate?: number
  // Items still to buy that this grocer can't add to its cart
  missing: readonly string[]
}

// One grocer in the picker: its estimate, what checkout costs beyond it, and anything it can't add
export const GrocerChoice = ({
  info: { id, name, summary, feeNote, priceNote },
  checked,
  onSelect,
  estimate,
  missing,
}: GrocerChoiceProps): ReactElement => (
  <label
    className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors ${
      checked ? 'border-primary bg-primary/5' : 'border-text-muted/30 hover:border-primary/60'
    }`}
  >
    <input
      type='radio'
      name='grocer'
      value={id}
      checked={checked}
      onChange={onSelect}
      className='mt-1 accent-primary'
    />
    <span className='flex min-w-0 flex-1 flex-col gap-1'>
      <span className='flex items-baseline justify-between gap-3'>
        <span className='font-medium text-text'>{name}</span>
        <span className='text-sm text-text tabular-nums'>
          {estimate === undefined ? (
            'priced at your store'
          ) : (
            <>
              about <span className='font-semibold'>{formatMoney(estimate)}</span>
            </>
          )}
        </span>
      </span>
      <span className='text-sm text-text-muted'>{summary}</span>
      <span className='text-sm text-text-muted'>{feeNote}</span>
      {priceNote && <span className='text-sm font-medium text-text'>{priceNote}</span>}
      {missing.length > 0 && (
        <span className='text-sm font-medium text-yellow-400'>
          Can&apos;t add {missing.length === 1 ? '1 item' : `${missing.length} items`}:{' '}
          {missing.join(', ')}
        </span>
      )}
    </span>
  </label>
)
