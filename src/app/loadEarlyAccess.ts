import { hasPaidAccess, SubscriptionRepository } from '@/libs/billing'
import { logger } from '@/libs/Logger'
import { isSupabaseConfigured } from '@/libs/supabase/client'
import { isOwner } from '@/libs/supabase/owner'
import { getAuthId } from '@/libs/supabase/server'

const subscriptionRepository = new SubscriptionRepository()

// Whether the visitor sees scheduled recipes in the grid and search before they go live: paid
// members and the owner. A failed lookup just shows the published recipes.
export const loadEarlyAccess = async (): Promise<boolean> => {
  if (!isSupabaseConfigured()) return false
  try {
    const authId = await getAuthId()
    if (!authId) return false
    if (await isOwner()) return true
    const grants = await subscriptionRepository.findByAuthId(authId)
    return hasPaidAccess({ isOwner: false, grants })
  } catch (error) {
    logger.error('Could not check early access', { error: String(error) })
    return false
  }
}
