import gql from 'graphql-tag'

import {
  useGroceryHandoffOptionsQuery,
  useGroceryQuoteLazyQuery,
  useGroceryStoresLazyQuery,
  useSendBasketToGrocerMutation,
} from '@/graphql/generated/graphql'

export const GROCERY_HANDOFF_OPTIONS = gql`
  query GroceryHandoffOptions {
    groceryHandoffOptions {
      enabled
      signedIn
      hasPaidAccess
      grocers {
        grocer
        connected
      }
      remembered {
        grocer
        storeId
        storeName
        zip
      }
      defaultGrocer
      disclosure
    }
  }
`

export const GROCERY_STORES = gql`
  query GroceryStores($zip: String!) {
    groceryStores(zip: $zip) {
      defaultGrocer
      krogerStores {
        id
        name
        address
      }
    }
  }
`

export const GROCERY_QUOTE = gql`
  query GroceryQuote($input: SendBasketInput!) {
    groceryQuote(input: $input) {
      total
      unpricedCount
      unmatched {
        key
        name
        display
      }
    }
  }
`

export const SEND_BASKET_TO_GROCER = gql`
  mutation SendBasketToGrocer($input: SendBasketInput!) {
    sendBasketToGrocer(input: $input) {
      grocer
      url
      matchedCount
      unmatched {
        key
        name
        display
      }
      substitutes {
        key
        name
        product
      }
      storeTotal
      unpricedCount
    }
  }
`

// Hooks for the basket's grocer picker
export const useGroceryHandoffOptions = () => useGroceryHandoffOptionsQuery()
export const useGroceryStores = () => useGroceryStoresLazyQuery()
// The store's own prices before sending, fetched fresh each time the review step opens
export const useGroceryQuote = () => useGroceryQuoteLazyQuery({ fetchPolicy: 'network-only' })
export const useSendBasketToGrocer = () => useSendBasketToGrocerMutation()
