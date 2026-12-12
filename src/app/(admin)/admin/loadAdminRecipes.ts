import { notFound } from 'next/navigation'

import type { BasketItemRecord } from '@/libs/basket/BasketRepository'
import type { RecipeDetail, RecipeStatus } from '@/libs/recipes'
import type { AdminRecipe } from '@/libs/recipes/RecipeRepository'
import type { PublishSchedule } from '@/services/RecipeService'
import type { RecipeImportInput } from '@/validations'

import { logger } from '@/libs/Logger'
import { isOwner } from '@/libs/supabase/owner'
import { services } from '@/services'

type EditableRecipeData = {
  status: RecipeStatus
  imageUrl?: string
  // Each build's own photo by key
  buildImages: Record<string, string>
  recipe: RecipeImportInput
}

// These read drafts through a connection that bypasses RLS. The admin layout already turns
// non-owners away, but a layout does not re-run on every navigation, so each read checks too.
const requireOwner = async (): Promise<void> => {
  if (!(await isOwner())) notFound()
}

// Drafts and published recipes together, newest edit first
export const loadAdminRecipes = async (): Promise<AdminRecipe[]> => {
  await requireOwner()
  return services.recipeService.getAdminRecipes()
}

// A recipe as its public page would show it, drafts included, or undefined when the id is
// unknown or the recipe has no makeover build to lead with
export const loadRecipePreview = async (
  id: string
): Promise<{ status: RecipeStatus; recipe: RecipeDetail } | undefined> => {
  await requireOwner()
  return services.recipeService.getRecipePreview(id)
}

// The stored recipe in import shape, or undefined when the id is unknown
export const loadEditableRecipe = async (
  id: string
): Promise<EditableRecipeData | undefined> => {
  await requireOwner()

  const editable = await services.recipeService.getEditableRecipe(id)
  if (!editable) return undefined

  // The service already validated the recipe against the import schema
  return {
    status: editable.status,
    imageUrl: editable.imageUrl,
    buildImages: editable.buildImages,
    recipe: editable.recipe as RecipeImportInput,
  }
}

// When a draft goes live, and the next open week to suggest. Undefined when it can't be loaded, so
// the editor still opens without scheduling.
export const loadPublishSchedule = async (
  id: string
): Promise<PublishSchedule | undefined> => {
  await requireOwner()
  try {
    return await services.recipeService.getPublishSchedule(id)
  } catch (error) {
    logger.error('Could not load the publish schedule', { id, error })
    return undefined
  }
}

// The basket price book, for the editor's shopping list. Empty when it can't be loaded, so the
// rest of the editor still works and saved lines are kept.
export const loadBasketItems = async (): Promise<BasketItemRecord[]> => {
  await requireOwner()
  try {
    return await services.basketService.listItems()
  } catch (error) {
    logger.error('Could not load basket items for the editor', { error })
    return []
  }
}
