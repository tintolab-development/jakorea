import { isUnclassifiedFileDownload } from './format-classification'

const CONTAINED_PII_LABELS: Record<string, string> = {
  RESIDENT_REGISTRATION_NUMBER: '주민등록번호',
  ACCOUNT_NUMBER: '계좌번호',
  NAME: '이름',
  COMPANY: '회사명',
  DEPARTMENT_TITLE: '부서/직함',
  PHONE_MASKED: '연락처(마스킹)',
  EMAIL_MASKED: '이메일(마스킹)',
  PARTICIPATION_HISTORY: '참여 이력',
  JOB_INTEREST: '관심 직무',
  CAREER_TYPE: '경력 유형',
  ADMIN_ID: '관리자 ID',
  SUBJECT_ID: '대상 ID',
  IP_ADDRESS: 'IP',
  ACCESS_PURPOSE: '접근 목적',
  FILE_NAME: '파일명',
  SOURCE_ID: '출처 ID',
  LOGIN_ID: '로그인 ID',
  ACCOUNT_ID: '계정 ID',
  USER_AGENT: 'User-Agent',
  PERMISSION_CODE: '권한 코드',
  LEGACY_ERROR_TEXT_UNVERIFIED: '기존 오류 원문(미검증)',
}

export function parseLogContainedPiiTypes(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .map(item => item.trim())
    .filter(Boolean)
}

export function formatLogContainedPiiType(code: string): string {
  return CONTAINED_PII_LABELS[code] ?? code
}

/**
 * 알 수 없는 코드를 버리지 않는다.
 * 미분류·기존 미검증을 개인정보 없음으로 표시하지 않는다.
 */
export function formatLogContainedPiiLabel(
  types: readonly string[],
  classificationStatus: string | null | undefined,
): string {
  if (types.length > 0) {
    return types.map(formatLogContainedPiiType).join(' · ')
  }
  if (isUnclassifiedFileDownload(classificationStatus)) {
    return '분류 미확인'
  }
  if (classificationStatus?.trim() === 'SCHEMA_KNOWN') {
    return '스키마 기준 분류 · 포함 유형 미기재'
  }
  return '분류 미확인'
}
