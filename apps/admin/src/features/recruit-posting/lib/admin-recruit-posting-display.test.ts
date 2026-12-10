/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import {
  formatAdminPostingDateTimeDot,
  formatAdminRecruitPeriodListDot,
} from './admin-recruit-posting-display'

describe('formatAdminPostingDateTimeDot', () => {
  it('shows date only for legacy rows', () => {
    expect(formatAdminPostingDateTimeDot('2026-05-08', undefined)).toBe('2026.05.08')
  })

  it('shows clock when time exists including midnight', () => {
    expect(formatAdminPostingDateTimeDot('2026-05-08', '00:00:00')).toBe('2026.05.08 00:00')
    expect(formatAdminPostingDateTimeDot('2026-05-08', '12:30:00')).toBe('2026.05.08 12:30')
    expect(formatAdminPostingDateTimeDot('2026-05-08', '23:59:00')).toBe('2026.05.08 23:59')
  })
})

describe('formatAdminRecruitPeriodListDot', () => {
  it('formats paired range with optional times', () => {
    expect(
      formatAdminRecruitPeriodListDot(
        '2026-04-03',
        '2026-11-20',
        undefined,
        undefined,
      ),
    ).toBe('2026.04.03 ~ 2026.11.20')
    expect(
      formatAdminRecruitPeriodListDot(
        '2026-04-03',
        '2026-11-20',
        '09:00:00',
        '18:00:00',
      ),
    ).toBe('2026.04.03 09:00 ~ 2026.11.20 18:00')
  })
})