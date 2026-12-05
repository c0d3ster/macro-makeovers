// Writes recipes from a database to JSON files in import shape, so they can be imported into
// another one. The usual use is catching the dev database up with recipes added on the live site:
//
//   pnpm recipe:export:prod                              # every recipe
//   pnpm recipe:export:prod chicken-shawarma chicken-parm-skillet
//   pnpm recipe:import exports/recipes/published --overwrite --publish
//   pnpm recipe:import exports/recipes/draft --overwrite
//
// Files land in exports/recipes/<status>/<slug>.json (gitignored), split by status so drafts
// stay drafts. Photos are not part of the import shape, so they don't come along. The basket
// items a recipe uses have to exist in the target first: pnpm basket:sync, or save_basket_items.
import 'reflect-metadata'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { closeDb, db } from '@/libs/DB'
import { RecipeRepository } from '@/libs/recipes/RecipeRepository'
import { recipeImportSchema } from '@/validations'

const OUT_DIR = 'exports/recipes'

const main = async (): Promise<void> => {
  const slugs = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
  const repository = new RecipeRepository(db)
  const all = await repository.listAdminRecipes()
  const chosen = slugs.length > 0 ? all.filter(({ slug }) => slugs.includes(slug)) : all

  const unknown = slugs.filter((slug) => !all.some((recipe) => recipe.slug === slug))
  unknown.forEach((slug) => console.log(`unknown  ${slug}`))

  for (const { id, slug, status } of chosen) {
    const parsed = recipeImportSchema.safeParse(await repository.getRecipe(id))
    if (!parsed.success) {
      console.log(`skipped  ${slug} (stored recipe does not match the import schema)`)
      continue
    }
    const folder = resolve(OUT_DIR, status)
    mkdirSync(folder, { recursive: true })
    writeFileSync(join(folder, `${slug}.json`), `${JSON.stringify(parsed.data, null, 2)}\n`)
    console.log(`wrote    ${OUT_DIR}/${status}/${slug}.json`)
  }
}

main()
  .catch((error: unknown) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => closeDb())
