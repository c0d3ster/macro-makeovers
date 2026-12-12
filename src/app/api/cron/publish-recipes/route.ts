import { services } from '@/services'
import { refuseCron } from '@/utils/cronAuth'

// Runs every morning (vercel.json) and publishes the drafts scheduled for today
export const GET = async (request: Request): Promise<Response> => {
  const refusal = refuseCron(request)
  if (refusal) return refusal

  const result = await services.recipeService.publishDueRecipes()
  return Response.json(result, { status: result.failed.length > 0 ? 500 : 200 })
}
