import type { RecipeCard } from '@/libs/recipes'

import { formatMacroRatios } from '@/libs/recipes'
import { escapeHtml } from '@/utils/escapeHtml'

import { NEWSLETTER_NAME } from './newsletterName'

type WeeklyMakeoverContent = {
  subject: string
  html: string
}

// Tagged so visits and sign-ups from the email are credited to it
const linkTo = (siteUrl: string, slug: string): string =>
  `${siteUrl}/recipes/${slug}?utm_source=weekly-makeover&utm_medium=email`

const grams = (value: number): string => `${Math.round(value)}g`

const subjectFor = (recipes: readonly RecipeCard[]): string => {
  const [first, ...rest] = recipes
  if (!first) return NEWSLETTER_NAME
  return rest.length > 0
    ? `${NEWSLETTER_NAME}: ${first.title} and ${rest.length} more`
    : `${NEWSLETTER_NAME}: ${first.title}`
}

const recipeBlock = (recipe: RecipeCard, siteUrl: string): string => {
  const url = escapeHtml(linkTo(siteUrl, recipe.slug))
  const title = escapeHtml(recipe.title)
  const photo = recipe.imageUrl
    ? `<p><a href="${url}"><img src="${escapeHtml(recipe.imageUrl)}" alt="${title}" width="520" style="display:block;width:100%;max-width:520px;height:auto;border-radius:12px"></a></p>`
    : ''

  return `
    <div style="margin-top:24px">
      ${photo}
      <h3 style="margin:0"><a href="${url}" style="color:inherit">${title}</a></h3>
      <p>${escapeHtml(recipe.summary)}</p>
      <p><strong>${grams(recipe.proteinG)} protein, ${Math.round(recipe.calories)} calories</strong> per serving<br>
      Carbs ${grams(recipe.carbsG)}, fat ${grams(recipe.fatG)}, protein ${grams(recipe.proteinG)}<br>
      C/F/P ${formatMacroRatios(recipe)}</p>
      <p><a href="${url}"><strong>Get the recipe</strong></a></p>
    </div>
  `
}

// One issue: every recipe that went live since the last one
export const weeklyMakeoverEmail = (
  recipes: readonly RecipeCard[],
  siteUrl: string
): WeeklyMakeoverContent => ({
  subject: subjectFor(recipes),
  html: `
    <h2>${NEWSLETTER_NAME}</h2>
    <p>${recipes.length === 1 ? "This week's makeover is live." : "This week's makeovers are live."}</p>
    ${recipes.map((recipe) => recipeBlock(recipe, siteUrl)).join('')}
  `,
})
