/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { formatMemberLoginFailureReason } from '@/entities/member-login-log/lib/format-failure-reason'
import { formatMemberLoginResult } from '@/entities/member-login-log/lib/format-login-result'
import { formatMemberLoginRecordType } from '@/entities/member-login-log/lib/format-record-type'
import {
  mapMemberLoginsPageToDomain,
  toMemberLoginsExportParams,
  toMemberLoginsParams,
} from './mappers'

describe('member-login-log mappers', () => {
  it('기존 응답은 신규 필드를 null 로 두고 성공으로 추정하지 않는다', () => {
    const mapped = mapMemberLoginsPageToDomain({
      items: [
        {
          id: 1,
          audience: 'ADMIN',
          name: '관리자',
          loginId: 'admin@test',
          loggedAt: '2026-12-01T00:00:00+09:00',
          ip: '127.0.0.1',
        },
      ],
      totalCount: 1,
    })
    const row = mapped.rows[0]
    expect(row?.name).toBe('관리자')
    expect(row?.result).toBeNull()
    expect(row?.successYn).toBeNull()
    expect(row?.recordType).toBeNull()
    expect(formatMemberLoginResult(row?.result)).toBe('미확인')
    expect(formatMemberLoginResult(row?.result)).not.toMatch(/성공|실패/)
  })

  it('로그인 성공·실패·잠금·MFA 실패·미확인을 구분한다', () => {
    const mapped = mapMemberLoginsPageToDomain({
      items: [
        { id: 1, result: 'SUCCESS', successYn: true, recordType: 'AUTHENTICATION_ATTEMPT' },
        { id: 2, result: 'FAILURE', successYn: false, failureReason: 'INVALID_CREDENTIALS' },
        { id: 3, result: 'ACCOUNT_LOCKED', successYn: false, failureReason: 'ACCOUNT_LOCKED' },
        { id: 4, result: 'MFA_FAILED', successYn: false, failureReason: 'MFA_FAILED' },
        { id: 5, result: 'UNKNOWN', successYn: null, recordType: 'LEGACY_OR_OBSERVED' },
        { id: 6, result: 'WEIRD', successYn: null },
      ],
      totalCount: 6,
    })
    expect(mapped.rows.map(row => formatMemberLoginResult(row.result))).toEqual([
      '성공',
      '실패',
      '계정 잠금',
      'MFA 인증 실패',
      '미확인',
      '미확인',
    ])
    expect(mapped.rows[4]?.successYn).toBeNull()
    expect(formatMemberLoginRecordType(mapped.rows[0]?.recordType)).toBe('인증 시도')
    expect(formatMemberLoginRecordType(mapped.rows[4]?.recordType)).toBe('기존 기록/관측')
    expect(formatMemberLoginFailureReason(mapped.rows[1]?.failureReason)).toBe('인증 정보 불일치')
    expect(formatMemberLoginFailureReason('CUSTOM_REASON')).toBe('CUSTOM_REASON')
  })

  it('목록과 엑셀에 동일한 검색 조건을 전달한다', () => {
    const filter = {
      audience: 'user' as const,
      name: '홍길동',
      loginId: 'hong',
      from: '2026-12-01',
      to: '2026-12-16',
    }
    expect(toMemberLoginsParams(filter)).toMatchObject({
      audience: 'USER',
      name: '홍길동',
      loginId: 'hong',
      from: '2026-12-01',
      to: '2026-12-16',
    })
    expect(toMemberLoginsExportParams(filter)).toEqual({
      audience: 'USER',
      name: '홍길동',
      loginId: 'hong',
      from: '2026-12-01',
      to: '2026-12-16',
    })
    expect(toMemberLoginsExportParams(filter)).not.toHaveProperty('result')
  })
})
