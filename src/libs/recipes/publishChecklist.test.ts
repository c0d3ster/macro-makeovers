import { describe, expect, it } from 'vitest'

import type { PublishCheck } from './publishChecklist'

import { publishChecklist } from './publishChecklist'

const build = (key: string, overrides: Record<string, unknown> = {}) =>
  ({ key, label: `${key} label`, isDefault: false, listed: true, ...overrides }) as never

const ITEMS = [
  { key: 'chicken', name: 'Chicken breast', grocers: { walmart: { productId: '1' } } },
  { key: 'tahini', name: 'Tahini' },
  { key: 'pita', name: 'Pita' },
]

const byId = (checks: PublishCheck[]) => Object.fromEntries(checks.map((check) => [check.id, check]))

describe('publishChecklist', () => {
  it('passes a recipe with lines, photos, and Walmart ids for everything', () => {
    const checks = publishChecklist({
      recipe: { basketLines: { chicken: 16 }, builds: [build('main'), build('beef')] },
      imageUrl: 'https://example.com/photo.png',
      buildImages: { beef: 'https://example.com/beef.png' },
      items: ITEMS,
    })

    expect(checks.every(({ ok }) => ok)).toBe(true)
  })

  it('blocks on missing basket lines and warns on the rest', () => {
    const checks = byId(
      publishChecklist({
        recipe: { builds: [build('main'), build('beef')] },
        buildImages: {},
        items: ITEMS,
      })
    )

    expect(checks['basket-lines']).toMatchObject({ ok: false, blocking: true })
    expect(checks.photo).toMatchObject({ ok: false, blocking: false })
    expect(checks['build-photos']?.detail).toBe('beef label shows the recipe photo.')
  })

  it('names items with no Walmart product id, build lines included', () => {
    const { walmart } = byId(
      publishChecklist({
        recipe: {
          basketLines: { chicken: 16, tahini: 4 },
          builds: [build('main'), build('wrap', { basketLines: { pita: 4, tahini: 0 } })],
        },
        imageUrl: 'x',
        buildImages: { wrap: 'y' },
        items: ITEMS,
      })
    )

    expect(walmart).toMatchObject({ ok: false, blocking: false })
    expect(walmart?.detail).toMatch(/^No Walmart product id for Tahini, Pita,/)
  })

  it('skips unlisted builds and the featured one when checking build photos', () => {
    const { 'build-photos': photos } = byId(
      publishChecklist({
        recipe: {
          basketLines: { chicken: 1 },
          builds: [build('filling', { listed: false }), build('main', { isDefault: true })],
        },
        imageUrl: 'x',
        buildImages: {},
        items: ITEMS,
      })
    )

    expect(photos?.ok).toBe(true)
  })
})
