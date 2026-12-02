import customInstance from '@/shared/api/orval-mutator'

/** Aggregate-only contract from JABACK#249. Never carry application/member IDs. */
export type UjatInterviewSelectedSlot = Readonly<{
  date: string
  startTime: string
  endTime: string
  applicantCount: number
}>

const REMOVED_SLOT_CODE = 'UJAT_INTERVIEW_SELECTED_SLOT_REMOVED'
const CLOCK = /^(?:[01]\d|2[0-3]):[0-5]\d$/

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

/** Distinguish a verified empty result from an invalid/unavailable result. */
function parseSlots(value: unknown): UjatInterviewSelectedSlot[] | null {
  if (!Array.isArray(value)) return null
  const seen = new Set<string>()
  const slots: UjatInterviewSelectedSlot[] = []
  for (const candidate of value) {
    const row = record(candidate)
    if (!row) return null
    const { date, startTime, endTime, applicantCount } = row
    if (!validDate(date) ||
        typeof startTime !== 'string' || !CLOCK.test(startTime) ||
        typeof endTime !== 'string' || !CLOCK.test(endTime) || endTime <= startTime ||
        typeof applicantCount !== 'number' || !Number.isSafeInteger(applicantCount) ||
        applicantCount < 1) return null
    const key = [date, startTime, endTime].join('|')
    if (seen.has(key)) return null
    seen.add(key)
    slots.push({ date, startTime, endTime, applicantCount })
  }
  return slots
}

/**
 * Only call for the canonical VOLUNTEER row of the active half.
 * A failed GET, old server, or malformed envelope must not unlock the editor.
 */
export async function fetchUjatInterviewSelectedSlots(
  programId: number,
  recruitmentId: number,
  signal?: AbortSignal
): Promise<UjatInterviewSelectedSlot[]> {
  if (!Number.isSafeInteger(programId) || programId <= 0 ||
      !Number.isSafeInteger(recruitmentId) || recruitmentId <= 0) {
    throw new Error('모집 정보를 다시 조회해 주세요.')
  }
  const response = record(await customInstance<unknown>({
    url: `/api/admin/programs/${programId}/recruitments/${recruitmentId}/interview-selected-slots`,
    method: 'GET',
    signal,
  }, { skipGlobalErrorAlert: true }))
  const slots = response?.success === true ? parseSlots(response.data) : null
  if (slots === null) throw new Error('선택된 면접 일정을 확인할 수 없습니다. 다시 조회해 주세요.')
  return slots
}

export type UjatInterviewSelectedSlotConflict = Readonly<{
  code: typeof REMOVED_SLOT_CODE
  /** null means the conflict is genuine but its display details are unavailable. */
  removedSlots: UjatInterviewSelectedSlot[] | null
}>

/** Recognize only the semantic HTTP 409; keep other errors on their original path. */
export function getUjatInterviewSelectedSlotConflict(error: unknown): UjatInterviewSelectedSlotConflict | null {
  const response = record(record(error)?.response)
  if (response?.status !== 409) return null
  const body = record(response.data)
  const detail = record(body?.error)
  if (body?.success !== false || detail?.code !== REMOVED_SLOT_CODE) return null
  const slots = parseSlots(record(detail.details)?.removedSlots)
  return {
    code: REMOVED_SLOT_CODE,
    removedSlots: slots && slots.length > 0 ? slots : null,
  }
}
