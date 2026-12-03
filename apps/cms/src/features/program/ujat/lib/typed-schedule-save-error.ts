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

/** 화면이 서버 문구와 문제 행·날짜를 함께 안내하는 교육 일정 저장 오류 코드(BE #241). */
export const UJAT_TYPED_SCHEDULE_SAVE_DETAIL_ERROR_CODES: ReadonlySet<string> = new Set([
  'UJAT_TYPED_SCHEDULE_DATE_MISMATCH',
  'UJAT_TYPED_DETAIL_INVALID',
  'UJAT_TYPED_SCHEDULE_NOT_FOUND',
  'PROGRAM_SCHEDULE_LOCKED',
  'UJAT_VOLUNTEER_ALREADY_ASSIGNED_SAME_DAY',
  'UJAT_VOLUNTEER_NOT_ASSIGNABLE',
])

/** 서버 details가 없을 때 쓰는 FE 저장 문맥(실패한 행·실제 일정 날짜). */
export type UjatTypedScheduleSaveErrorContext = {
  semesterType?: string | null
  educationName?: string | null
  physicalDateById?: ReadonlyMap<number, string> | null
}

function rowLabel(semesterType: string | undefined | null, educationName: string | undefined | null): string {
  const semester = SEMESTER_LABEL[semesterType ?? ''] ?? ''
  const name = educationName?.trim() ?? ''
  return name.startsWith(semester) ? name : [semester, name].filter(Boolean).join(' ')
}

function physicalDate(
  scheduleId: string | undefined,
  physicalDateById: ReadonlyMap<number, string> | null | undefined
): string {
  const id = Number(scheduleId)
  return Number.isInteger(id) ? physicalDateById?.get(id) ?? '' : ''
}

/**
 * UJAT 교육 일정 저장 실패 안내 문구.
 * 서버 문구를 그대로 쓰고, 문제가 된 행과 날짜를 덧붙인다(BE #241).
 * details는 오류마다 다르다 — 없으면 FE 저장 문맥(실패한 행, scheduleId의 실제 일정 날짜)으로 채운다.
 * 내부 식별자(participantId·scheduleId·table)는 화면에 그대로 쓰지 않는다.
 */
export function formatUjatTypedScheduleSaveError(
  error: unknown,
  context: UjatTypedScheduleSaveErrorContext = {}
): string {
  const message = readApiErrorAlertMessage(error, FALLBACK)
  const details = extractApiErrorDetails(responseData(error))
  const rowName =
    rowLabel(details.semesterType, details.educationName) ||
    rowLabel(context.semesterType, context.educationName)
  const scheduleDate =
    details.scheduleDate?.trim() || physicalDate(details.scheduleId, context.physicalDateById)
  const planRange =
    details.planDates?.trim() ||
    [details.planStartDate, details.planEndDate]
      .filter((value): value is string => Boolean(value?.trim()))
      .filter((value, index, all) => all.indexOf(value) === index)
      .join(' ~ ') ||
    details.targetDate?.trim() ||
    ''
  const lines = [
    rowName ? `교육: ${rowName}` : '',
    scheduleDate ? `실제 일정 날짜: ${scheduleDate}` : '',
    planRange ? `교육 계획 날짜: ${planRange.split(',').map(value => value.trim()).join(', ')}` : '',
  ].filter(Boolean)
  return lines.length > 0 ? `${message}\n\n${lines.join('\n')}` : message
}
