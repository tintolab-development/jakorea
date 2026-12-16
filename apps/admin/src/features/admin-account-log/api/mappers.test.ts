/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { formatAdminAccountActionLabel } from '@/entities/admin-account-log/lib/format-action-label'
import { formatAdminAccountRecordType } from '@/entities/admin-account-log/lib/format-record-type'
import { formatAdminAccountStringList } from '@/entities/admin-account-log/lib/format-string-list'
import {
  mapAdminAccountActionsPageToDomain,
  toAdminAccountActionsExportParams,
  toAdminAccountActionsParams,
} from './mappers'

describe('admin-account-log mappers', () => {
  it('처리자와 대상자를 분리하고 기존 기록의 대상자를 복사하지 않는다', () => {
    const mapped = mapAdminAccountActionsPageToDomain({
      items: [
        {
          id: 1,
          name: '처리자',
          loginId: 'actor@test',
          actionType: 'password_change',
          processedAt: '2026-12-01T00:00:00+09:00',
          ip: '10.0.0.1',
          recordType: 'LEGACY_UNVERIFIED',
          targetName: null,
          targetLoginId: null,
        },
        {
          id: 2,
          name: '처리자',
          loginId: 'actor@test',
          actionType: 'mfa_reissue',
          processedAt: '2026-12-02T00:00:00+09:00',
          ip: '10.0.0.2',
          recordType: 'AUTHORITATIVE_CMS',
          actorAdminId: 11,
          targetAdminId: 22,
          targetName: '대상자',
          targetLoginId: 'target@test',
          changedFields: ['MFA'],
          beforeHomepagePermissions: ['HOMEPAGE_VIEW'],
          afterHomepagePermissions: ['HOMEPAGE_VIEW', 'HOMEPAGE_EDIT'],
        },
      ],
      totalCount: 2,
    })
    expect(mapped.rows[0]?.name).toBe('처리자')
    expect(mapped.rows[0]?.targetName).toBeNull()
    expect(mapped.rows[0]?.targetLoginId).toBeNull()
    expect(mapped.rows[1]?.targetName).toBe('대상자')
    expect(mapped.rows[1]?.targetLoginId).toBe('target@test')
    expect(formatAdminAccountActionLabel(mapped.rows[1]?.actionType)).toBe('MFA 재발급')
    expect(formatAdminAccountRecordType(mapped.rows[1]?.recordType)).toBe('CMS 원본')
    expect(formatAdminAccountStringList(mapped.rows[1]?.changedFields)).toBe('MFA')
    expect(formatAdminAccountStringList(mapped.rows[1]?.afterHomepagePermissions)).toBe(
      'HOMEPAGE_VIEW, HOMEPAGE_EDIT',
    )
  })

  it('목록과 엑셀에 대상자 검색 조건을 동일하게 전달한다', () => {
    const filter = {
      name: '처리자',
      loginId: 'actor',
      targetName: '대상자',
      targetLoginId: 'target',
      actionType: 'mfa_reissue' as const,
      from: '2026-12-01',
      to: '2026-12-16',
    }
    expect(toAdminAccountActionsParams(filter)).toMatchObject({
      name: '처리자',
      loginId: 'actor',
      targetName: '대상자',
      targetLoginId: 'target',
      actionType: 'mfa_reissue',
    })
    expect(toAdminAccountActionsExportParams(filter)).toEqual({
      name: '처리자',
      loginId: 'actor',
      targetName: '대상자',
      targetLoginId: 'target',
      actionType: 'mfa_reissue',
      from: '2026-12-01',
      to: '2026-12-16',
    })
  })
})
