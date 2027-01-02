# Analytics and the email list

Launch gate 5 in [PRD 05 phase 1](prd/05-launch-growth.md): measure the funnel before spending on ads.

## Where to look

Vercel dashboard, project `macro-makeovers`, **Analytics** tab.

- **Visitors and page views** are automatic (`<Analytics />` in `src/app/layout.tsx`). Views per
  recipe are in the **Pages** panel, so there is no event for them. Query strings are not split
  out there, which is why goals and builds have events.
- **Events** panel, at the bottom of the Analytics tab, lists the custom events below. Click an
  event to break it down by property, such as `basket_add` by `slug` or `sign_up` by `source`.
- The **Referrers** panel compares channels for visits. The **UTM Parameters** panel needs the Web
  Analytics Plus add-on, so use the `visit` event's `source`, `medium` and `campaign` instead.
  Sign-ups by channel come from the `users` table, below.
- The Vercel team is on Pro (since December 2026), which records custom events with up to 32
  properties each and keeps 12 months of data. Page views and custom events are billed per event.
- From a terminal: `vercel metrics vercel.analytics.event.count -p macro-makeovers --since 7d --group-by eventName`.
- In local development events are logged to the browser console, not sent.

## Events

All names live in `src/libs/analytics/funnelEvents.ts`. Send them with the typed helpers:

```ts
import { track } from '@/libs/analytics' // browser
import { trackServer } from '@/libs/analytics/trackServer' // route handler, webhook

track('goal_view', { goal })
await trackServer('sign_up', { method: 'google' }, { request })
```

`trackServer` stays out of the barrel so client bundles never load the server SDK.

### Funnel (PRD 05 phase 1)

| Event | Properties | Sent from |
| --- | --- | --- |
| `visit` | `source`, `medium`, `campaign`, `path` | `VisitTracker` in the root layout, once per browser session |
| `sign_up` | `method` (`email` or `google`), `source`, `medium`, `campaign` | `AuthForm` for email, `/auth/callback` for Google |
| `profile_completed` | none | Not wired yet: the profile has no editable details until PRD 03 phase 1 |
| `plan_created` | `recipes` | Not wired yet: the meal planner (PRD 03 phase 3) |
| `upgrade_prompt_seen` | `feature` | "Send to cart" on the basket (`send_to_cart`), for visitors without the plan. Add one wherever a paid gate shows. |
| `checkout_started` | none | `SubscribeButton`, once Stripe returns the checkout link |
| `subscription_active` | none | Stripe webhook (`BillingService`), on a first payment or a return after canceling |
| `subscription_canceled` | none | Stripe webhook, when the cancel is asked for, not when the month runs out |

The subscription events go out with the welcome and cancellation emails, so a retried webhook
counts once. They come from Stripe's server, so they have no visitor, country or referrer. For paid
members by channel:

```sql
select u.signup_source, count(*) from public.subscriptions s
join public.users u on u.id = s.user_id
where s.source = 'stripe' and s.status = 'active' group by 1 order by 2 desc;
```

### Actions

| Event | Properties | Sent from |
| --- | --- | --- |
| `basket_add` | `slug`, `build`, `placement` (`recipe_page`, `card` or `suggestion`) | `AddToBasketButton`, and "Add it" on the basket |
| `basket_remove` | `slug`, `placement` (`recipe_page`, `card` or `basket`) | `AddToBasketButton`, and the basket's recipe list |
| `bundle_add` | `slugs` (comma-joined) | `AddBundleButton` on the home page |
| `email_subscribe` | `path` | `EmailSignup` form, and `AuthForm` when the Weekly Makeover box is checked |
| `email_confirmed` | none | `/subscribe/confirm` page |
| `goal_view` | `goal` | `FilterBar`, when the list is shown for a goal, from a home card, the picker or a link |
| `build_select` | `slug`, `build` | Switching builds on a recipe page |
| `list_copy` | `items` | "Copy list" on the basket |
| `cart_sent` | `grocer`, `matched`, `unmatched` | "Send to cart", once the grocer has the basket |
| `cart_send_failed` | `grocer`, `code` | "Send to cart", when sending fails |
| `grocer_open` | `grocer` | The link to the grocer after sending |
| `makeover_request` | none | The makeover idea form, once sent |

## Traffic source

`VisitTracker` reads UTM tags (or, without them, an outside referrer) and keeps them in the
`mm_traffic_source` cookie for 30 days. A new tagged link or referrer replaces it; a direct visit
keeps it, so a sign-up a few visits later still credits the channel.

At sign-up the source is stored on `users` (`signup_source`, `signup_medium`,
`signup_campaign`, `signup_referrer`, `signup_landing_path`):

- Email sign-ups pass it as user metadata, and `handle_new_user` copies it onto the row.
- Google sign-ups have no metadata, so `/auth/callback` fills the row from the cookie.

Tag every link you post, for example
`https://macromakeovers.com/recipes/smash-burgers?utm_source=reddit&utm_medium=social&utm_campaign=launch`.
Conversion by channel:

```sql
select signup_source, signup_medium, count(*) from public.users
where signup_source is not null group by 1, 2 order by 3 desc;
```

## Email list (The Weekly Makeover)

- Form: `EmailSignup` on every recipe page and the home page. Writes go through the
  `subscribeToEmails` GraphQL mutation.
- Double opt-in: a new address is `pending` and gets a confirmation link
  (`/subscribe/confirm?token=`). Confirming sends the welcome email from
  `hello@macromakeovers.com` through Resend.
- The sign-up form has a Weekly Makeover box above "Continue with Google", checked by default.
  Confirming an email account adds the address as `confirmed` (the `handle_weekly_makeover_signup`
  trigger), with no second confirmation or welcome email. A new Google account joins in
  `/auth/callback` unless the box was unchecked (`weekly_makeover=0` on the callback), including
  accounts made from the sign-in form, since Google has one button for both. Someone who
  unsubscribed before stays off.
- Every list email carries an unsubscribe link (`/unsubscribe?token=`) and a
  `List-Unsubscribe` header.
- Both links act in the browser, not on the GET, so mail scanners that prefetch links cannot
  confirm or unsubscribe anyone.
- The answer to the form is the same whether or not an address is on the list. A pending
  address gets at most one confirmation every 5 minutes, and a hidden honeypot field catches
  simple bots.
- `public.email_subscribers` has RLS on and no policies, so only the server reads it.

## Scheduled recipes and the weekly email

- In the editor, a draft's **Publish** opens a calendar with the other scheduled recipes on it and
  picks the day it goes live (`recipes.publish_on`, US Eastern). It starts on the next Monday with
  no recipe in its week, so drafts line up one a week. **Publish now** skips the schedule.
- A scheduled recipe opens at its normal link (`/recipes/<slug>`) right away, marked as an early
  look and kept out of search engines. Paid members and the owner also see it in the recipe grid,
  tag pages and search for the 7 days before it goes live (`EARLY_ACCESS_DAYS`).
- `vercel.json` runs two jobs a day, in UTC. `/api/cron/publish-recipes` (11:00, 6 or 7am Eastern)
  publishes what is due. `/api/cron/weekly-makeover` (14:00, 9 or 10am Eastern) publishes anything
  missed, then sends the email.
- Monday's email has every recipe published since the last one, scheduled or not. With nothing new,
  no email goes out that week.
- A failed or unfinished send picks up the next day with whoever is left
  (`newsletter_deliveries`). If Monday's job never ran, Tuesday's sends it.
- Both jobs need `CRON_SECRET`, and the email needs `RESEND_API_KEY`.
