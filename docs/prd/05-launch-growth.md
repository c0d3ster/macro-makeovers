# PRD 05: Launch and growth

**Plan:** Free. This PRD gets paying Fit members and gives them reasons to come back.

**Status:** Phase 1 in progress. Phase 2 not started. Phase 3 later.

| Phase | What | Status |
| --- | --- | --- |
| 1 | Launch and advertising | In progress. Email capture and most funnel events are built ([docs/analytics.md](../analytics.md)) |
| 2 | Recipe actions and favorites | Not started. Share and Print can ship before launch |
| 3 | Reviews | Later, once there is traffic |

## Problem

The site has recipes but no audience and no paying users. Features alone will not change that.

Visitors cannot tell which recipes actually work for other people, and members have no way to keep the recipes they like in one place. Recipe sites also gain search traffic and trust from ratings.

## Goal

Reach the first paying members with a message that is honest and specific, and learn which channel is worth more spend.

## Phase 1: Launch and advertising

**Status:** In progress.

### Positioning

Macro-friendly versions of foods people already love, with the macros shown, protein included, so people can eat well without giving up favorites. The "makeover vs traditional" comparison is the hook. The basket is free and shows what bundling recipes saves. Fit, the $5 plan, is targets built for your body, the planner, ordering ("Send to cart"), and the book. Studio ($20) comes later and is not part of launch.

### Launch gates (do not advertise before these)

1. **Met.** PRD 01 phase 1 shipped: sign-up, subscription, gated book.
2. **Open.** The free basket (PRD 02 phase 1) is live. Still needed: at least one Fit feature beyond the book (personal targets, the planner, or ordering).
3. At least 25 published recipes.
4. **Met.** Nutrition disclaimer, privacy policy, terms, and refund policy pages.
5. Analytics events for the funnel below.
6. Search basics: sitemap, OG images, structured data, 404 pages. Much of this exists.

### Pricing and offer

- Fit at 5 dollars a month to start. Studio at 20 dollars a month once PRD 04 ships. Stripe Tax is deferred.
- Free tier is generous on purpose, since recipes drive traffic and sharing.
- Consider a founding-member price for early subscribers, honored as long as they stay subscribed.

### Channels to test

| Channel                  | Why                                   | First test                                  |
| ------------------------ | ------------------------------------- | ------------------------------------------- |
| Short video (Reels, TikTok, Shorts) | Food and macro content spreads | 2 to 3 makeover clips per week, link in bio |
| Reddit and fitness communities | Macro-focused audience             | Value-first posts, follow each community's rules |
| Pinterest                | Recipe search intent, long lifespan   | Pin each recipe photo with the macros       |
| Email list               | Owned audience                        | Sign-up form on every recipe page and a weekly recipe |
| Search                   | Free over time                        | Recipe pages already have metadata          |
| Paid ads                 | Only after conversion is known        | Small budget on the best organic content    |

Do not spend on ads until organic conversion from visit to sign-up to paid is measured.

### Advertising and marketing

The plan is to take traffic that already goes to competitors, split it into target groups with their own message and landing page, and only scale the groups that convert. Competitors and their prices are in [`docs/meal-planning-market.md`](../meal-planning-market.md).

#### Where competitor traffic can be won

| Opening | What is happening | How we take it |
| --- | --- | --- |
| Mealime shut down (2026-10-21) | Albertsons closed Mealime and deleted every account, with no export. It claimed 7 million users. Eat This Much already runs a "switch from Mealime" page | A "Mealime alternative" page, search ads on Mealime terms, and posts where former users ask for replacements. The window closes as those users settle, so this test goes first |
| "Alternative" and "vs" searches | People search for "[app] alternative" and "[app] vs [app]" before switching | Honest comparison pages for the closest competitors (Eat This Much, MyFitnessPal's meal planner, Plan to Eat, Mealime). Facts from the market doc, dated and sourced |
| Competitor brand keywords | Google lets anyone bid on a competitor's name as a keyword, but not use it in ad text | A small, capped search test on competitor names. These clicks cost more because the brand owner wins on relevance, so measure cost per paid member before raising the cap |
| Dish searches | People search for "high protein chicken alfredo" and "healthy [dish]" on Google and Pinterest | One page per recipe already exists. Add the "makeover vs traditional" numbers to titles, descriptions, and pins |
| Communities | Macro, meal prep, and lifting communities on Reddit discuss the apps above by name | Reddit ads can target specific communities and keywords, which makes it the most precise way to reach a competitor's users. Organic posts follow each community's rules |

#### Target groups

| Group | Who | Using today | Pain | Hook | Channels | Landing page |
| --- | --- | --- | --- | --- | --- | --- |
| Displaced planners | Former Mealime users who want a week planned with a shopping list | Nothing yet, or a stopgap | Lost their saved recipes and plans | "Plan the week, send it to your cart." The free basket and Fit planner | Search, Reddit, comparison page | Mealime alternative page |
| Macro trackers | People logging food in MyFitnessPal, MacroFactor, or Cronometer | A tracker, no recipe source | Know their numbers, not what to cook | "Comfort food with the macros already worked out." Book numbers were checked against MyFitnessPal | Reddit, search, short video | `/recipes` with a goal preset set |
| Lifters on a recomp or bulk | Gym-goers chasing protein targets, some on RP or Carbon | A coach app or a spreadsheet | Hitting protein without eating plain chicken | Protein per serving, bulk builds, Fit targets from their own weight | Short video, Reddit, fitness creators | A bulk or recomp collection |
| Comfort-food dieters | People who quit diets because the food was sad | Pinterest boards, "healthy" recipe blogs | Diet food that tastes like diet food | The "makeover vs traditional" comparison | Pinterest, short video, search | The recipe page itself |
| Batch cookers on a budget | Meal preppers cooking once for the week | Recipe sites and a notes app | Cost and leftovers | Cost per serving and the pooled basket savings | Reddit, Pinterest, email | `/basket` with a starter bundle |
| AI makeover users (later) | Users of easyEats, Reci AI, and similar apps | One-tap AI swaps | Untested results | Rules from kitchen-tested recipes | Hold until PRD 04 ships | Studio page |

#### How targeting works per platform

- **Meta (Instagram, Facebook):** since 2026-01-15, Meta treats interests as suggestions and has retired many of them, so stacking interests to reach a competitor's users no longer works. The target group is set by the creative, one ad set per group, plus custom audiences (site visitors, the email list) and lookalikes built from paying members once there are enough.
- **Reddit:** target by community and keyword. Start with three to five communities per group.
- **Google Search:** competitor, "alternative", and dish keywords, each in its own campaign so cost per group stays readable.
- **Pinterest:** keyword and interest targeting on the pins that already do well organically.
- **Creators:** high-protein recipe and fitness creators whose audience matches one group. Pay per post or by affiliate link, with FTC disclosure.

#### Rules

- No competitor names in ad text. Comparison pages may name competitors, but only to state facts, each with a date and a source, and with no implied endorsement.
- No health or weight-loss outcome promises (see risks).
- Every ad and post links with UTM tags (`utm_source`, `utm_medium`, `utm_campaign`), and `utm_campaign` names the target group, so sign-ups and paid members can be read per group from the traffic source on `users` (see [docs/analytics.md](../analytics.md)).
- Set a cost ceiling per paid member before spending. At $5 a month with a three-month payback, that is about $15. Raise it only with churn data.
- Pause a group after its test budget is spent with no paid members, and move the budget to the group that converts.

Sources (checked 2026-11-25): [Mealime closing notice](https://www.mealime.com/closing), [Eat This Much switch page](https://www.eatthismuch.com/switch-from-mealime), [Google Ads trademark policy](https://support.google.com/adspolicy/answer/6118), [Meta targeting change, January 2026](https://advlaunch.us/blog/meta-detailed-targeting-removed-2026), [Reddit ad targeting](https://sproutsocial.com/insights/reddit-advertising/).

### Funnel and events

Visit, recipe view, sign-up, profile completed, plan created, upgrade prompt seen, checkout started, subscription active, subscription canceled. Use Vercel Analytics custom events or add a product analytics tool. Record the traffic source on sign-up.

Built with Vercel Analytics custom events. The event list, where each is sent, and how to read them are in [docs/analytics.md](../analytics.md).

### Success metrics

- Weekly visitors and sign-ups.
- Visit to sign-up and sign-up to paid conversion.
- Cost per paid member by channel and by target group.
- Monthly recurring revenue and churn.
- Break-even point: paid members needed to cover hosting, Supabase, OpenAI images, and Stripe fees. Compute this before spending on ads.

### Risks and open questions

- Health claims in ads. Stay with "macro-friendly" and avoid outcome promises.
- Photos are AI-generated placeholders. Decide whether to replace them with real photos before heavy promotion, since food ads depend on them. Disclose AI images where required.
- Time budget. One person cannot run every channel. Pick two to start.
- Does the owner have an existing audience to seed the launch?
- Trademark risk on comparison pages. Have the copy checked before they go live.
- Competitor search clicks can be expensive. Keep that test capped until cost per paid member is known.
- Supabase free tier. Free projects can pause after inactivity and limits change, so check current terms before ads send traffic. ISR keeps cached pages serving, and the paid plan is the fix.

### Tasks

1. Legal pages and disclaimer.
2. Email capture and a welcome email.
3. Funnel events and a simple dashboard.
4. Break-even model.
5. Content calendar for the first four weeks and two channel tests.
6. Founding-member offer, if chosen.
7. Mealime alternative page and the first search and Reddit test against it.
8. Comparison pages for the closest competitors, sourced from the market doc.
9. One landing page and one ad set per target group, with UTM campaigns named by group.
10. Cost ceiling per paid member, and a per-group report from `users` traffic source.
11. Creator shortlist per target group.

## Phases 2 and 3: Recipe actions, favorites, and reviews

**Status:** Not started. Phase 2 builds the recipe action row with Share, then adds favorites to it, since neither has a cold start. Share and Print have no dependencies and help launch traffic, so they can ship before launch. Reviews (phase 3) wait for traffic.

### Goal

Every recipe page has one action row where visitors share the recipe, and signed-in members favorite, rate, and review it. All of it is free. Share brings in new visitors. Favorites give members a reason to sign up and come back. Reviews help new visitors choose.

### Scope

**In**

- Recipe action row: one row under the recipe title and macro summary, with a compact copy after the method, since people decide to share or save when the photo hooks them and again after cooking. It holds Share and Print now, and the favorite heart and rating summary as those ship. A slot whose feature is not built yet renders nothing.
- Share: the native share sheet (`navigator.share`) where the browser has it, and copy link with a "Link copied" confirmation where it does not. It shares the page's canonical URL, and the draft URL on draft pages (`/recipes/drafts/[slug]`) so beta testers can pass drafts along. Link previews use the existing per-recipe share image (`recipes/[slug]/opengraph-image.tsx`).
- Print: a button that opens a small menu (a bottom sheet on phones) with two one-page PDFs, each with a QR code linking back to the recipe page so a printed copy leads back to the site. Both print the build currently selected on the page, and on draft pages the QR code points at the draft URL.
  - Recipe: the full recipe to cook from, at the selected servings. Menu hint: "Ingredients and steps to cook from."
  - Display card: a showcase page to set out with the dish, put on the fridge, or hand to someone curious, with the photo, intro, macros against the traditional version, and what's in it, but no steps. Menu hint: "The photo, macros, and what's in it, to show it off."
- Favorites: a heart on the recipe card and recipe page, a "Favorites" filter on `/recipes`, and a favorites list on the account page.
- Star rating (1 to 5) and optional text review per member per recipe, editable and deletable by the author.
- Rating summary on the recipe card and in the recipe action row, for example "★ 4.8 (12)", linking to the reviews section.
- Optional "made it" tag and a "what I changed" note, since this site is about adjusting recipes.
- Sort and filter by rating on the browse page.
- Owner moderation: hide or remove a review, and respond.
- Review structured data in page metadata for search.

**Out**

- Photo uploads. Later, and it needs storage and moderation decisions.
- Replies between members, voting on reviews.
- Anonymous reviews.
- Favorites for signed-out visitors. Tapping the heart signed out prompts sign-in.
- Public view counts. Low early numbers work against the page, and counting each view means a database write per visit. Views are tracked privately through the recipe view event ([docs/analytics.md](../analytics.md)).
- Public favorite counts, for now.
- Per-network share buttons (Facebook, X, Pinterest). The native share sheet covers them on phones.
- Printing several recipes at once. The full book download (PRD 01 phase 1, Fit) covers that.

### Requirements

Action row and share:

1. The action row is one component used on both the published and draft recipe pages, so later items drop into it without layout changes.
2. Share works signed out. On draft pages it shares the draft URL, which stays out of browse, search, and the sitemap as it does today.
3. If the share sheet is dismissed or `navigator.share` throws, do nothing. Fall back to copy link only when the API is missing.
4. Send a share funnel event with the method (native or copy) so shares show up next to the other funnel events.
5. Buttons have accessible labels and visible focus, and the row wraps cleanly on narrow phones.

Print:

1. Print is free and works signed out. It covers one recipe, so it does not compete with the Fit book download.
2. The PDF is generated on the server from a route such as `/recipes/[slug]/pdf?build=&servings=`, with `@react-pdf/renderer` and a QR code from the `qrcode` package, so it works on Vercel without a headless browser. The book build's Playwright and pandoc pipeline stays a local script. Responses are cached per recipe, build, and servings, and revalidated by the recipe's tag when it changes.
3. Letter size, one page, styled like the recipe page in the light theme on a white page (cards keep the cream surface color). Reference: [recipe-print-example.png](./images/recipe-print-example.png).
   - Header: the cream site header with the Macro Makeovers logo (`public/logo.png`) and name, and the site domain on the right. The logo stays at a fixed size through every fitting step.
   - Hero: title and summary, calories per serving and servings, and the tinted macro cards (percent, label, grams) in C/F/P order. On the right, the course and total time, the cost, difficulty, and heat line, and the recipe photo.
   - Body: the ingredients card for the chosen build and servings, beside the steps grouped by prep and cook with their times.
   - Bottom band: the QR code with "Scan for the full recipe" under it, and the notes beside it as labeled cards in up to three columns.
   - Fine print: the short URL and the nutrition disclaimer on one line at the bottom.
   - Off the PDF: the basket, the nutrition table, the makeover vs traditional comparison, and the nutrition analysis note (it repeats the macro cards).
4. Fit one page by trying denser layouts in order and measuring each (render, check the page count). The photo and as many notes as possible always make it, and type never drops below a readable floor, since the page gets read at arm's length while cooking:
   1. Default layout: two columns (ingredients beside steps), steps and ingredients at 11 pt.
   2. Tighter spacing and margins.
   3. Smaller type down to the floor: steps and ingredients at 10 pt, notes at 9 pt. The photo shrinks too, to no less than about 2 inches wide.
   4. Drop notes from the bottom, whole notes only (never cut mid-note). The photo stays.
   5. Only if the ingredients and steps alone do not fit at the floor, run to a second page rather than cutting content.
   Notes print in the order the recipe page shows them, skipping the nutrition analysis note. Check every published recipe in a test so a long one does not silently overflow, and report which step each recipe needed.
5. The QR code encodes the canonical URL with UTM tags (for example `utm_source=print`) so scans show up in the funnel. Use a medium error-correction level and print it at least 1 inch square so phones read it from paper.
6. The download is named after the recipe slug, for example `buffalo-chicken-dip.pdf` and `buffalo-chicken-dip-card.pdf`. Send a print funnel event with the layout when either option is used.

Display card:

1. Same route and pipeline as the recipe PDF, selected with `?layout=card`, cached the same way. The QR code adds `utm_content=card` so scans of each layout can be told apart. Reference: [display-card-example.png](./images/display-card-example.png).
2. Layout, top to bottom: the logo and name with course and spice chips; a wide photo; the title and summary; a "Per serving" row of four cards (calories, then carbs, fat, and protein in C/F/P order, each fat, carb, and protein card topped with its macro color), each showing "vs." the traditional value from the recipe's comparison row, with the largest drop called out (for example "60% less"); a one-line summary of any other listed build; "What's in it" in up to three columns; and the QR code with "Scan for the recipe", the short URL, and the nutrition disclaimer.
3. "What's in it" is generated from the recipe's own ingredient lines, with no extra data to enter. A pure function in `src/libs/recipes` (for example `summarizeIngredients(recipe, buildKey)`) turns them into short groups of plain names:
   - Uses only the lines for the selected build, reusing the existing build scoping (`onlyBuilds`, `skipBuilds`).
   - Headings are the recipe's ingredient groups with any parenthetical dropped ("Salad (makes 4)" becomes "Salad"). Lines without a group go under "Ingredients". Spice and seasoning groups fold into one "Spices: chili powder, cumin, smoked paprika and more" line in the last group. More than three groups keeps the first two and merges the rest under "Plus".
   - Each line becomes a plain name: strip the leading quantity (reusing the scaling parser's quantity pattern, which already leaves "2%" and "93/7" alone), units, sizes, and packaging; strip lead-ins like "juice of", "splash of", and "handful"; strip leading prep words (grated, minced, diced, chopped); then cut at the first comma, parenthesis, colon, " for ", " or ", or " to taste". "Spice mix:" lists and "+" combinations split into separate names. Markdown and "Optional:" are removed.
   - Skips staples and back-references: salt, pepper, water and ice, baking soda, pasta water, cooking spray, and lines that point at another part of the recipe ("the finished sauce").
   - Names are deduplicated within a group, and anything still over about 32 characters is dropped as a parse miss.
   - At most five lines per group: items past the fourth combine into one line of up to three names ("Garlic, ginger and onion"), then "and more".
   The display card option shows for every recipe. Tests cover the tricky cases ("2% cottage cheese", "93/7 ground turkey", "juice of 1/2 lemon", "Spice mix:" lists, build-only lines) and snapshot the output for every seed recipe, so a parser change shows up as a readable diff.
4. No comparison row means the cards show the recipe's own numbers without "vs." lines.
5. Fitting is simpler than the recipe PDF, since there are no steps or notes: if "What's in it" runs long, the photo gets shorter (to no less than about 2.25 inches tall), then the groups wrap to a second row. Check every published recipe in the fit test.

Favorites and reviews:

1. Signed-in only. One review per member per recipe.
2. Favorites are private to the member (RLS on user id). Favoriting works the same for every recipe, free and paid members alike.
3. Basic abuse controls: rate limit, length limits, a profanity or link filter, and a report button.
4. New reviews publish immediately, and the owner can hide them after the fact. Revisit if abuse appears.
5. Aggregate rating is stored or cached per recipe, not recomputed on every render. Pages stay statically cacheable, so revalidate by tag when a review changes.
6. Do not show ratings until a recipe has at least a few, to avoid a single 5 star review looking like proof. Recommend a minimum of 3.
7. Include review structured data only when the data is real and complies with search engine guidelines.

### Data

- `recipe_favorites(user_id, recipe_id, created_at)` with a primary key on `(user_id, recipe_id)`.
- `recipe_reviews(id, recipe_id, user_id, rating, body, made_it, changes, status, created_at)` with a unique constraint on `(recipe_id, user_id)`. `recipes.rating_avg` and `recipes.rating_count` for the summary.

### Success metrics

- Share of active members with at least one favorite.
- Sign-ups that start from a favorite tap.
- Share of active members who leave a review.
- Reviews per published recipe.
- Share of reviews hidden for abuse.

### Risks and open questions

- Cold start. With few members, most recipes will show no reviews. Favorites do not have this problem, so ship them first. Consider asking for ratings in a post-cooking email or prompt.
- Moderation time. Keep the owner flow to a single list with hide and delete.
- Whether favorite counts are ever shown publicly. Decided no for now; revisit with traffic.

### Phase 2 tasks

1. Recipe action row with Share: the row component on the published and draft recipe pages (top and after the method), native share with copy-link fallback, the share funnel event, and tests.
2. Print to PDF: the PDF route with `@react-pdf/renderer`, the one-page layout, the QR code with UTM tags, caching and tag revalidation, the Print button and its two-option menu in the action row, the print funnel event, and the stepped fitting order (spacing, type and photo down to the floor, then dropping notes), the QR and notes band, and a test that every published recipe fits one page or falls back as described.
3. Display card: the `summarizeIngredients` function with its tests and seed snapshots, the `?layout=card` PDF layout, and the card in the fit test.
4. Favorites data: `recipe_favorites` migration with RLS, repository methods, and GraphQL query and mutations to list, add, and remove a favorite.
5. Favorite heart: the heart in the action row and on recipe cards, optimistic toggle, and a sign-in prompt when signed out.
6. Favorites browse filter on `/recipes` and the favorites list on the account page.

### Phase 3 tasks

1. Reviews: migration, model, GraphQL types, and mutations.
2. Review form and list on the recipe page.
3. Aggregate rating in the action row and on recipe cards (hidden under 3 ratings), browse sort and filter.
4. Owner moderation view.
5. Structured data and abuse controls.
