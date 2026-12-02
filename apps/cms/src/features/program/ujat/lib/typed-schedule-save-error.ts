import {
  extractApiErrorDetails,
  readApiErrorAlertMessage,
} from '@/shared/lib/extract-api-error-message'

const FALLBACK = '교육 일정 정보가 올바르지 않습니다. 입력한 날짜와 시간을 확인해 주세요.'

const SEMESTER_LABEL: Record<string, string> = {
  FIRST_HALF: '상반기',
  SECOND_HALF: '하반기',
}

function responseData(error: unknown): unknown {
  if (!error || typeof error !== 'object' || !('response' in error)) return undefined
  return (error as { response?: { data?: unknown } }).response?.data
}

/**
 * UJAT 교육 일정 저장 실패(`UJAT_TYPED_SCHEDULE_DATE_MISMATCH`·`UJAT_TYPED_DETAIL_INVALID`) 안내 문구.
 * 서버 문구를 그대로 쓰고, details가 있으면 문제가 된 행과 날짜를 덧붙인다(BE #241).
 */
export function formatUjatTypedScheduleSaveError(error: unknown): string {
  const message = readApiErrorAlertMessage(error, FALLBACK)
  const details = extractApiErrorDetails(responseData(error))
  const semester = SEMESTER_LABEL[details.semesterType ?? ''] ?? ''
  const educationName = details.educationName?.trim() ?? ''
  const rowName = educationName.startsWith(semester)
    ? educationName
    : [semester, educationName].filter(Boolean).join(' ')
  const planRange =
    details.planDates?.trim() ||
    [details.planStartDate, details.planEndDate]
      .filter((value): value is string => Boolean(value?.trim()))
      .filter((value, index, all) => all.indexOf(value) === index)
      .join(' ~ ')
  const lines = [
    rowName ? `교육: ${rowName}` : '',
    details.scheduleDate?.trim() ? `실제 일정 날짜: ${details.scheduleDate.trim()}` : '',
    planRange ? `교육 계획 날짜: ${planRange.split(',').map(value => value.trim()).join(', ')}` : '',
  ].filter(Boolean)
  return lines.length > 0 ? `${message}\n\n${lines.join('\n')}` : message
}
