import type { Buffer } from 'node:buffer'

import { createHash, timingSafeEqual } from 'node:crypto'

import { Env } from '@/libs/Env'

const digest = (value: string): Buffer =>
  createHash('sha256').update(value).digest()

// Vercel sends CRON_SECRET as a bearer token with every cron call. Returns the refusal, or
// undefined when the call may go ahead. Without a secret set, nobody can run the jobs.
export const refuseCron = (request: Request): Response | undefined => {
  if (!Env.CRON_SECRET) {
    return Response.json({ error: 'CRON_SECRET is not set.' }, { status: 503 })
  }
  const given = request.headers.get('authorization') ?? ''
  if (timingSafeEqual(digest(given), digest(`Bearer ${Env.CRON_SECRET}`))) {
    return undefined
  }
  return Response.json({ error: 'Unauthorized.' }, { status: 401 })
}
