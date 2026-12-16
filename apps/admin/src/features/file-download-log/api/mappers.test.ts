/** @vitest-environment node */
import { describe, expect, it } from 'vitest'
import { formatFileDownloadClassification } from '@/entities/file-download-log/lib/format-classification'
import {
  FILE_DOWNLOAD_SUBJECT_COUNT_LABEL,
  formatFileDownloadReviewRequired,
  formatLogNullableCount,
} from '@/entities/file-download-log/lib/format-count'
import { formatFileDownloadDeliveryStage } from '@/entities/file-download-log/lib/format-delivery-stage'
import { mapFileDownloadsPageToDomain } from './mappers'

describe('file-download-log mappers', () => {
  it('미분류 파일을 개인정보 없음으로 표시하지 않고 알 수 없는 코드를 유지한다', () => {
    const mapped = mapFileDownloadsPageToDomain({
      items: [
        {
          id: 1,
          originalName: 'legacy.xlsx',
          classificationStatus: 'LEGACY_UNVERIFIED',
          containedPiiTypes: [],
          reviewRequired: false,
        },
        {
          id: 2,
          originalName: 'unclassified.pdf',
          classificationStatus: 'UNCLASSIFIED_CONTENT',
          containedPiiTypes: [],
        },
        {
          id: 3,
          originalName: 'export.xlsx',
          classificationStatus: 'SCHEMA_KNOWN',
          containedPiiTypes: ['NAME', 'PHONE_MASKED', 'NEW_CODE'],
          exportedRowCount: 10,
          subjectCount: 2,
          reviewRequired: true,
          deliveryStage: 'RESPONSE_PREPARED',
        },
      ],
      totalCount: 3,
    })
    expect(mapped.rows[0]?.containedPiiLabel).toBe('분류 미확인')
    expect(mapped.rows[0]?.containedPiiLabel).not.toContain('없음')
    expect(mapped.rows[1]?.containedPiiLabel).toBe('분류 미확인')
    expect(mapped.rows[2]?.containedPiiLabel).toBe('이름 · 연락처(마스킹) · NEW_CODE')
    expect(formatFileDownloadClassification(mapped.rows[0]?.classificationStatus)).toBe(
      '기존 기록·분류 미확인',
    )
    expect(formatFileDownloadDeliveryStage(mapped.rows[2]?.deliveryStage)).toBe('다운로드 응답 준비')
    expect(formatFileDownloadDeliveryStage('PRESIGNED_URL_ISSUED')).toBe('다운로드 URL 발급')
    expect(formatFileDownloadDeliveryStage('PRESIGNED_URL_ISSUED')).not.toContain('완료')
  })

  it('출력 행 수와 신청 ID 수의 null 과 0 을 구분한다', () => {
    const mapped = mapFileDownloadsPageToDomain({
      items: [
        { id: 1, exportedRowCount: null, subjectCount: null, reviewRequired: false },
        { id: 2, exportedRowCount: 0, subjectCount: 0, reviewRequired: false },
        { id: 3, exportedRowCount: 5, subjectCount: 2, reviewRequired: true },
      ],
      totalCount: 3,
    })
    expect(formatLogNullableCount(mapped.rows[0]?.exportedRowCount)).toBe('-')
    expect(formatLogNullableCount(mapped.rows[0]?.subjectCount)).toBe('-')
    expect(formatLogNullableCount(mapped.rows[1]?.exportedRowCount)).toBe('0')
    expect(formatLogNullableCount(mapped.rows[1]?.subjectCount)).toBe('0')
    expect(formatLogNullableCount(mapped.rows[2]?.exportedRowCount)).toBe('5')
    expect(formatLogNullableCount(mapped.rows[2]?.subjectCount)).toBe('2')
    expect(formatFileDownloadReviewRequired(mapped.rows[0]?.reviewRequired)).toBe('-')
    expect(formatFileDownloadReviewRequired(mapped.rows[2]?.reviewRequired)).toBe('점검 대상')
    expect(formatFileDownloadReviewRequired(false)).toBe('-')
    expect(FILE_DOWNLOAD_SUBJECT_COUNT_LABEL).toBe('신청 ID 수')
    expect(FILE_DOWNLOAD_SUBJECT_COUNT_LABEL).not.toMatch(/고유|정보주체|없음/)
  })
})
