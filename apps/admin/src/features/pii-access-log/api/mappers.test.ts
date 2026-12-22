/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { formatPiiAccessAction } from '@/entities/pii-access-log/lib/format-action'
import { displayLogField } from '@/features/logs/shared/lib/display-log-field'
import {
  mapPrivacyAccessPageToDomain,
  toPrivacyAccessExportParams,
  toPrivacyAccessParams,
} from './mappers'

describe('pii-access-log mappers', () => {
  it('조회·수정·삭제·다운로드를 조회 행위로 바꾸지 않는다', () => {
    const mapped = mapPrivacyAccessPageToDomain({
      items: [
        { id: 1, action: 'PII_READ', adminId: 9, adminRoleCode: 'MASTER', targetType: 'TALENT_APPLICATION', targetId: '11', traceId: 't1' },
        { id: 2, action: 'PII_UNMASK' },
        { id: 3, action: 'PII_UPDATE' },
        { id: 4, action: 'PII_DELETE' },
        { id: 5, action: 'PII_FILE_DOWNLOAD' },
        { id: 6, action: 'UNKNOWN_ACTION' },
      ],
      totalCount: 6,
    })
    expect(mapped.rows.map(row => formatPiiAccessAction(row.action))).toEqual([
      '개인정보 조회',
      '마스킹 해제',
      '개인정보 수정',
      '개인정보 삭제',
      '개인정보 파일 다운로드',
      'UNKNOWN_ACTION',
    ])
    expect(mapped.rows[0]?.adminId).toBe(9)
    expect(mapped.rows[0]?.adminRoleCode).toBe('MASTER')
    expect(mapped.rows[0]?.targetType).toBe('TALENT_APPLICATION')
    expect(mapped.rows[0]?.targetId).toBe('11')
    expect(mapped.rows[0]?.traceId).toBe('t1')
  })

  it('처리 유형·대상 유형 필터를 목록과 엑셀에 동일하게 전달한다', () => {
    const filter = {
      accessorName: '관리자',
      action: 'PII_DELETE' as const,
      targetType: 'TALENT_APPLICATION',
      targetName: '홍길동',
    }
    expect(toPrivacyAccessParams(filter)).toMatchObject({
      adminName: '관리자',
      action: 'PII_DELETE',
      targetType: 'TALENT_APPLICATION',
      targetName: '홍길동',
    })
    expect(toPrivacyAccessExportParams(filter)).toEqual({
      adminName: '관리자',
      action: 'PII_DELETE',
      targetType: 'TALENT_APPLICATION',
      targetName: '홍길동',
    })
    expect(displayLogField(null)).toBe('-')
  })
})
