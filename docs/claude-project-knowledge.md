# Knowledge for the Claude web project

Paste this whole file into the project's knowledge. It tells Claude how to draft a Macro Makeovers
recipe as JSON the site imports without errors. The schema is the source of truth
(`src/validations/RecipeImportValidation.ts`); the connector's `get_recipe_schema` tool returns it.

## Connector tools

- `get_recipe_schema`: the JSON Schema for a recipe in import shape. Call it before drafting.
- `get_recipe`: a saved recipe by slug in import shape, drafts included, with its `id`,
  `status`, and `updatedAt`.
- `validate_recipe`: checks a recipe and diffs it against the saved one. Writes nothing.
- `import_recipe`: saves a recipe. A new slug lands as a draft, and an existing slug is only
  replaced with `overwrite: true`.
- `list_basket_items`: the basket price book, with each item's key, pack, unit, and price.
- `save_basket_items`: adds or reprices price items. Run it with `dryRun: true` first and show
  the cost changes it lists.

## The flow

1. Draft and refine the recipe in the project chat.
2. Call `validate_recipe` with the JSON. It writes nothing and returns any field problems, plus
   each build's basket cost per serving and any `$` tier the prices disagree with.
3. Fix what it reports, then call `import_recipe`. A new slug lands as a **draft**.
4. Review it, generate its photo, and publish it in the site's admin. Publish shows what's still
   missing (basket lines, photos, Walmart ids), and the owner can test the draft in the basket
   first. Publishing rebuilds the recipe book PDF.

`import_recipe` never overwrites an existing recipe unless asked to. If the slug exists, show the
returned diff and only retry with overwrite once the user agrees.

### Editing a saved recipe

1. Call `get_recipe` with the slug. It returns the recipe in import shape, with `updatedAt`.
2. Change only what the user asked for, and keep build keys as they are, since build photos and
   `?build=` links hang off them.
3. Call `validate_recipe` and show the diff. It should list only the intended changes.
4. Right before `import_recipe` with overwrite, call `get_recipe` again. If `updatedAt` changed,
   someone saved the recipe in between: start over from the new copy instead of overwriting it.

## Rules for the JSON

- Return one JSON object, nothing else around it.
- `slug` is lowercase words joined by hyphens, like `blackened-chicken-alfredo`.
- `costTier` and `difficulty` are whole numbers from 1 to 5. `servings`, `prepMinutes`, and
  `cookMinutes` are whole numbers.
- `spiceLevel` is optional, 1 to 5, for a typical eater: 1 mild, 2 medium, 3 hot, 4 very hot,
  5 extra hot. Leave it out when the dish is not spicy. It is set on the recipe, not on builds.
- `builds` are the versions of the recipe, one per nutrition table row, per serving. Include at
  least one. Each has a `key` (lowercase words joined by hyphens, like `rice-bowl`), a `label`, and
  `calories`, `carbsG`, `fatG`, and `proteinG`. Mark one `isDefault: true` (with none, the first
  build is the default). Set `listed: false` on a part that is not a meal, like "Filling only".
  The default build must be listed.
- A build that trades one main ingredient sets `swap`, like `{ "turkey": "beef" }`. The recipe
  tag `turkey` becomes `beef`, and the word in the title and summary swaps with it, so "Turkey
  Taco Grillers" reads "Beef Taco Grillers". Recipe `tags` describe the default build, so the
  swapped tag must be a recipe tag and the build's new tag must not already be one. Set `title` only when the swapped title is not the wording wanted,
  like "Lean Beef Taco Grillers".
- A build can also set `note` (one or two lines on what it changes), `costTier`, `difficulty`,
  `prepMinutes`, `cookMinutes`, and `course`. Leave any of them out to keep the recipe's value.
  Beyond the swapped word, the summary and other prose stay the recipe's. Text only some builds
  need goes in a note scoped to them.
- `nutrition` holds only the `traditional` comparison rows, per serving, when there is a fair one.
  Do not add whole-batch rows.
- An ingredient, step, or note that only some builds use sets `onlyBuilds` or `skipBuilds` to a
  list of build keys, never both. To swap a line, the default's line skips the build and the
  build's line is only for it. A build that needs its own step gets one with `onlyBuilds`. Every
  build needs at least one ingredient and one step.
- Macros read carbs, fat, protein, in that order. Keep protein prominent in the summary and notes.
- `ingredients` need only `raw` (the line as written). `group` is an optional heading like
  `Sauce`. `quantity`, `unit`, `name`, and `note` are optional and can be filled when they are
  clear.
- `steps` each have a `phase` (`prep` or `cook`) and a `body`. Add `durationMinutes` (fractions
  allowed) only for a timed step.
- `notes` each have a `kind` and a `body`:
  - `make_or_break`: the choices that decide whether the recipe works
  - `fixes`: how to rescue common problems
  - `levers`: swaps and options, with their effect on macros
  - `tip`: a short aside shown under the ingredients
  - `nutrition_intro` and `nutrition_analysis`: text before and after the nutrition table
- `tags` are lowercase words (`oven`, `quick`, `high protein`). Unknown tags are created.
- `course` is `breakfast`, `appetizer`, `main` (the default), `side`, or `sauce`. A build sets its
  own `course` only when it is a different course, like a side salad whose chicken build is a main.
- `servingSize` ("1/2 cup") and `makes` ("2.5 cups") are optional. Set them on sides and sauces,
  where "a serving" says little on its own.
- A salsa, sauce, or side that more than one dish could use is its own recipe with `course`
  `sauce` or `side`, and the dish lists it in `components` by slug instead of copying its lines:
  `{ "slug": "mango-habanero-salsa", "amount": "1/2 cup per bowl", "servingsPerServing": 1 }`.
  `servingsPerServing` is the component's servings in one serving of the dish. Scope a component
  to some builds with `onlyBuilds` or `skipBuilds`, and list it twice when two builds use different
  amounts, but never twice for the same build. `build` picks the component's build by key (its
  default when left out), and `note` is optional. The component must already exist and cannot use
  components itself, so components are one level deep. The dish's build macros still include the
  component.
- `variantOf` is the slug of the base recipe when this one is a full variation of it. The base must
  already exist, and a variant cannot itself be a base.
- Build or variant: if it is the same dish cooked the same way, with some lines or steps added,
  dropped, or swapped, it is a build. If it is a different dish with its own method, it is a
  variant.
- `basketLines` is the shopping list for one batch: price item keys from `list_basket_items` to
  amounts in that item's unit, like `{ "chicken_breast": 1.5, "garlic": 4, "cumin": 2 }`. Include
  spices and pantry staples, and the lines of any side or sauce the dish uses. A build that shops
  differently sets its own `basketLines` with only the changes, and `0` drops a line, like
  `{ "turkey": 0, "ground_beef": 1 }`. An item missing from the price book goes in through
  `save_basket_items` first, at the lowest price found, with `isEstimate: true` when it was
  looked up. Cost per serving is worked out from these, prorated by what the recipe uses, so
  check `basketPrices` against `costTier`.
- Bodies and summaries support light markdown (bold, lists, blockquotes). Do not use em dashes.

## Example

```json
{
  "slug": "ham-and-prosciutto-sliders",
  "title": "Ham & Prosciutto Sliders",
  "summary": "Baked sweet-roll sliders, portioned and rebalanced. The rolls and cheese set a floor on the fat here, so this is the treat item of the group rather than a macro workhorse, but at 41g protein per serving it earns its place. Three sliders per serving.",
  "servings": 4,
  "prepMinutes": 5,
  "cookMinutes": 10,
  "costTier": 3,
  "difficulty": 1,
  "course": "main",
  "builds": [
    {
      "key": "classic",
      "label": "Per serving (3)",
      "isDefault": true,
      "calories": 620,
      "carbsG": 56,
      "fatG": 26,
      "proteinG": 41
    },
    {
      "key": "leaner",
      "label": "Leaner variation, per serving",
      "note": "Splits the meat with deli chicken and uses half the prosciutto.",
      "calories": 590,
      "carbsG": 57,
      "fatG": 21,
      "proteinG": 44
    }
  ],
  "nutrition": [
    {
      "kind": "traditional",
      "label": "Traditional per serving (3)",
      "calories": 690,
      "carbsG": 52,
      "fatG": 40,
      "proteinG": 30
    }
  ],
  "ingredients": [
    { "raw": "12 Hawaiian rolls (1 pack)" },
    {
      "raw": "18 oz (2 packs) lower sodium honey ham, 1.5 oz per slider",
      "skipBuilds": ["leaner"]
    },
    {
      "raw": "9 oz (1 pack) lower sodium honey ham, 0.75 oz per slider",
      "onlyBuilds": ["leaner"]
    },
    {
      "raw": "9 oz deli chicken breast, 0.75 oz per slider",
      "onlyBuilds": ["leaner"]
    },
    {
      "raw": "~6 slices prosciutto, half a slice per slider",
      "skipBuilds": ["leaner"]
    },
    {
      "raw": "~3 slices prosciutto, a quarter slice per slider",
      "onlyBuilds": ["leaner"]
    },
    { "raw": "12 slices sharp aged white cheddar (~4 oz total)" },
    { "raw": "1 avocado" },
    { "group": "Toppings", "raw": "1/2 onion, sliced" },
    { "group": "Toppings", "raw": "1 jalapeño, sliced" }
  ],
  "steps": [
    { "phase": "prep", "body": "Preheat the oven to 375°F." },
    { "phase": "prep", "body": "Slice the onion and jalapeño." },
    {
      "phase": "cook",
      "body": "Layer the ham, prosciutto, cheddar, onion, and jalapeño in the rolls.",
      "skipBuilds": ["leaner"]
    },
    {
      "phase": "cook",
      "body": "Layer the ham, chicken, prosciutto, cheddar, onion, and jalapeño in the rolls.",
      "onlyBuilds": ["leaner"]
    },
    {
      "phase": "cook",
      "body": "Bake **8-10 minutes**, until the cheese melts.",
      "durationMinutes": 10
    }
  ],
  "notes": [
    {
      "kind": "nutrition_analysis",
      "body": "Strong protein, but 26g fat is a third of a 75g day in one meal. Plan a leaner day around it, or pick the leaner build in the table.",
      "skipBuilds": ["leaner"]
    },
    {
      "kind": "make_or_break",
      "body": "**Ham is the base, prosciutto is the accent.** Prosciutto runs about 2x the fat of ham per ounce, so a half slice per slider gives the cured punch without the cost"
    }
  ],
  "tags": ["sandwich", "pork", "oven", "quick", "high protein"]
}
```
