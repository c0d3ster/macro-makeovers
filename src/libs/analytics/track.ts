import { track as vercelTrack } from '@vercel/analytics'

import type { AnalyticsEvent, TrackArgs } from './funnelEvents'

import { toEventProperties } from './funnelEvents'

// Vercel drops events sent before <Analytics /> has mounted, which loses the ones a page sends as it
// loads, like 'visit'. This is the queue the package creates itself, and its script sends what is in it.
const ensureQueue = (): void => {
  if (window.va) return
  window.va = (...params): void => {
    window.vaq ??= []
    window.vaq.push(params)
  }
}

// Sends a custom event from the browser. Analytics must never break the page, so failures are
// swallowed. In development Vercel only logs the event to the console.
export const track = <E extends AnalyticsEvent>(
  event: E,
  ...[properties]: TrackArgs<E>
): void => {
  try {
    ensureQueue()
    vercelTrack(event, toEventProperties(properties))
  } catch {
    // Blocked by an extension or not loaded yet
  }
}
