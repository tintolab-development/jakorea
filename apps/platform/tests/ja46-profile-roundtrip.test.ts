import { describe, it } from 'vitest'

/**
 * These existing assertion-based selfchecks import application modules using
 * Vite's aliases and extensionless resolution. Execute every assertion inside
 * Vitest rather than changing the production imports or the global Node loader.
 */
describe('JA-46 profile grade roundtrip', () => {
  it('preserves existing admin-registered profile mapping and all university grade values', async () => {
    await import('../src/features/auth/admin-registered/lib/map-profile-update.selfcheck')
  })

  it('preserves existing settings mapping and all university grade values', async () => {
    await import('../src/features/mypage/settings/lib/map-edit.selfcheck')
  })
})
