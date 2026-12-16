/** `subjectCount`는 내부 신청 ID 배열의 개수다. 화면 라벨은 신청 ID 수. */
export const FILE_DOWNLOAD_SUBJECT_COUNT_LABEL = '신청 ID 수'

/** null 은 미확인, 0 은 실제 0건. 서로 바꾸지 않는다. */
export function formatLogNullableCount(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '-'
  return String(value)
}

/** 점검 대상 표시. 알림 발송·읽음·점검 완료와 구분한다. */
export function formatFileDownloadReviewRequired(reviewRequired: boolean | null | undefined): string {
  return reviewRequired === true ? '점검 대상' : '-'
}
