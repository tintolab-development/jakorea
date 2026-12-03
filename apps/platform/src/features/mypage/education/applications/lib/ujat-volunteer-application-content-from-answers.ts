import {
  UJAT_PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS,
  UJAT_PROGRAM_APPLICATION_VOLUNTEER_APPLICATION_TYPE_OPTIONS,
  UJAT_PROGRAM_APPLICATION_VOLUNTEER_EDUCATION_EXPERIENCE_OPTION_IDS,
  UJAT_PROGRAM_APPLICATION_VOLUNTEER_GRADE_OPTIONS,
  UJAT_PROGRAM_APPLICATION_VOLUNTEER_PREFERRED_REGION_ITEMS,
  UJAT_PROGRAM_APPLICATION_VOLUNTEER_ROUTE_OPTIONS,
  UJAT_PROGRAM_APPLICATION_VOLUNTEER_ROUTE_OTHER_VALUE,
} from '@jakorea/form-schema/paragraph-ids/ujat-program-application-form-volunteer-draft'
import { formatDisplayClock, formatDisplayDate } from '@/shared/lib/format-display-date'
import type { EducationUjatVolunteerApplicationContent } from '../model/types'

const OVERLAY = {
  preferredRegion: 'ujatVolunteerApplication.preferredRegion',
  universityName: 'ujatVolunteerApplication.universityName',
  grade: 'ujatVolunteerApplication.grade',
  major: 'ujatVolunteerApplication.major',
  applicationRoute: 'ujatVolunteerApplication.applicationRoute',
  applicationRouteOther: 'ujatVolunteerApplication.applicationRouteOther',
  applicationType: 'ujatVolunteerApplication.applicationType',
  hasExperience: 'ujatVolunteerApplication.hasExperience',
  previousYear: 'ujatVolunteerApplication.previousYear',
  previousTerm: 'ujatVolunteerApplication.previousTerm',
} as const

const EMPTY: EducationUjatVolunteerApplicationContent = {
  preferredRegion: '',
  universityName: '',
  gradeLabel: '',
  major: '',
  educationExperienceLabel: '',
  applicationRouteLabel: '',
  applicationTypeLabel: '',
  previousTermLabel: '',
  interviewScheduleLabel: '',
  interviewAssignedLabel: '',
}

const REGION_CODE_TO_SLUG: Record<string, string> = {
  SEOUL: 'seoul',
  DAEGU: 'daegu',
  DAEJEON: 'daejeon',
  INCHEON: 'incheon',
  BUSAN: 'busan',
  GWANGJU: 'gwangju',
  GYEONGGI_SOUTH: 'gyeonggi-south',
  JEONBUK: 'jeonbuk-jeonju',
  JEONBUK_JEONJU: 'jeonbuk-jeonju',
  JEONJU: 'jeonbuk-jeonju',
}

const PREFERRED_REGION_SLUG_MARKER = '-preferred-region-'

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function readTrimmed(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

function pickDeep(answers: Record<string, unknown>, keys: readonly string[]): unknown {
  for (const key of keys) {
    if (key in answers && answers[key] != null && answers[key] !== '') return answers[key]
  }
  for (const nested of Object.values(answers)) {
    const record = asRecord(nested)
    if (!record) continue
    for (const key of keys) {
      if (key in record && record[key] != null && record[key] !== '') return record[key]
    }
  }
  return undefined
}

function unwrapChoice(raw: unknown): string {
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const text = unwrapChoice(item)
      if (text) return text
    }
    return ''
  }
  const record = asRecord(raw)
  if (record) {
    return (
      readTrimmed(record.label) ||
      readTrimmed(record.selectedLabel) ||
      readTrimmed(record.value) ||
      readTrimmed(record.id) ||
      unwrapChoice(record.selectedIds) ||
      unwrapChoice(record.optionIds)
    )
  }
  return readTrimmed(raw)
}

function regionItemSlug(id: string, marker: string): string {
  const index = id.lastIndexOf(marker)
  return index >= 0 ? id.slice(index + marker.length) : id
}

function mapRegionLabel(raw: unknown): string {
  const token = unwrapChoice(raw)
  if (!token) return ''
  const items = UJAT_PROGRAM_APPLICATION_VOLUNTEER_PREFERRED_REGION_ITEMS
  const byExact = items.find(item => item.id === token || item.label === token)
  if (byExact) return byExact.label

  const code = token.trim().toUpperCase().replace(/-/g, '_')
  const aliasSlug = REGION_CODE_TO_SLUG[code]
  const normalized = (aliasSlug ?? token.trim().toLowerCase().replace(/_/g, '-')).replace(/^-/, '')
  const bySlug = items.find(item => {
    const slug = regionItemSlug(item.id, PREFERRED_REGION_SLUG_MARKER)
    return slug === normalized || item.id.endsWith(normalized) || item.id.endsWith(`-${normalized}`)
  })
  return bySlug?.label ?? token
}

function isOpaqueScheduleToken(value: string): boolean {
  const trimmed = value.trim()
  return /^(interview-slot|schedule):/i.test(trimmed)
}

/** 면접 선택지 키 `interview-option:YYYY-MM-DDTHH:mm-HH:mm` (신청 폼 시각 그대로, 시간대 변환 없음) */
const INTERVIEW_OPTION_TOKEN = /^interview-option:(\d{4}-\d{2}-\d{2})T(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/i

/**
 * 면접 선택지 키를 「2026년 11월 16일(월) 04:00 ~ 04:30」 문구로 바꾼다.
 * 키 형식이 아니면 그대로 두고, 해석할 수 없는 키는 빈 문자열(내부 키를 화면에 내보내지 않음).
 */
function formatInterviewOptionToken(value: string): string {
  const trimmed = value.trim()
  if (!/^interview-option:/i.test(trimmed)) return trimmed
  const match = INTERVIEW_OPTION_TOKEN.exec(trimmed)
  if (!match) return ''
  const [, date, startHour, startMinute, endHour, endMinute] = match
  const dateLabel = formatDisplayDate(date)
  if (!dateLabel) return ''
  return `${dateLabel} ${formatDisplayClock(Number(startHour), Number(startMinute))} ~ ${formatDisplayClock(Number(endHour), Number(endMinute))}`
}

function mapInterviewSlotToken(raw: unknown): string {
  const record = asRecord(raw)
  if (record) {
    return (
      readTrimmed(record.label) ||
      readTrimmed(record.selectedLabel) ||
      mapInterviewSlotToken(record.value)
    )
  }
  const text = readTrimmed(raw)
  if (!text || isOpaqueScheduleToken(text)) return ''
  return formatInterviewOptionToken(text)
}

function mapInterviewScheduleLabel(raw: unknown): string {
  if (Array.isArray(raw)) {
    return raw.map(mapInterviewSlotToken).filter(Boolean).join('\n')
  }
  const record = asRecord(raw)
  if (!record) return mapInterviewSlotToken(raw)
  const summary = readTrimmed(record.summary)
  if (summary) {
    return summary
      .split('|')
      .map(part => part.trim())
      .filter(part => part && !isOpaqueScheduleToken(part))
      .map(formatInterviewOptionToken)
      .filter(Boolean)
      .join('\n')
  }
  if (Array.isArray(record.selectedLabels)) {
    const labels = record.selectedLabels
      .map(item => readTrimmed(item))
      .filter(label => label && !isOpaqueScheduleToken(label))
      .map(formatInterviewOptionToken)
      .filter(Boolean)
    if (labels.length > 0) return labels.join('\n')
  }
  return ''
}

function withUnit(value: string, unit: '기' | '년'): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  return trimmed.endsWith(unit) ? trimmed : `${trimmed}${unit}`
}

function withYearUnit(value: string): string {
  const year = value.trim().replace(/\s*년도?$/u, '')
  return year ? `${year}년도` : ''
}

function mapApplicationTypeLabel(raw: unknown): string {
  const token = unwrapChoice(raw)
  if (!token) return ''
  const option = UJAT_PROGRAM_APPLICATION_VOLUNTEER_APPLICATION_TYPE_OPTIONS.find(
    item => item.value === token.toLowerCase() || item.label === token,
  )
  return option?.label ?? token
}

/** 배정된 면접 시작 시각과 같은 슬롯의 문구. 시각 비교는 Instant 기준. */
function assignedInterviewLabel(slots: unknown, assignedStartAt: unknown): string {
  const assigned = readTrimmed(assignedStartAt)
  if (!assigned || !Array.isArray(slots)) return ''
  const assignedMs = Date.parse(assigned)
  if (!Number.isFinite(assignedMs)) return ''
  for (const slot of slots) {
    const record = asRecord(slot)
    const startMs = Date.parse(readTrimmed(record?.startAt))
    if (Number.isFinite(startMs) && startMs === assignedMs) return readTrimmed(record?.label)
  }
  return ''
}

function mapPreviousTermLabel(answers: Record<string, unknown>, paragraphId: string): string {
  const raw = pickDeep(answers, [OVERLAY.previousTerm, paragraphId, 'previousTerm', 'activityTerm'])
  const record = asRecord(raw)
  const termRaw = record
    ? readTrimmed(record.activityTerm) || readTrimmed(record.term) || readTrimmed(record.previousTerm)
    : readTrimmed(raw)
  const yearFromRecord = record
    ? readTrimmed(record.activityYear) || readTrimmed(record.previousYear) || readTrimmed(record.year)
    : ''
  const yearRaw =
    yearFromRecord ||
    readTrimmed(pickDeep(answers, [OVERLAY.previousYear, 'previousYear', 'activityYear']))
  // 시안: 「30기, 2023년도」
  return [withUnit(termRaw, '기'), withYearUnit(yearRaw)].filter(Boolean).join(', ')
}

function mapGradeLabel(raw: unknown): string {
  const token = unwrapChoice(raw)
  if (!token) return ''
  const byValue = UJAT_PROGRAM_APPLICATION_VOLUNTEER_GRADE_OPTIONS.find(
    item => item.value === token || item.label === token,
  )
  return byValue?.label ?? token
}

function mapExperienceLabel(raw: unknown): string {
  if (typeof raw === 'boolean') return raw ? '있음' : '없음'
  const token = unwrapChoice(raw).toLowerCase()
  if (!token) return ''
  if (
    token === 'yes' ||
    token === 'true' ||
    token === '있음' ||
    token === UJAT_PROGRAM_APPLICATION_VOLUNTEER_EDUCATION_EXPERIENCE_OPTION_IDS.yes
  ) {
    return '있음'
  }
  if (
    token === 'no' ||
    token === 'false' ||
    token === '없음' ||
    token === UJAT_PROGRAM_APPLICATION_VOLUNTEER_EDUCATION_EXPERIENCE_OPTION_IDS.no
  ) {
    return '없음'
  }
  return ''
}

function mapRouteLabel(routeRaw: unknown, otherRaw: unknown): string {
  const token = unwrapChoice(routeRaw)
  const other = readTrimmed(otherRaw)
  if (!token && !other) return ''
  const option = UJAT_PROGRAM_APPLICATION_VOLUNTEER_ROUTE_OPTIONS.find(
    item => item.value === token || item.label === token,
  )
  if (option?.value === UJAT_PROGRAM_APPLICATION_VOLUNTEER_ROUTE_OTHER_VALUE) {
    return other || option.label
  }
  if (option) return option.label
  if (token === '기타' || token === UJAT_PROGRAM_APPLICATION_VOLUNTEER_ROUTE_OTHER_VALUE) {
    return other || '기타'
  }
  return other ? `${token} ${other}`.trim() : token
}

export function hasUjatVolunteerApplicationProfile(
  content: EducationUjatVolunteerApplicationContent | undefined,
): boolean {
  if (!content) return false
  return Object.values(content).some(value => value.trim().length > 0)
}

/**
 * BE `interviewAvailabilitySlots[].label`만 읽는다(시간대 변환·포맷 없음).
 * 필드가 없거나(배포 전) 배열이 아니면 빈 배열. 같은 문구는 한 번만 둔다.
 */
export function interviewAvailabilityLabelsFromSlots(slots: unknown): string[] {
  if (!Array.isArray(slots)) return []
  const labels: string[] = []
  for (const slot of slots) {
    const label = readTrimmed(asRecord(slot)?.label)
    if (label && !labels.includes(label)) labels.push(label)
  }
  return labels
}

export function buildUjatVolunteerApplicationProfileFromAnswers(
  answers: Record<string, unknown> | null | undefined,
  options?: { interviewAvailabilitySlots?: unknown; assignedInterviewStartAt?: unknown },
): EducationUjatVolunteerApplicationContent | undefined {
  if (!answers) return undefined
  const ids = UJAT_PROGRAM_APPLICATION_FORM_VOLUNTEER_IDS
  const preferredRegion = mapRegionLabel(
    pickDeep(answers, [
      OVERLAY.preferredRegion,
      'preferredRegion',
      'preferredActivityRegion',
      ids.preferredRegion,
    ]),
  )
  const universityName =
    readTrimmed(pickDeep(answers, [OVERLAY.universityName, 'universityName'])) ||
    readTrimmed(asRecord(answers[ids.basicInfo])?.universityName)
  const gradeLabel =
    mapGradeLabel(pickDeep(answers, [OVERLAY.grade, 'gradeLabel', 'grade'])) ||
    mapGradeLabel(asRecord(answers[ids.basicInfo])?.gradeLabel) ||
    mapGradeLabel(asRecord(answers[ids.basicInfo])?.grade)
  const major =
    readTrimmed(pickDeep(answers, [OVERLAY.major, 'major'])) ||
    readTrimmed(asRecord(answers[ids.basicInfo])?.major)
  const educationExperienceLabel = mapExperienceLabel(
    pickDeep(answers, [
      OVERLAY.hasExperience,
      'hasEducationExperience',
      'educationExperienceYn',
      'educationExperience',
      ids.educationExperience,
    ]),
  )
  const routeToken = pickDeep(answers, [
    OVERLAY.applicationRoute,
    'applicationRouteLabel',
    'applicationRoute',
  ])
  const routeOther = pickDeep(answers, [OVERLAY.applicationRouteOther, 'applicationRouteOther'])
  const basic = asRecord(answers[ids.basicInfo])
  const applicationRouteLabel = mapRouteLabel(
    routeToken ?? basic?.applicationRouteLabel ?? basic?.applicationRoute,
    routeOther ?? basic?.applicationRouteOther,
  )

  const applicationTypeLabel = mapApplicationTypeLabel(
    pickDeep(answers, [OVERLAY.applicationType, 'applicationType']) ?? basic?.applicationType,
  )
  const previousTermLabel = mapPreviousTermLabel(answers, ids.previousTerm)
  // 정본은 BE 슬롯 문구. answers에는 `interview-slot:{id}` 키만 있어 화면 문구로 바꿀 수 없다.
  const slotLabels = interviewAvailabilityLabelsFromSlots(options?.interviewAvailabilitySlots)
  const interviewScheduleLabel =
    slotLabels.length > 0
      ? slotLabels.join('\n')
      : mapInterviewScheduleLabel(
          pickDeep(answers, [ids.interviewSchedule, 'interviewSchedule', 'interviewPreferredSlots']),
        )

  const content: EducationUjatVolunteerApplicationContent = {
    preferredRegion,
    universityName,
    gradeLabel,
    major,
    educationExperienceLabel,
    applicationRouteLabel,
    applicationTypeLabel,
    previousTermLabel,
    interviewScheduleLabel,
    interviewAssignedLabel:
      slotLabels.length > 0
        ? assignedInterviewLabel(options?.interviewAvailabilitySlots, options?.assignedInterviewStartAt)
        : '',
  }
  return hasUjatVolunteerApplicationProfile(content) ? content : undefined
}

export { EMPTY as EMPTY_UJAT_VOLUNTEER_APPLICATION_PROFILE }
