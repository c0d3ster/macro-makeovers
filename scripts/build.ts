// The Vercel build. Production applies pending Supabase migrations before building, so new code
// never goes live against an old schema. A failed migration fails the build, and the last
// deployment keeps serving. Preview and local builds never touch a hosted database.
//
// Migrations must work with the code already live, since it keeps serving while this runs: add
// columns and tables freely, but drop or rename one over two deploys.
import { execFileSync } from 'node:child_process'

const run = (command: string, args: string[], failure: string): void => {
  try {
    execFileSync(command, args, { stdio: 'inherit', shell: process.platform === 'win32' })
  } catch {
    console.error(failure)
    process.exit(1)
  }
}

if (process.env.VERCEL_ENV === 'production') {
  // A direct (session) connection from the Vercel Supabase integration. The transaction pooler
  // can't run migrations.
  const databaseUrl = process.env.POSTGRES_URL_NON_POOLING
  if (!databaseUrl) {
    console.error('POSTGRES_URL_NON_POOLING is not set, so migrations cannot run.')
    process.exit(1)
  }
  console.log('Applying Supabase migrations...')
  run(
    'pnpm',
    ['exec', 'supabase', 'db', 'push', `--remote=${databaseUrl}`, '--yes'],
    'Migrations failed, so the build stopped before deploying.'
  )
} else {
  console.log('Not a production build, so migrations are skipped.')
}

run('pnpm', ['run', 'build:next'], 'The Next.js build failed.')
