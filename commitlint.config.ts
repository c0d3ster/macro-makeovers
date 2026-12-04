import type { UserConfig } from '@commitlint/types'

const Configuration: UserConfig = {
  extends: ['@commitlint/config-conventional'],
  ignores: [(message) => /^chore: bump /i.test(message)], // Ignore dependabot commits
}

export default Configuration
