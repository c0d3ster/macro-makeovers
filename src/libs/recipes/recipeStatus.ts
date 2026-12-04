// Whether a recipe is on the public site. Drafts are visible to the owner only.
export type RecipeStatus = 'draft' | 'published'

// Publishing needs basket lines, so every live recipe can go in the basket
export class RecipeNotShoppableError extends Error {
  constructor() {
    super('Add basket lines before publishing, so the recipe can go in the basket.')
    this.name = 'RecipeNotShoppableError'
  }
}
