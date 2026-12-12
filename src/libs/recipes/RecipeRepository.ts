import type { SQL } from 'drizzle-orm'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'

import { and, asc, desc, eq, inArray, isNotNull, isNull, lte, notInArray, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'

import type { schemas } from '@/models'
import type { RecipeImport } from '@/validations'

import {
  basketItems,
  ingredients,
  recipeBasketLines,
  recipeBuildBasketLines,
  recipeBuilds,
  recipeComponents,
  recipeNotes,
  recipeNutrition,
  recipeRevisions,
  recipes,
  recipeTags,
  steps,
  tags,
} from '@/models'

import type { RecipeCard } from './recipeCards'
import type { RecipeDetail } from './recipeDetail'
import type { IngredientMatch } from './recipeFilters'
import type { RecipeStatus } from './recipeStatus'

import { toRecipeCard } from './recipeCards'
import { toRecipeDetail } from './recipeDetail'
import { RecipeRuleError } from './recipeRuleError'

// Not exported from the recipes barrel on purpose: this pulls in the Drizzle models, which
// client components that import the barrel for pure helpers must not bundle. Import it by
// path in server code.

type Db = NodePgDatabase<typeof schemas>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
type Reader = Db | Tx

// One row of the admin list: drafts and published recipes together
export type DeleteRecipeResult =
  | { status: 'deleted'; slug: string }
  | { status: 'not_found' }
  | { status: 'has_variants'; titles: string[] }
  // Other recipes use it as a side or sauce
  | { status: 'in_use'; titles: string[] }

export type AdminRecipe = {
  id: string
  slug: string
  title: string
  status: RecipeStatus
  // The day a scheduled draft goes live, YYYY-MM-DD
  publishOn: string | null
  updatedAt: Date
}

const ADMIN_COLUMNS = {
  id: recipes.id,
  slug: recipes.slug,
  title: recipes.title,
  status: recipes.status,
  publishOn: recipes.publishOn,
  updatedAt: recipes.updatedAt,
}

// A scheduled draft on the admin calendar
export type ScheduledRecipe = {
  id: string
  slug: string
  title: string
  publishOn: string
}

// What the public can open by link: published recipes, and drafts scheduled to go live. Nothing
// lists a scheduled draft except the early-access grid.
const isOpenToLink = (): SQL | undefined =>
  or(
    eq(recipes.status, 'published'),
    and(eq(recipes.status, 'draft'), isNotNull(recipes.publishOn))
  )

// Published recipes, plus drafts going live on or before the given day for early access
const isListed = (upcomingBefore?: string): SQL | undefined =>
  upcomingBefore
    ? or(
        eq(recipes.status, 'published'),
        and(eq(recipes.status, 'draft'), lte(recipes.publishOn, upcomingBefore))
      )
    : eq(recipes.status, 'published')

// The day a scheduled draft goes live, as cards and pages show it
const upcomingDay = ({
  status,
  publishOn,
}: {
  status: RecipeStatus
  publishOn: string | null
}): { publishOn?: string } =>
  status === 'draft' && publishOn ? { publishOn } : {}

const UNIQUE_VIOLATION = '23505'

// Drizzle wraps the driver error, so the Postgres code can be on the error or its cause
const isUniqueViolation = (error: unknown): boolean => {
  const { code, cause } = error as { code?: string; cause?: { code?: string } }
  return code === UNIQUE_VIOLATION || cause?.code === UNIQUE_VIOLATION
}

// Same as jsonb_strip_nulls on the old SQL snapshot: a missing value is left out, not null
const withoutNulls = <T extends Record<string, unknown>>(value: T): T =>
  Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry != null)
  ) as T

// Empty lists are left out of the import shape, the same as a missing field
const nonEmpty = (values: string[]): string[] | undefined =>
  values.length > 0 ? values : undefined

const readScope = ({
  onlyBuilds,
  skipBuilds,
}: {
  onlyBuilds: string[]
  skipBuilds: string[]
}): { onlyBuilds?: string[]; skipBuilds?: string[] } => ({
  onlyBuilds: nonEmpty(onlyBuilds),
  skipBuilds: nonEmpty(skipBuilds),
})

const writeScope = ({
  onlyBuilds,
  skipBuilds,
}: {
  onlyBuilds?: string[]
  skipBuilds?: string[]
}): { onlyBuilds: string[]; skipBuilds: string[] } => ({
  onlyBuilds: onlyBuilds ?? [],
  skipBuilds: skipBuilds ?? [],
})

// Builds are matched by key instead of replaced, so a build keeps its id and its photo across
// edits. A build whose key is gone is deleted. Defaults are cleared first so the one-default
// index never sees two at once.
const upsertBuilds = async (
  tx: Tx,
  recipeId: string,
  builds: RecipeImport['builds']
): Promise<Map<string, string>> => {
  const keys = builds.map(({ key }) => key)
  const ids = new Map<string, string>()
  await tx
    .delete(recipeBuilds)
    .where(
      and(
        eq(recipeBuilds.recipeId, recipeId),
        notInArray(recipeBuilds.key, keys)
      )
    )
  await tx
    .update(recipeBuilds)
    .set({ isDefault: false })
    .where(eq(recipeBuilds.recipeId, recipeId))

  // One at a time: inside a transaction every query shares one connection
  for (const [position, build] of builds.entries()) {
    const fields = {
      label: build.label,
      position,
      isDefault: build.isDefault,
      listed: build.listed,
      calories: build.calories,
      carbsG: build.carbsG,
      fatG: build.fatG,
      proteinG: build.proteinG,
      title: build.title ?? null,
      swap: build.swap ?? {},
      noteMd: build.note ?? null,
      costTier: build.costTier ?? null,
      difficulty: build.difficulty ?? null,
      prepMinutes: build.prepMinutes ?? null,
      cookMinutes: build.cookMinutes ?? null,
      course: build.course ?? null,
    }
    const [row] = await tx
      .insert(recipeBuilds)
      .values({ recipeId, key: build.key, ...fields })
      .onConflictDoUpdate({
        target: [recipeBuilds.recipeId, recipeBuilds.key],
        set: fields,
      })
      .returning({ id: recipeBuilds.id })
    if (row) ids.set(build.key, row.id)
  }
  return ids
}

// Lines in the order they were stored in, as the import's record
const toLineRecord = (
  rows: { itemKey: string; quantity: number }[]
): Record<string, number> | undefined =>
  rows.length > 0
    ? Object.fromEntries(rows.map(({ itemKey, quantity }) => [itemKey, quantity]))
    : undefined

const toLineRows = (
  lines: Record<string, number> | undefined
): { itemKey: string; quantity: number; position: number }[] =>
  Object.entries(lines ?? {}).map(([itemKey, quantity], position) => ({
    itemKey,
    quantity,
    position,
  }))

// Every basket line has to name a price item that exists
const checkBasketItems = async (
  reader: Reader,
  { basketLines, builds }: RecipeImport
): Promise<void> => {
  const used = [
    ...Object.keys(basketLines ?? {}).map((key) => ({ key, path: `basketLines.${key}` })),
    ...builds.flatMap((build, index) =>
      Object.keys(build.basketLines ?? {}).map((key) => ({
        key,
        path: `builds[${index}].basketLines.${key}`,
      }))
    ),
  ]
  if (used.length === 0) return

  const found = await reader
    .select({ key: basketItems.key })
    .from(basketItems)
    .where(inArray(basketItems.key, [...new Set(used.map(({ key }) => key))]))
  const known = new Set(found.map(({ key }) => key))
  const missing = used.find(({ key }) => !known.has(key))
  if (missing) {
    throw new RecipeRuleError(
      missing.path,
      `No basket item has the key "${missing.key}". Add it with save_basket_items first`
    )
  }
}

// The recipe in import shape. Children come back in the order they were imported in, and
// tags sorted by name, so a re-import of unchanged JSON diffs clean.
const readSnapshot = async (
  reader: Reader,
  recipeId: string
): Promise<RecipeImport | null> => {
  const [recipe] = await reader
    .select()
    .from(recipes)
    .where(eq(recipes.id, recipeId))
    .limit(1)
  if (!recipe) return null

  const [base] = recipe.variantOf
    ? await reader
        .select({ slug: recipes.slug })
        .from(recipes)
        .where(eq(recipes.id, recipe.variantOf))
        .limit(1)
    : []

  // One at a time: inside a transaction every query shares one connection
  const tagRows = await reader
    .select({ name: tags.name })
    .from(recipeTags)
    .innerJoin(tags, eq(tags.id, recipeTags.tagId))
    .where(eq(recipeTags.recipeId, recipeId))
  const buildRows = await reader
    .select()
    .from(recipeBuilds)
    .where(eq(recipeBuilds.recipeId, recipeId))
    .orderBy(asc(recipeBuilds.position))
  // Builds hold the makeover macros now. Makeover rows left from before builds are skipped.
  const nutritionRows = await reader
    .select()
    .from(recipeNutrition)
    .where(
      and(
        eq(recipeNutrition.recipeId, recipeId),
        eq(recipeNutrition.kind, 'traditional')
      )
    )
    .orderBy(asc(recipeNutrition.position))
  const ingredientRows = await reader
    .select()
    .from(ingredients)
    .where(eq(ingredients.recipeId, recipeId))
    .orderBy(asc(ingredients.position))
  const stepRows = await reader
    .select()
    .from(steps)
    .where(eq(steps.recipeId, recipeId))
    .orderBy(asc(steps.position))
  const noteRows = await reader
    .select()
    .from(recipeNotes)
    .where(eq(recipeNotes.recipeId, recipeId))
    .orderBy(asc(recipeNotes.position))
  const componentRows = await reader
    .select({ slug: recipes.slug, row: recipeComponents })
    .from(recipeComponents)
    .innerJoin(recipes, eq(recipes.id, recipeComponents.componentId))
    .where(eq(recipeComponents.recipeId, recipeId))
    .orderBy(asc(recipeComponents.position))
  const lineRows = await reader
    .select({ itemKey: recipeBasketLines.itemKey, quantity: recipeBasketLines.quantity })
    .from(recipeBasketLines)
    .where(eq(recipeBasketLines.recipeId, recipeId))
    .orderBy(asc(recipeBasketLines.position))
  const buildLineRows = buildRows.length
    ? await reader
        .select({
          buildId: recipeBuildBasketLines.buildId,
          itemKey: recipeBuildBasketLines.itemKey,
          quantity: recipeBuildBasketLines.quantity,
        })
        .from(recipeBuildBasketLines)
        .where(
          inArray(
            recipeBuildBasketLines.buildId,
            buildRows.map(({ id }) => id)
          )
        )
        .orderBy(asc(recipeBuildBasketLines.position))
    : []
  const linesForBuild = (buildId: string): Record<string, number> | undefined =>
    toLineRecord(buildLineRows.filter((row) => row.buildId === buildId))

  return withoutNulls({
    slug: recipe.slug,
    title: recipe.title,
    summary: recipe.summary,
    servings: recipe.servings,
    servingSize: recipe.servingSize,
    makes: recipe.makes,
    prepMinutes: recipe.prepMinutes,
    cookMinutes: recipe.cookMinutes,
    costTier: recipe.costTier,
    variantOf: base?.slug,
    difficulty: recipe.difficulty,
    course: recipe.course,
    spiceLevel: recipe.spiceLevel,
    tags: tagRows.map(({ name }) => name).sort(),
    builds: buildRows.map((row) =>
      withoutNulls({
        key: row.key,
        label: row.label,
        isDefault: row.isDefault,
        listed: row.listed,
        calories: row.calories,
        carbsG: row.carbsG,
        fatG: row.fatG,
        proteinG: row.proteinG,
        swap: Object.keys(row.swap).length > 0 ? row.swap : undefined,
        title: row.title,
        note: row.noteMd,
        costTier: row.costTier,
        difficulty: row.difficulty,
        prepMinutes: row.prepMinutes,
        cookMinutes: row.cookMinutes,
        course: row.course,
        basketLines: linesForBuild(row.id),
      })
    ),
    nutrition: nutritionRows.map((row) => ({
      kind: row.kind,
      label: row.label,
      calories: row.calories,
      carbsG: row.carbsG,
      fatG: row.fatG,
      proteinG: row.proteinG,
    })),
    ingredients: ingredientRows.map((row) =>
      withoutNulls({
        group: row.groupName,
        raw: row.rawText,
        quantity: row.quantity,
        unit: row.unit,
        name: row.name,
        note: row.note,
        ...readScope(row),
      })
    ),
    steps: stepRows.map((row) =>
      withoutNulls({
        phase: row.phase,
        body: row.bodyMd,
        durationMinutes: row.durationMinutes,
        ...readScope(row),
      })
    ),
    notes: noteRows.map((row) =>
      withoutNulls({ kind: row.kind, body: row.bodyMd, ...readScope(row) })
    ),
    components: componentRows.map(({ slug, row }) =>
      withoutNulls({
        slug,
        amount: row.amount,
        servingsPerServing: row.servingsPerServing,
        build: row.componentBuild,
        note: row.noteMd,
        ...readScope(row),
      })
    ),
    basketLines: toLineRecord(lineRows),
  }) as RecipeImport
}

// The base a variant points at has to exist, be a base itself, and the recipe being written
// cannot already be someone's base. Variants are one level deep.
const resolveBaseId = async (
  tx: Reader,
  { slug, variantOf }: RecipeImport
): Promise<string | null> => {
  if (!variantOf) return null

  const [base] = await tx
    .select({ id: recipes.id, variantOf: recipes.variantOf })
    .from(recipes)
    .where(eq(recipes.slug, variantOf))
    .limit(1)
  if (!base) {
    throw new RecipeRuleError(
      'variantOf',
      `Base recipe "${variantOf}" does not exist. Import it first`
    )
  }
  if (base.variantOf) {
    throw new RecipeRuleError(
      'variantOf',
      `"${variantOf}" is itself a variant, and variants are one level deep`
    )
  }

  const [self] = await tx
    .select({ id: recipes.id })
    .from(recipes)
    .where(eq(recipes.slug, slug))
    .limit(1)
  if (self) {
    const [child] = await tx
      .select({ id: recipes.id })
      .from(recipes)
      .where(eq(recipes.variantOf, self.id))
      .limit(1)
    if (child) {
      throw new RecipeRuleError(
        'variantOf',
        `"${slug}" has variants, so it cannot become a variant itself`
      )
    }
  }

  return base.id
}

type ComponentLink = RecipeImport['components'][number] & {
  componentId: string
}

// Every component has to exist, use no components itself, and have the build it names. A recipe
// that others already use cannot take components of its own. Components are one level deep.
const resolveComponents = async (
  tx: Reader,
  { slug, components }: RecipeImport
): Promise<ComponentLink[]> => {
  if (components.length === 0) return []

  const [self] = await tx
    .select({ id: recipes.id })
    .from(recipes)
    .where(eq(recipes.slug, slug))
    .limit(1)
  if (self) {
    const [parent] = await tx
      .select({ title: recipes.title })
      .from(recipeComponents)
      .innerJoin(recipes, eq(recipes.id, recipeComponents.recipeId))
      .where(eq(recipeComponents.componentId, self.id))
      .limit(1)
    if (parent) {
      throw new RecipeRuleError(
        'components',
        `"${parent.title}" uses this recipe, so it cannot use components itself`
      )
    }
  }

  const links: ComponentLink[] = []
  // One at a time: inside a transaction every query shares one connection
  for (const [index, component] of components.entries()) {
    const path = `components[${index}]`
    const [row] = await tx
      .select({ id: recipes.id })
      .from(recipes)
      .where(eq(recipes.slug, component.slug))
      .limit(1)
    if (!row) {
      throw new RecipeRuleError(
        `${path}.slug`,
        `Recipe "${component.slug}" does not exist. Import it first`
      )
    }
    const [nested] = await tx
      .select({ id: recipeComponents.componentId })
      .from(recipeComponents)
      .where(eq(recipeComponents.recipeId, row.id))
      .limit(1)
    if (nested) {
      throw new RecipeRuleError(
        `${path}.slug`,
        `"${component.slug}" uses components itself, and components are one level deep`
      )
    }
    if (component.build) {
      const [build] = await tx
        .select({ key: recipeBuilds.key })
        .from(recipeBuilds)
        .where(
          and(
            eq(recipeBuilds.recipeId, row.id),
            eq(recipeBuilds.key, component.build)
          )
        )
        .limit(1)
      if (!build) {
        throw new RecipeRuleError(
          `${path}.build`,
          `"${component.slug}" has no build with the key "${component.build}"`
        )
      }
    }
    links.push({ ...component, componentId: row.id })
  }
  return links
}

// Replaces everything hanging off a recipe with what the import says, except builds, which
// are upserted by key. Runs inside the
// create or update transaction, so the old rows only go if the new ones land.
const replaceChildren = async (
  tx: Tx,
  recipeId: string,
  recipe: RecipeImport,
  components: ComponentLink[]
): Promise<void> => {
  await tx.delete(recipeComponents).where(eq(recipeComponents.recipeId, recipeId))
  await tx.delete(recipeNutrition).where(eq(recipeNutrition.recipeId, recipeId))
  await tx.delete(ingredients).where(eq(ingredients.recipeId, recipeId))
  await tx.delete(steps).where(eq(steps.recipeId, recipeId))
  await tx.delete(recipeNotes).where(eq(recipeNotes.recipeId, recipeId))
  await tx.delete(recipeTags).where(eq(recipeTags.recipeId, recipeId))
  await tx.delete(recipeBasketLines).where(eq(recipeBasketLines.recipeId, recipeId))

  const buildIds = await upsertBuilds(tx, recipeId, recipe.builds)
  if (buildIds.size > 0) {
    await tx
      .delete(recipeBuildBasketLines)
      .where(inArray(recipeBuildBasketLines.buildId, [...buildIds.values()]))
  }

  const lines = toLineRows(recipe.basketLines)
  if (lines.length > 0) {
    await tx.insert(recipeBasketLines).values(lines.map((line) => ({ recipeId, ...line })))
  }
  const buildLines = recipe.builds.flatMap(({ key, basketLines }) => {
    const buildId = buildIds.get(key)
    return buildId ? toLineRows(basketLines).map((line) => ({ buildId, ...line })) : []
  })
  if (buildLines.length > 0) {
    await tx.insert(recipeBuildBasketLines).values(buildLines)
  }

  // Position is the index in the import, so order survives the round trip
  if (recipe.nutrition.length > 0) {
    await tx.insert(recipeNutrition).values(
      recipe.nutrition.map((row, position) => ({
        recipeId,
        position,
        kind: row.kind,
        label: row.label,
        calories: row.calories,
        carbsG: row.carbsG,
        fatG: row.fatG,
        proteinG: row.proteinG,
      }))
    )
  }
  await tx.insert(ingredients).values(
    recipe.ingredients.map((row, position) => ({
      recipeId,
      position,
      groupName: row.group ?? null,
      rawText: row.raw,
      quantity: row.quantity ?? null,
      unit: row.unit ?? null,
      name: row.name ?? null,
      note: row.note ?? null,
      ...writeScope(row),
    }))
  )
  await tx.insert(steps).values(
    recipe.steps.map((row, position) => ({
      recipeId,
      position,
      phase: row.phase,
      bodyMd: row.body,
      durationMinutes: row.durationMinutes ?? null,
      ...writeScope(row),
    }))
  )
  if (recipe.notes.length > 0) {
    await tx.insert(recipeNotes).values(
      recipe.notes.map((row, position) => ({
        recipeId,
        position,
        kind: row.kind,
        bodyMd: row.body,
        ...writeScope(row),
      }))
    )
  }

  if (components.length > 0) {
    await tx.insert(recipeComponents).values(
      components.map((row, position) => ({
        recipeId,
        componentId: row.componentId,
        position,
        amount: row.amount ?? null,
        noteMd: row.note ?? null,
        servingsPerServing: row.servingsPerServing,
        componentBuild: row.build ?? null,
        ...writeScope(row),
      }))
    )
  }

  // Unknown tags are created as attribute tags
  const tagNames = [...new Set(recipe.tags)]
  if (tagNames.length > 0) {
    await tx
      .insert(tags)
      .values(tagNames.map((name) => ({ name, kind: 'attribute' as const })))
      .onConflictDoNothing({ target: tags.name })
    const tagRows = await tx
      .select({ id: tags.id })
      .from(tags)
      .where(inArray(tags.name, tagNames))
    await tx
      .insert(recipeTags)
      .values(tagRows.map(({ id }) => ({ recipeId, tagId: id })))
  }
}

const variantFields = (recipe: RecipeImport, variantOf: string | null) => ({
  title: recipe.title,
  summary: recipe.summary,
  servings: recipe.servings,
  servingSize: recipe.servingSize ?? null,
  makes: recipe.makes ?? null,
  prepMinutes: recipe.prepMinutes,
  cookMinutes: recipe.cookMinutes,
  costTier: recipe.costTier,
  difficulty: recipe.difficulty,
  course: recipe.course,
  spiceLevel: recipe.spiceLevel ?? null,
  variantOf,
})

// Recipes in Postgres through Drizzle. Each create or update runs in one transaction, so a
// failure anywhere leaves the recipe as it was, and writes a revision of the result. The
// connection is the database owner's and bypasses RLS, so only call this after checking
// who is asking.
export class RecipeRepository {
  // authId is the Supabase auth id of whoever is importing, recorded on the revision.
  // Leave it out for scripts, which write revisions with no author.
  constructor(
    private database: Db,
    private authId?: string
  ) {}

  getRecipeIdBySlug = async (slug: string): Promise<string | undefined> => {
    const [row] = await this.database
      .select({ id: recipes.id })
      .from(recipes)
      .where(eq(recipes.slug, slug))
      .limit(1)
    return row?.id
  }

  // The recipe in import shape. The caller validates it, since stored data can drift from
  // the schema.
  getRecipe = (id: string): Promise<unknown> => readSnapshot(this.database, id)

  // Throws RecipeRuleError when the recipe breaks a rule that needs the database to check,
  // such as variant links. Nothing is written. Create and update enforce the same rules.
  validateRecipe = async (recipe: RecipeImport): Promise<void> => {
    await resolveBaseId(this.database, recipe)
    await resolveComponents(this.database, recipe)
    await checkBasketItems(this.database, recipe)
  }

  // A new recipe lands as a draft
  createRecipe = (recipe: RecipeImport): Promise<string> =>
    this.database
      .transaction(async (tx) => {
        const variantOf = await resolveBaseId(tx, recipe)
        const components = await resolveComponents(tx, recipe)
        await checkBasketItems(tx, recipe)
        const [row] = await tx
          .insert(recipes)
          .values({ slug: recipe.slug, ...variantFields(recipe, variantOf) })
          .returning({ id: recipes.id })
        if (!row) throw new Error(`Could not save "${recipe.slug}".`)

        await replaceChildren(tx, row.id, recipe, components)
        await this.writeRevision(tx, row.id)
        return row.id
      })
      .catch((error: unknown) => {
        // Two creates of one slug at once: the loser gets a normal issue, not a raw error
        if (isUniqueViolation(error)) {
          throw new RecipeRuleError(
            'slug',
            'A recipe with that slug already exists'
          )
        }
        throw error
      })

  // An existing recipe keeps its status and access, so re-importing a published recipe does
  // not take it offline
  updateRecipe = (id: string, recipe: RecipeImport): Promise<string> =>
    this.database.transaction(async (tx) => {
      const variantOf = await resolveBaseId(tx, recipe)
      const components = await resolveComponents(tx, recipe)
      await checkBasketItems(tx, recipe)
      const [row] = await tx
        .update(recipes)
        .set(variantFields(recipe, variantOf))
        .where(eq(recipes.id, id))
        .returning({ id: recipes.id })
      if (!row) throw new Error(`Recipe ${id} no longer exists.`)

      await replaceChildren(tx, row.id, recipe, components)
      await this.writeRevision(tx, row.id)
      return row.id
    })

  // Reads. Drizzle connects as the database owner and bypasses RLS, so what a public reader
  // may see is decided here: every method for the public says "published" in its query, or lets
  // in scheduled drafts on purpose (isOpenToLink, isListed).
  // The admin methods further down see drafts, so the caller must check the owner first.

  // Published base recipes for the grid, A to Z, each with its published variants A to Z. A
  // variant has no card of its own: it shares its base recipe's spot, and a variant whose base is
  // not listed is left out. With upcomingBefore, drafts going live by that day are listed too,
  // marked with their day and without Add to basket (the public basket only knows published
  // recipes).
  listPublishedCards = async (upcomingBefore?: string): Promise<RecipeCard[]> => {
    const rows = await this.database.query.recipes.findMany({
      where: isListed(upcomingBefore),
      orderBy: asc(recipes.title),
      with: {
        builds: true,
        nutrition: true,
        recipeTags: { with: { tag: true } },
        // The published dishes that use it, counted on a side or sauce card
        usedIn: {
          columns: {},
          with: { recipe: { columns: { slug: true, status: true } } },
        },
      },
    })

    const shoppable = await this.listRecipeIdsWithBasketLines()

    const cards = rows.flatMap((row) => {
      // A dish can list one component twice for different builds, and counts once
      const users = new Set(
        row.usedIn.flatMap(({ recipe }) =>
          recipe.status === 'published' ? [recipe.slug] : []
        )
      )
      const card = toRecipeCard({ ...row, usedInCount: users.size })
      const upcoming = upcomingDay(row)
      return card
        ? [
            {
              row,
              card: {
                ...card,
                ...upcoming,
                hasBasketLines: !upcoming.publishOn && shoppable.has(row.id),
              },
            },
          ]
        : []
    })

    return cards.flatMap(({ row, card }) => {
      if (row.variantOf) return []
      const variants = cards
        .filter((variant) => variant.row.variantOf === row.id)
        .map((variant) => variant.card)
      return [variants.length > 0 ? { ...card, variants } : card]
    })
  }

  // One recipe with everything the page needs, or undefined when the slug is unknown, an
  // unscheduled draft, or has no makeover build to lead with. A scheduled draft comes back with
  // its day and without Add to basket, so its normal link works before launch.
  getPublicDetail = (slug: string): Promise<RecipeDetail | undefined> =>
    this.findDetail(and(eq(recipes.slug, slug), isOpenToLink()))

  // The same page data for any recipe by id, drafts included, so the owner can preview a recipe
  // before publishing it. Related recipes are filtered as they are on the public page. Owner only.
  getDetailById = (id: string): Promise<RecipeDetail | undefined> =>
    this.findDetail(eq(recipes.id, id))

  private findDetail = async (
    where: SQL | undefined
  ): Promise<RecipeDetail | undefined> => {
    const row = await this.database.query.recipes.findFirst({
      where,
      with: {
        builds: true,
        nutrition: true,
        ingredients: true,
        steps: true,
        notes: true,
        recipeTags: { with: { tag: true } },
        components: {
          with: {
            component: {
              columns: {
                slug: true,
                title: true,
                status: true,
                servings: true,
                spiceLevel: true,
              },
              with: { builds: true, ingredients: true, steps: true },
            },
          },
        },
        usedIn: {
          columns: {},
          with: {
            recipe: { columns: { slug: true, title: true, status: true } },
          },
        },
        base: { columns: { slug: true, title: true, status: true } },
        variants: {
          columns: { slug: true, title: true },
          where: (variant, { eq: equals }) =>
            equals(variant.status, 'published'),
          orderBy: (variant, { asc: ascending }) => ascending(variant.title),
        },
      },
    })
    if (!row) return undefined

    const [line] = await this.database
      .select({ recipeId: recipeBasketLines.recipeId })
      .from(recipeBasketLines)
      .where(eq(recipeBasketLines.recipeId, row.id))
      .limit(1)
    const detail = toRecipeDetail(row, {
      // A draft base stays hidden from the public page
      baseRecipe:
        row.base?.status === 'published'
          ? { slug: row.base.slug, title: row.base.title }
          : undefined,
      variants: row.variants,
      // Only published dishes link back from a side or sauce
      usedIn: [
        ...new Map(
          row.usedIn.flatMap(({ recipe }) =>
            recipe.status === 'published'
              ? [[recipe.slug, { slug: recipe.slug, title: recipe.title }] as const]
              : []
          )
        ).values(),
      ].sort((a, b) => a.title.localeCompare(b.title)),
    })
    const upcoming = upcomingDay(row)
    return (
      detail && {
        ...detail,
        ...upcoming,
        hasBasketLines: !upcoming.publishOn && line !== undefined,
      }
    )
  }

  // Recipes with a shopping list, so their cards and pages show "Add to basket"
  private listRecipeIdsWithBasketLines = async (): Promise<Set<string>> => {
    const rows = await this.database
      .selectDistinct({ recipeId: recipeBasketLines.recipeId })
      .from(recipeBasketLines)
    return new Set(rows.map(({ recipeId }) => recipeId))
  }

  // Slugs of the recipes that use this one as a component, so their pages refresh with it
  listParentSlugs = async (slug: string): Promise<string[]> => {
    const component = alias(recipes, 'component')
    const rows = await this.database
      .selectDistinct({ slug: recipes.slug })
      .from(recipeComponents)
      .innerJoin(recipes, eq(recipes.id, recipeComponents.recipeId))
      .innerJoin(component, eq(component.id, recipeComponents.componentId))
      .where(eq(component.slug, slug))
    return rows.map((row) => row.slug)
  }

  // Every published slug, variants included, so each recipe page can be built ahead of time
  listPublishedSlugs = async (): Promise<string[]> => {
    const rows = await this.database
      .select({ slug: recipes.slug })
      .from(recipes)
      .where(eq(recipes.status, 'published'))
    return rows.map(({ slug }) => slug)
  }

  // Slugs of listed recipes with an ingredient matching the search text, early-access drafts
  // included with upcomingBefore. Uses the generated tsvector on ingredients.raw_text, so
  // "chicken thigh" also finds "chicken thighs".
  findPublishedIngredientMatches = async (
    text: string,
    upcomingBefore?: string
  ): Promise<IngredientMatch[]> => {
    const rows = await this.database
      .selectDistinct({
        slug: recipes.slug,
        onlyBuilds: ingredients.onlyBuilds,
        skipBuilds: ingredients.skipBuilds,
      })
      .from(ingredients)
      .innerJoin(recipes, eq(recipes.id, ingredients.recipeId))
      .where(
        and(
          isListed(upcomingBefore),
          sql`"ingredients"."search" @@ websearch_to_tsquery('english', ${text})`
        )
      )
    return rows.map(({ slug, onlyBuilds, skipBuilds }) => ({
      slug,
      ...(onlyBuilds.length > 0 ? { onlyBuilds } : {}),
      ...(skipBuilds.length > 0 ? { skipBuilds } : {}),
    }))
  }

  // Drafts and published recipes together, newest edit first. Owner only.
  listAdminRecipes = (): Promise<AdminRecipe[]> =>
    this.database
      .select(ADMIN_COLUMNS)
      .from(recipes)
      .orderBy(desc(recipes.updatedAt))

  // Publishes or unpublishes a recipe, which ends any schedule. Returns the recipe as the admin list shows it, or
  // undefined for an unknown id. Owner only.
  updateRecipeStatus = async (
    id: string,
    status: RecipeStatus
  ): Promise<AdminRecipe | undefined> => {
    const [row] = await this.database
      .update(recipes)
      .set({ status, publishOn: null })
      .where(eq(recipes.id, id))
      .returning(ADMIN_COLUMNS)
    return row
  }

  // Sets or clears the day a draft goes live. Undefined when the id is not a draft. Owner only.
  setPublishOn = async (
    id: string,
    publishOn: string | null
  ): Promise<AdminRecipe | undefined> => {
    const [row] = await this.database
      .update(recipes)
      .set({ publishOn })
      .where(and(eq(recipes.id, id), eq(recipes.status, 'draft')))
      .returning(ADMIN_COLUMNS)
    return row
  }

  // Every scheduled draft, soonest first. Owner only.
  listScheduled = async (): Promise<ScheduledRecipe[]> => {
    const rows = await this.database
      .select({
        id: recipes.id,
        slug: recipes.slug,
        title: recipes.title,
        publishOn: recipes.publishOn,
      })
      .from(recipes)
      .where(and(eq(recipes.status, 'draft'), isNotNull(recipes.publishOn)))
      .orderBy(asc(recipes.publishOn))
    return rows.flatMap(({ publishOn, ...rest }) => (publishOn ? [{ ...rest, publishOn }] : []))
  }

  // Drafts whose day has come, or passed while a run was missed
  listDueRecipeIds = async (today: string): Promise<string[]> => {
    const rows = await this.database
      .select({ id: recipes.id })
      .from(recipes)
      .where(and(eq(recipes.status, 'draft'), lte(recipes.publishOn, today)))
      .orderBy(asc(recipes.publishOn))
    return rows.map(({ id }) => id)
  }

  // Deletes a recipe with its ingredients, steps, notes, nutrition, tags and revision history.
  // A base recipe that still has variants is left alone, because deleting it would orphan them,
  // and so is a side or sauce other recipes still use. Owner only.
  deleteRecipe = (id: string): Promise<DeleteRecipeResult> =>
    this.database.transaction(async (tx) => {
      const variants = await tx
        .select({ title: recipes.title })
        .from(recipes)
        .where(eq(recipes.variantOf, id))
        .orderBy(asc(recipes.title))
      if (variants.length > 0) {
        return { status: 'has_variants', titles: variants.map((v) => v.title) }
      }
      const parents = await tx
        .selectDistinct({ title: recipes.title })
        .from(recipeComponents)
        .innerJoin(recipes, eq(recipes.id, recipeComponents.recipeId))
        .where(eq(recipeComponents.componentId, id))
        .orderBy(asc(recipes.title))
      if (parents.length > 0) {
        return { status: 'in_use', titles: parents.map((p) => p.title) }
      }

      const [row] = await tx
        .delete(recipes)
        .where(eq(recipes.id, id))
        .returning({ slug: recipes.slug })
      return row
        ? { status: 'deleted', slug: row.slug }
        : { status: 'not_found' }
    })

  // Stores a generated placeholder photo, but only while the recipe has no photo at all, so a
  // real image is never replaced. Returns whether the row was written.
  setPlaceholderImage = async (id: string, url: string): Promise<boolean> => {
    const rows = await this.database
      .update(recipes)
      .set({ imageUrl: url, imageIsPlaceholder: true })
      .where(and(eq(recipes.id, id), isNull(recipes.imageUrl)))
      .returning({ id: recipes.id })
    return rows.length > 0
  }

  // A recipe's publish status, or undefined for an unknown id. Owner only.
  getRecipeStatus = async (id: string): Promise<RecipeStatus | undefined> => {
    const [row] = await this.database
      .select({ status: recipes.status })
      .from(recipes)
      .where(eq(recipes.id, id))
      .limit(1)
    return row?.status
  }

  // A recipe's id and status by slug, drafts included, for draft links
  findBySlug = async (
    slug: string
  ): Promise<{ id: string; status: RecipeStatus } | undefined> => {
    const [row] = await this.database
      .select({ id: recipes.id, status: recipes.status })
      .from(recipes)
      .where(eq(recipes.slug, slug))
      .limit(1)
    return row
  }

  // When the recipe was last saved, so a reader can tell whether it changed since
  getRecipeUpdatedAt = async (id: string): Promise<Date | undefined> => {
    const [row] = await this.database
      .select({ updatedAt: recipes.updatedAt })
      .from(recipes)
      .where(eq(recipes.id, id))
      .limit(1)
    return row?.updatedAt
  }

  getRecipeImageUrl = async (id: string): Promise<string | undefined> => {
    const [row] = await this.database
      .select({ imageUrl: recipes.imageUrl })
      .from(recipes)
      .where(eq(recipes.id, id))
      .limit(1)
    return row?.imageUrl ?? undefined
  }

  // Sets the photo the owner picked in the editor, replacing any earlier one. Generated photos
  // count as placeholders. Returns the slug, or undefined for an unknown id.
  setRecipeImage = async (
    id: string,
    url: string
  ): Promise<string | undefined> => {
    const [row] = await this.database
      .update(recipes)
      .set({ imageUrl: url, imageIsPlaceholder: true })
      .where(eq(recipes.id, id))
      .returning({ slug: recipes.slug })
    return row?.slug
  }

  // Each build's own photo by key. Builds without one are left out, since they show the recipe's.
  getBuildImageUrls = async (id: string): Promise<Record<string, string>> => {
    const rows = await this.database
      .select({ key: recipeBuilds.key, imageUrl: recipeBuilds.imageUrl })
      .from(recipeBuilds)
      .where(eq(recipeBuilds.recipeId, id))
    return Object.fromEntries(
      rows.flatMap(({ key, imageUrl }) => (imageUrl ? [[key, imageUrl]] : []))
    )
  }

  // Sets or clears a build's own photo. Returns the recipe's slug, or undefined when the recipe
  // or the build is not saved.
  setBuildImage = async (
    id: string,
    key: string,
    url: string | null
  ): Promise<string | undefined> => {
    const [build] = await this.database
      .update(recipeBuilds)
      .set({ imageUrl: url, imageIsPlaceholder: url !== null })
      .where(and(eq(recipeBuilds.recipeId, id), eq(recipeBuilds.key, key)))
      .returning({ id: recipeBuilds.id })
    if (!build) return undefined

    const [recipe] = await this.database
      .select({ slug: recipes.slug })
      .from(recipes)
      .where(eq(recipes.id, id))
      .limit(1)
    return recipe?.slug
  }

  // Each published recipe's photo by slug, for the book
  listPublishedImageUrls = async (): Promise<Map<string, string>> => {
    // The default build's own photo first, the same photo the recipe page leads with
    const rows = await this.database
      .select({
        slug: recipes.slug,
        imageUrl: sql<string | null>`coalesce(${recipeBuilds.imageUrl}, ${recipes.imageUrl})`,
      })
      .from(recipes)
      .leftJoin(
        recipeBuilds,
        and(eq(recipeBuilds.recipeId, recipes.id), eq(recipeBuilds.isDefault, true))
      )
      .where(eq(recipes.status, 'published'))
    const urls = new Map<string, string>()
    rows.forEach(({ slug, imageUrl }) => {
      if (imageUrl) urls.set(slug, imageUrl)
    })
    return urls
  }

  private writeRevision = async (tx: Tx, recipeId: string): Promise<void> => {
    await tx.insert(recipeRevisions).values({
      recipeId,
      snapshot: await readSnapshot(tx, recipeId),
      createdBy: this.authId ?? null,
    })
  }
}
