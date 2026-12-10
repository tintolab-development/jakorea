/** @vitest-environment node */
import { describe, expect, it } from 'vitest'

describe('careers mappers selfcheck', () => {
  it('runs embedded selfcheck assertions', async () => {
    await import('../src/features/careers/api/mappers.selfcheck.ts')
    expect(true).toBe(true)
  })
})