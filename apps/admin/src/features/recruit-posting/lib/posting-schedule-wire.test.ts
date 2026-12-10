/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import {
  readApiHadRecruitTimePair,
  resolvePublishedTimeForWire,
  resolveRecruitTimesForWire,
  shouldEnforceMinuteStep,
} from './posting-schedule-wire'

describe('resolvePublishedTimeForWire', () => {
  it('create always sends clock including midnight', () => {
    expect(
      resolvePublishedTimeForWire(
        { hour: 0, minute: 0 },
        { mode: 'create', apiHadPublishedTime: false, publishedClockConfirmed: false },
      ),
    ).toBe('00:00:00')
  })

  it('edit legacy omit until user confirms clock', () => {
    expect(
      resolvePublishedTimeForWire(
        { hour: 12, minute: 30 },
        { mode: 'edit', apiHadPublishedTime: false, publishedClockConfirmed: false },
      ),
    ).toBeUndefined()
    expect(
      resolvePublishedTimeForWire(
        { hour: 0, minute: 0 },
        { mode: 'edit', apiHadPublishedTime: false, publishedClockConfirmed: true },
      ),
    ).toBe('00:00:00')
  })

  it('edit preserves explicit midnight from API', () => {
    expect(
      resolvePublishedTimeForWire(
        { hour: 0, minute: 0 },
        { mode: 'edit', apiHadPublishedTime: true, publishedClockConfirmed: false },
      ),
    ).toBe('00:00:00')
  })
})

describe('resolveRecruitTimesForWire', () => {
  it('sends paired times when confirmed', () => {
    expect(
      resolveRecruitTimesForWire(
        { hour: 0, minute: 0 },
        { hour: 18, minute: 0 },
        { mode: 'edit', apiHadRecruitTimePair: false, recruitClockConfirmed: true },
      ),
    ).toEqual({ recruitStartTime: '00:00:00', recruitEndTime: '18:00:00' })
  })

  it('omits pair on legacy title-only edit', () => {
    expect(
      resolveRecruitTimesForWire(
        { hour: 9, minute: 0 },
        { hour: 18, minute: 0 },
        { mode: 'edit', apiHadRecruitTimePair: false, recruitClockConfirmed: false },
      ),
    ).toEqual({})
  })
})

describe('shouldEnforceMinuteStep', () => {
  it('skips step when legacy seed unchanged (e.g. 23:59 stored)', () => {
    expect(shouldEnforceMinuteStep('edit', true, false, true)).toBe(false)
  })
})

describe('readApiHadRecruitTimePair', () => {
  it('requires both fields from API', () => {
    expect(readApiHadRecruitTimePair({ recruitStartTime: '09:00:00' })).toBe(false)
    expect(
      readApiHadRecruitTimePair({
        recruitStartTime: '09:00:00',
        recruitEndTime: '18:00:00',
      }),
    ).toBe(true)
  })
})