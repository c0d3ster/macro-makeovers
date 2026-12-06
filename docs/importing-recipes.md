# Importing recipes

Every recipe enters the database through one function, `importRecipe`
(`src/libs/recipes`). It validates the recipe against the shared Zod schema
(`src/validations/RecipeImportValidation.ts`), then upserts it by slug in one
Drizzle transaction (`RecipeRepository`). Either every table is written or none is.

- A new slug lands as a **draft**.
- An existing slug is **never overwritten silently**. The import returns a
  field-level diff, and you confirm with `--overwrite` (CLI) or the Overwrite
  button (admin page).
- An overwrite keeps the recipe's current status, so re-importing a published
  recipe does not take it offline.
- Before publishing, the owner can test a draft on `/basket` and in Send to cart, where it shows
  as "(draft)".
- A draft can be sent out for testing with "Copy draft link" in the editor. The link
  (`/recipes/drafts/<slug>`) shows the saved draft to anyone who has it, without signing in.
  Nothing on the site lists or links to it, and search engines are told to skip it. Once the
  recipe is published, the link goes to its public page. Drafts opened this way have no Add to
  basket.
- Every import writes a row to `recipe_revisions` in the same shape as the
  import JSON, so any revision can be re-imported.
- Unknown tags are created as `attribute` tags.

## Ways in

| Where                    | Use it for                                                  |
| ------------------------ | ----------------------------------------------------------- |
| `importRecipe` (GraphQL) | The write path for the admin page and the Claude connector  |
| `/admin/import`          | Paste the JSON an agent produced (owner only), calls it     |
| `/api/mcp`               | Claude connector: validate and import from a chat, calls it |
| `pnpm recipe:import`     | Files on disk, including the 16 seed recipes                |

The mutation takes the recipe as JSON, plus `overwrite` and `dryRun`, and returns a
status, any field issues, and the field-level changes. Only the site owner can call it.
The CLI uses the same `importRecipe` library function and Drizzle store directly, because it
runs outside the web app. The Drizzle connection is the database owner's and bypasses RLS, so
the mutation checks the caller first.

## Reading recipes

Writes go through GraphQL mutations (`importRecipe`, `setRecipeStatus`). Server components
read the other way: they call `RecipeService` directly, which uses `RecipeRepository` (Drizzle),
so there is no query layer between a page and the data. The recipe pages stay buildable ahead
of time because nothing needs a running server.

| Loader                                   | Who        | Returns                             |
| ---------------------------------------- | ---------- | ----------------------------------- |
| `loadRecipeBrowse`, `loadRecipe`         | Anyone     | Published recipes only              |
| `loadAdminRecipes`, `loadEditableRecipe` | Owner only | Drafts too, and the editor's recipe |

Drizzle connects as the database owner and bypasses row-level security, so "published only" is
written into the repository's public queries, and the admin loaders check the owner before
reading drafts. The RLS policies stay on the tables as a second line of defense for anything
that reaches them through the Supabase API.

## Importing from Claude (MCP connector)

`/api/mcp` is a remote MCP server with six tools: `get_recipe_schema`, `get_recipe` (a saved
recipe in import shape, by slug), `validate_recipe` (dry run, writes nothing), `import_recipe`,
`list_basket_items` (the basket price book), and `save_basket_items` (add or reprice items).
Each call runs the matching GraphQL operation in-process: `recipeForImport` for `get_recipe`,
`basketItems` and `saveBasketItems` for the basket tools, `importRecipe` for the rest. Supabase Auth is the OAuth server, and the route accepts only tokens that
Supabase issued through it to the site owner.

One-time setup:

1. Supabase dashboard, Authentication, OAuth Server: turn it on, set the Authorization Path
   to `/oauth/consent`, and turn on dynamic client registration. The Site URL under URL
   Configuration must be the public site URL.
2. Use asymmetric JWT signing keys (Authentication, JWT Keys), which the OAuth server
   recommends and the route verifies locally.
3. Set `NEXT_PUBLIC_APP_URL` to the public site URL. The connector URL and the OAuth
   metadata are built from it.
4. In Claude, Customize, Connectors, Add custom connector: URL `https://<site>/api/mcp`,
   authentication "Sign in now", and register the OAuth client automatically.
5. Approve the connection on `/oauth/consent`. The page only approves return addresses
   listed in `src/libs/mcp/allowedClients.ts`. If it refuses Claude, it shows the address
   it saw, and that origin belongs on the list.

Approving gives the app a Supabase token for the owner, so treat the connection like a
signed-in session. Remove the connector in Claude and revoke the client in the Supabase
dashboard to cut it off.

## Seed recipes

The 16 seed recipes (14 dishes and 2 sauces) live in `content/recipes/*.json` and are already in the database. The database
is the source of truth, so new and edited recipes go through the admin or the Claude connector,
not a markdown file. The seed files, with `content/basket/items.json`, are a frozen snapshot for
tests and fresh local databases. They are not kept in step with the hosted database, so don't
edit them to mirror a change made there.

On a fresh database, run `pnpm basket:sync --apply` first: it saves the price book in
`content/basket/items.json`, which the seeds' basket lines point at, and skips recipes it
cannot find yet.

```bash
pnpm recipe:import content/recipes --dry-run   # validate and diff, write nothing
pnpm recipe:import content/recipes             # import (new slugs only)
pnpm recipe:import content/recipes --overwrite # replace recipes that already exist
```

Recipes added on the live site only exist in the hosted database. To copy them into dev, export
them from prod and import the files. Drafts and published recipes land in separate folders, so
drafts stay drafts:

```bash
pnpm recipe:export:prod                                   # every recipe, or name slugs
pnpm recipe:import exports/recipes/published --overwrite --publish
pnpm recipe:import exports/recipes/draft --overwrite
```

The basket items those recipes use have to be in dev first, and photos don't come along.

Not every part of the original book maps onto a field. Toppings and option tables are kept whole as
`levers` notes, and per-batch and per-slider nutrition rows
are skipped because they derive from the per-serving rows.

For the Claude web project, paste [claude-project-knowledge.md](./claude-project-knowledge.md)
into the project's knowledge. It holds the rules and an example recipe.

## Photos

An import never creates a photo. Photos are uploaded or generated in the recipe editor, before
or after the first save, using the title and summary on screen with OpenAI's image API. You can
add notes and a reference photo, or use the current photo as the reference to refine it. Each
upload or attempt goes to Cloudflare R2 as `recipes/<slug>-<timestamp>.jpg`, and only the one you
pick is saved to `image_url`, with `image_is_placeholder` set. Uploads are shrunk in the browser to
2048px on the long edge first. Attempts you don't pick stay in the bucket. A reference photo is passed
through to OpenAI and not stored. Generating needs `OPENAI_API_KEY`, `R2_ACCOUNT_ID`,
`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, and `R2_PUBLIC_URL`, and the editor says
which are missing. The book uses `image_url`, falling back to `recipes/<slug>.jpg`. The seed
photos were uploaded once, and `pnpm photos:backfill` (`:prod` for hosted) points each seed
recipe's empty `image_url` at its photo, skipping seeds with no photo in R2.

## The printable book

The book is built from the published recipes in the database, so a recipe added through the API
appears in it with its photo.

- Recipes and the quick reference table are generated (`src/libs/recipes/bookMarkdown.ts`).
- The intro is `content/book/intro.md`. The reading guide, shopping and nutrition sections, and
  the about text come from `content/guides`, the same files the site shows under `/guides` and
  `/about`.
- `content/book/order.json` lists recipe slugs in book order. Recipes not listed follow, A to Z.
  Variants take a letter after their base (10, 10a).
- Each photo is the one picked in the editor (`image_url`), else `recipes/<slug>.jpg` in R2. A
  recipe whose photo cannot be fetched prints without one, and without `R2_PUBLIC_URL` the book
  has no photos.

```bash
pnpm book:pdf                            # build/macro-makeovers.pdf from the local database
pnpm book:pdf:prod                       # same, from the hosted database
pnpm book:pdf --from content/recipes     # from the recipe JSON files, no database
pnpm book:md:db                          # only the markdown, build/recipes-from-db.md
```

It needs `pandoc` on the PATH and Playwright's Chromium (`pnpm exec playwright install chromium`).
Set `CHROMIUM_PATH` to use a browser you already have.

### Automatic rebuild

`.github/workflows/book.yml` builds the PDF and uploads it to the rolling `recipe-book` GitHub
Release. It runs on a push to `main` that touches `docs/**` or `content/**`, on manual dispatch,
and on `repository_dispatch` (`recipe-book-rebuild`), which the app fires when a published recipe
changes. A burst of edits cancels down to one build.

Setup:

- GitHub secret `DATABASE_URL` (the hosted database connection string, a read-only role if you
  can) and variable `R2_PUBLIC_URL`.
- Vercel env vars `GITHUB_REPO` (`owner/name`) and `GITHUB_DISPATCH_TOKEN`, a fine-grained token
  for this one repository with only Contents: Read and write. Without them publishing works and
  logs a skipped rebuild.
- GitHub secrets `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY`, plus the
  variable `R2_BOOK_BUCKET`. The workflow uploads the PDF to that private bucket, and paid members
  download it from their account through a short-lived signed link. The book is never public.

## Recipe JSON

See the schema in `src/validations/RecipeImportValidation.ts`. Only `raw` is
required on an ingredient. `durationMinutes` on a step is optional and may be a
fraction (`0.25` is 15 seconds).

## Builds

A build is a version of a recipe that shares its method: Turkey Taco Grillers as grillers, a rice
bowl, or with beef. Builds are the rows of the nutrition table, in `builds`, and `nutrition` holds
only the traditional comparison rows. Older JSON with makeover rows in `nutrition` still imports,
with keys made from the labels.

- Each build has a `key` (made from the `label` when missing), a `label`, and its own macros. One
  build is `isDefault`, the first when none is set. `listed: false` marks a part like "Filling
  only" that can be picked on the page but never leads a card, and the default must be listed.
- A `swap` like `{ "turkey": "beef" }` trades the recipe tag and the matching word in the title
  and summary, and `title` is there only when the swapped wording is not right. The old tag has
  to be a recipe tag and the new one cannot already be one. A build can also set its `note`,
  `costTier`, `difficulty`, `prepMinutes`, `cookMinutes`, and `course`. The default build
  normally sets nothing beyond its macros.
- Ingredients, steps, notes, and components set `onlyBuilds` or `skipBuilds` (never both) to a
  list of build keys to scope them to some builds. Every build needs at least one ingredient and
  one step.
- The recipe page switches builds from the nutrition table and keeps the choice in `?build=key`.
  The grid shows each recipe's best build for the active filters and goal.
- Saves match builds by key, so a build keeps its photo across edits. Renaming a key in the
  editor updates the lines that point at it. Builds are designed in
  [`builds.md`](./builds.md).

## Courses and components

`course` says what a dish is on a menu: `breakfast`, `appetizer`, `main` (the default), `side`, or
`sauce`. A build can set its own `course`, so a Greek salad can be a side with a chicken build
that is a main.

- The main grid, filters, goal matching, and the home page's featured recipes show breakfasts,
  appetizers, and mains. Sides and sauces show as compact cards in a Sides and sauces section on
  the home page and the unfiltered recipe list. A recipe shows at most once per section, led by
  its best build for that section's courses.
- `components` lists the sides and sauces a recipe uses, by slug. Each shows inline in the
  recipe's ingredients as a row that opens to the component's ingredients and steps, scaled with
  the recipe's servings stepper, with a link to its own page. The component's page lists the
  published recipes that use it.
- `servingSize` ("1/2 cup") and `makes` ("2.5 cups") are optional on any recipe. The page then
  reads "40 cals per 1/2 cup" and "5 servings · 2.5 cups", and the book adds them to the servings
  line. A side or sauce page links back to the Sides and sauces section and lists the recipes
  that use it under its macros.
- A component link can set `amount` ("1/2 cup per bowl"), `servingsPerServing` (component servings
  in one serving of the recipe, for the calories it adds), `build` (the component build to show),
  `note`, and `onlyBuilds` or `skipBuilds`. One component can be listed twice for different builds
  when they use different amounts, like the corn pico on the taco grillers and the rice bowl.
- A build's macros still include its components. The component's own build holds its macros per
  serving, for its page and card.
- Components are one level deep: a component cannot use components, and a recipe others use cannot
  take any. A component has to exist first, and `pnpm recipe:import` imports them ahead of the
  recipes that use them. A recipe still in use cannot be deleted.
- In the book, a component prints inside each recipe that uses it, under its own heading in the
  ingredients and the method. A side or sauce no published recipe uses prints on its own.

## Basket lines

`basketLines` is what one batch buys from the basket price book, by item key, in each item's
unit: `{ "chicken_breast": 1.5, "garlic": 4, "cumin": 2 }`. Spices and pantry staples count, and
a dish includes the lines of the sides and sauces it uses. A recipe without lines has no "Add to
basket". A build that shops differently sets its own `basketLines`, changes to the recipe's: a new
amount, a new item, or `0` to drop a line. A build without them shops like the recipe.

- Every key has to be in the price book. `list_basket_items` shows it, and `save_basket_items`
  adds items (the lowest price found, `isEstimate` for a looked-up price). Run it with `dryRun`
  first: it lists every recipe and build whose cost moves.
- Cost per serving is prorated by what the recipe uses, from the smallest pack that covers it, and
  is worked out from the lines, never stored. `validate_recipe` and `import_recipe` return
  `basketPrices` per build, and a warning when a listed build lands in a different `$` tier than
  its `costTier` says. The tier stays a judgment call, so the warning never blocks an import.
- Quantities are stored to four decimal places.
- Each item also says how grocers stock it, under `grocers` by grocer (`walmart`, `kroger`):
  - `productId`: Walmart's is the number at the end of its walmart.com/ip URL, and Walmart takes
    only items with one, so a basket buying an item without it can't go to Walmart. Map every
    item Walmart sells. Kroger's is the 13 digit UPC, which pins the product in place of a search.
  - `sizeProductIds`: ids for larger sizes, by pack label.
  - `packQuantity`: when the grocer's product holds a different amount than `pack`, like 4 for
    a 4-count bag of an item priced by the 6-count, or 3 for a 3 lb tray. The cart buys enough
    to cover what the recipes use.
  - `substitute`: the grocer's product name when it's a different product from the one priced.
    The member sees it after sending.
  - `searchTerm`: what to search that grocer for, over the item's own `searchTerm`.

  Saving an item without `grocers` keeps its grocer entries.
- The editor's Publish button flags missing basket lines, a missing recipe photo, builds without
  their own photo, and items with no Walmart id, and asks before publishing past them. A recipe
  published without basket lines has no Add to basket.
- The admin editor has a Basket section for the lines, each build's changes, and live cost per
  serving.

`pnpm basket:sync` writes the seed price book and the seed recipes' lines to a local database's
recipes that already exist, without re-importing them. `--lines <file>` adds
lines for recipes that live only in the database, like `content/basket/backfill-2026-11-16.json`.
It is a dry run that prints each change and each build's cost per serving until `--apply`.
There is no `:prod` version: hosted prices and lines change through the connector or the admin.

## Variants

A variant is a full recipe with its own directions, ingredients, nutrition, and
`costTier`, linked to the recipe it riffs on with `variantOf` (the base recipe's
slug). Use one only when the method changes. A swapped ingredient or a different
serving format is a build. The sausage hash brown bake is a variant. Flank steak bulgogi is one today and
becomes a build once its macros are confirmed.

- In the book, a number with a letter is a variant of the numbered recipe above it: `10a`
  Southwest Sausage Hash Brown Bake varies `10` Cheesy Hash Brown Bacon Bake. The book build
  assigns the numbers, so there is nothing to maintain.
- The base has to exist before its variant. `pnpm recipe:import` imports bases
  first, and a variant whose base is missing fails with a clear message.
- Variants are one level deep: a variant cannot be a base, and a recipe that
  has variants cannot become one.
- A family's price range is computed from the base and its variants when it is
  shown, so it cannot go stale. The tier bands are in
  `content/guides/reading-recipes.md`.

## Importing into the hosted project

`pnpm recipe:import:prod` takes the same arguments as `pnpm recipe:import` but
loads `.env.production` and `.env.production.local` instead of `.env` and
`.env.local`.

- `.env.local` and `.env.production.local` (both gitignored) can set `DATABASE_URL`.
  The local default in `.env` points at the Docker stack.
- For the hosted project, put the **direct** connection string from the Supabase
  dashboard (Connect, port 5432, not the transaction pooler) in
  `.env.production.local`. It carries the database password, so never put it in a
  file that is committed.

Run `pnpm db:push` first so the hosted database has the latest
migrations, and start with `--dry-run`.
