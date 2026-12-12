import { logger } from '@/libs/Logger'
import { services } from '@/services'
import { refuseCron } from '@/utils/cronAuth'

export const maxDuration = 300

// Runs every morning after publish-recipes (vercel.json). Mondays start the week's email, and the
// other days only finish one that was cut short. Due recipes are published here too, so the email
// never goes out ahead of its recipe when the earlier run was missed.
export const GET = async (request: Request): Promise<Response> => {
  const refusal = refuseCron(request)
  if (refusal) return refusal

  try {
    const { published, failed } = await services.recipeService.publishDueRecipes()
    // Tomorrow's run tries again, rather than sending the week without its recipe
    if (failed.length > 0) {
      return Response.json({ published, failed }, { status: 500 })
    }
    const email = await services.newsletterService.sendWeeklyMakeover()
    return Response.json({ published, email })
  } catch (error) {
    logger.error('Weekly Makeover run failed', { error: String(error) })
    return Response.json({ error: 'The send did not finish.' }, { status: 500 })
  }
}
