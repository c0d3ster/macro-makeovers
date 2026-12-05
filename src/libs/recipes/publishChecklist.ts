import type { RecipeImportInput } from '@/validations'

// What a recipe needs before it goes live, checked against what is saved (publishing uses the
// saved recipe). Blocking checks stop the publish: the server refuses a recipe with no basket
// lines. The rest are warnings the owner can publish past.

export type PublishCheck = {
  id: 'basket-lines' | 'photo' | 'build-photos' | 'walmart'
  label: string
  ok: boolean
  blocking: boolean
  // What is missing, named so it can be fixed
  detail?: string
}

type ChecklistItem = { key: string; name: string; grocers?: { walmart?: { productId?: string } } }

type ChecklistInput = {
  recipe: Pick<RecipeImportInput, 'basketLines' | 'builds'>
  imageUrl?: string
  // Each build's own photo by key
  buildImages: Record<string, string>
  items: readonly ChecklistItem[]
}

const featuredIndex = (builds: { isDefault?: boolean }[]): number => {
  const flagged = builds.findIndex(({ isDefault }) => isDefault)
  return flagged === -1 ? 0 : flagged
}

// Every item the recipe or any of its builds buys
const keysBought = ({ basketLines, builds }: ChecklistInput['recipe']): string[] => [
  ...new Set([
    ...Object.keys(basketLines ?? {}),
    ...(builds ?? []).flatMap(({ basketLines: changes }) =>
      Object.entries(changes ?? {}).flatMap(([key, quantity]) => (quantity > 0 ? [key] : []))
    ),
  ]),
]

export const publishChecklist = ({
  recipe,
  imageUrl,
  buildImages,
  items,
}: ChecklistInput): PublishCheck[] => {
  const hasLines = Object.keys(recipe.basketLines ?? {}).length > 0

  // The featured build shows the recipe photo. Other listed builds fall back to it, which reads
  // wrong when a build changes the dish, so each one should have its own.
  const builds = recipe.builds ?? []
  const featured = featuredIndex(builds)
  const buildsWithoutPhoto = builds.filter(
    ({ key, listed }, index) =>
      index !== featured && listed !== false && !(key && buildImages[key])
  )

  const byKey = new Map(items.map((item) => [item.key, item]))
  const notAtWalmart = keysBought(recipe)
    .map((key) => byKey.get(key))
    .filter(
      (item): item is ChecklistItem => item !== undefined && !item.grocers?.walmart?.productId
    )

  return [
    {
      id: 'basket-lines',
      label: 'Basket lines',
      ok: hasLines,
      blocking: true,
      ...(hasLines ? {} : { detail: 'Add what the recipe buys, so it can go in the basket.' }),
    },
    {
      id: 'photo',
      label: 'Recipe photo',
      ok: Boolean(imageUrl),
      blocking: false,
      ...(imageUrl ? {} : { detail: 'The recipe page and its card have no photo.' }),
    },
    {
      id: 'build-photos',
      label: 'Build photos',
      ok: buildsWithoutPhoto.length === 0,
      blocking: false,
      ...(buildsWithoutPhoto.length > 0
        ? {
            detail: `${buildsWithoutPhoto.map(({ label }) => label).join(', ')} ${
              buildsWithoutPhoto.length === 1 ? 'shows' : 'show'
            } the recipe photo.`,
          }
        : {}),
    },
    {
      id: 'walmart',
      label: 'Walmart items',
      ok: hasLines && notAtWalmart.length === 0,
      blocking: false,
      ...(notAtWalmart.length > 0
        ? {
            detail: `No Walmart product id for ${notAtWalmart
              .map(({ name }) => name)
              .join(', ')}, so Send to cart can't use Walmart for a basket with this recipe.`,
          }
        : {}),
    },
  ]
}
