import type { MetadataRoute } from 'next'

import { getBaseUrl } from '@/utils/Env'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Draft links are for the people they're sent to
      disallow: ['/profile/', '/recipes/drafts/'],
    },
    sitemap: `${getBaseUrl()}/sitemap.xml`,
  }
}
