/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { toAwardListParams, toCertListParams, toHistoryListParams } from './mappers'

describe('history-awards-certs list mappers sort', () => {
  it('omits sort query for default business-date ordering', () => {
    expect(toHistoryListParams({})).not.toHaveProperty('sort')
    expect(toHistoryListParams({ sort: 'event' })).not.toHaveProperty('sort')
    expect(toAwardListParams({ sort: 'date' })).not.toHaveProperty('sort')
    expect(toCertListParams({ sort: 'date' })).not.toHaveProperty('sort')
  })

  it('maps created sort to CREATED_AT', () => {
    expect(toHistoryListParams({ sort: 'created' }).sort).toBe('CREATED_AT')
    expect(toAwardListParams({ sort: 'created' }).sort).toBe('CREATED_AT')
    expect(toCertListParams({ sort: 'created' }).sort).toBe('CREATED_AT')
  })
})