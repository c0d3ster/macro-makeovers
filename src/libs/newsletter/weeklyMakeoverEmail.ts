import type { RecipeCard } from '@/libs/recipes'

import { toMacroRatios } from '@/libs/recipes'
import { escapeHtml } from '@/utils/escapeHtml'
import { formatMinutes } from '@/utils/formatMinutes'

import { LIST_FOOTER_SLOT } from './listFooterSlot'
import { NEWSLETTER_NAME } from './newsletterName'

type WeeklyMakeoverContent = {
  subject: string
  html: string
}

type Palette = {
  background: string
  surface: string
  text: string
  muted: string
  primary: string
  onPrimary: string
  pillBorder: string
  carbs: string
  fat: string
  protein: string
}

export type EmailTheme = 'dark' | 'light'

// The site's two themes as solid colors. Mail apps handle rgba unevenly, so the macro tints are
// pre-mixed at the site's 35% over each card surface.
const PALETTES: Record<EmailTheme, Palette> = {
  dark: {
    background: '#0c0b0a',
    surface: '#1d1b18',
    text: '#ece2d2',
    muted: '#a69b8d',
    primary: '#a38e79',
    onPrimary: '#0c0b0a',
    pillBorder: '#46413b',
    carbs: '#3c4057',
    fat: '#5e4c2c',
    protein: '#3a4b3b',
  },
  light: {
    background: '#f5efe3',
    surface: '#fffaf0',
    text: '#2a231c',
    muted: '#6a5e51',
    primary: '#7a6448',
    onPrimary: '#fffaf0',
    pillBorder: '#d2cbc0',
    carbs: '#cfd1e4',
    fat: '#f1ddb9',
    protein: '#cddcc7',
  },
}

const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`

// Tagged so visits and sign-ups from the email are credited to it
const linkTo = (siteUrl: string, slug: string): string =>
  `${siteUrl}/recipes/${slug}?utm_source=weekly-makeover&utm_medium=email`

const subjectFor = (recipes: readonly RecipeCard[]): string => {
  const [first, ...rest] = recipes
  if (!first) return NEWSLETTER_NAME
  return rest.length > 0
    ? `${NEWSLETTER_NAME}: ${first.title} and ${rest.length} more`
    : `${NEWSLETTER_NAME}: ${first.title}`
}

// The inbox preview line, hidden in the email itself
const preheader = (recipes: readonly RecipeCard[]): string => {
  const summary = recipes[0]?.summary ?? ''
  return `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(summary)}</div>`
}

type Pill = { label: string; percent: number; grams: number; color: string }

// The site's macro bar: one pill per macro, as wide as its share of calories, read C/F/P
const macroBar = (recipe: RecipeCard, colors: Palette): string => {
  const { carbsPct, fatPct, proteinPct } = toMacroRatios(recipe)
  const pills: Pill[] = [
    { label: 'Carbs', percent: carbsPct, grams: recipe.carbsG, color: colors.carbs },
    { label: 'Fat', percent: fatPct, grams: recipe.fatG, color: colors.fat },
    { label: 'Protein', percent: proteinPct, grams: recipe.proteinG, color: colors.protein },
  ]
  const cells = pills
    .map(
      ({ label, percent, grams, color }, index) => `
        <td width="${Math.max(percent, 1)}%" style="padding-left:${index === 0 ? 0 : 8}px">
          <div style="background:${color};border:1px solid ${colors.pillBorder};border-radius:8px;padding:6px 8px;text-align:center">
            <div style="font-size:16px;font-weight:600;line-height:1.2;color:${colors.text}">${percent}%</div>
            <div style="font-size:12px;color:${colors.muted}">${label}</div>
            <div style="font-size:11px;color:${colors.muted}">${Math.round(grams)}g</div>
          </div>
        </td>`
    )
    .join('')
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${cells}</tr></table>`
}

const recipeCard = (recipe: RecipeCard, siteUrl: string, colors: Palette): string => {
  const url = escapeHtml(linkTo(siteUrl, recipe.slug))
  const title = escapeHtml(recipe.title)
  const photo = recipe.imageUrl
    ? `<a href="${url}"><img src="${escapeHtml(recipe.imageUrl)}" alt="${title}" width="560" style="display:block;width:100%;height:auto;border:0;border-radius:12px 12px 0 0"></a>`
    : ''

  return `
    <tr><td style="padding-top:24px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${colors.surface};border-radius:12px">
        <tr><td>${photo}</td></tr>
        <tr><td style="padding:20px">
          <h2 style="margin:0 0 8px;font-size:20px;line-height:1.3;font-weight:600">
            <a href="${url}" style="color:${colors.text};text-decoration:none">${title}</a>
          </h2>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:${colors.muted}">${escapeHtml(recipe.summary)}</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:8px">
            <tr>
              <td style="color:${colors.muted};font-size:14px">
                <span style="font-size:24px;font-weight:600;color:${colors.text}">${Math.round(recipe.calories)}</span> cals per serving
              </td>
              <td align="right" style="color:${colors.muted};font-size:14px">
                <span style="font-size:18px;font-weight:600;color:${colors.text}">${recipe.servings}</span> servings
              </td>
            </tr>
          </table>
          ${macroBar(recipe, colors)}
          <p style="margin:12px 0 20px;font-size:14px;color:${colors.muted}">${formatMinutes(recipe.totalMinutes)}</p>
          <a href="${url}" style="display:inline-block;background:${colors.primary};color:${colors.onPrimary};font-size:15px;font-weight:600;text-decoration:none;padding:12px 22px;border-radius:8px">Get the recipe</a>
        </td></tr>
      </table>
    </td></tr>
  `
}

// One issue: every recipe that went live since the last one, framed like the site in the
// reader's theme
export const weeklyMakeoverEmail = (
  recipes: readonly RecipeCard[],
  siteUrl: string,
  theme: EmailTheme = 'dark'
): WeeklyMakeoverContent => {
  const colors = PALETTES[theme]
  return {
    subject: subjectFor(recipes),
    html: `
    ${preheader(recipes)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${colors.background};font-family:${FONT};color:${colors.text}">
      <tr><td align="center" style="padding:32px 16px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
          <tr><td align="center">
            <a href="${escapeHtml(siteUrl)}"><img src="${escapeHtml(`${siteUrl}/logo.png`)}" alt="Macro Makeovers" width="60" style="display:block;width:60px;height:auto;border:0"></a>
            <h1 style="margin:16px 0 4px;font-size:28px;line-height:1.2;font-weight:600;color:${colors.text}">${NEWSLETTER_NAME}</h1>
            <p style="margin:0;font-size:15px;color:${colors.muted}">${recipes.length === 1 ? "This week's makeover is live." : "This week's makeovers are live."}</p>
          </td></tr>
          ${recipes.map((recipe) => recipeCard(recipe, siteUrl, colors)).join('')}
          <tr><td align="center" style="padding-top:8px;color:${colors.muted}">${LIST_FOOTER_SLOT}</td></tr>
        </table>
      </td></tr>
    </table>
  `,
  }
}
