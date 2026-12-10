/** @vitest-environment node */
import { describe, expect, it } from 'vitest'

describe('recruit-posting mappers selfcheck', () => {
  it('runs embedded selfcheck assertions', async () => {
    await import('./mappers.selfcheck.ts')
    expect(true).toBe(true)
  })
})