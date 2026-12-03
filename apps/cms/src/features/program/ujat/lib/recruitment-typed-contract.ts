import type {
  ProgramRecruitmentWindow,
  RecruitmentInterviewConfig,
  RecruitmentInterviewException,
  RecruitmentNoticeExposureTiming,
} from '@/types/domain'
import { announcementPublishedFromFormValue } from '@/features/program/shared/lib/participant-recruitment-form-options'
import type { ProgramDetailEditFormValues } from '@/features/program/shared/model/program-detail-edit-schema'
import { ujatTypedDate } from '@/features/program/ujat/lib/ujat-typed-detail'
import { toUjatVolunteerNoticeExposurePayload } from '@/features/template/lib/ujat-volunteer-notice-exposure'
import { ujatVolunteerRecruitInterviewNamespace } from '@/features/program/ujat/lib/ujat-recruit-volunteer-half-overlay'

export const UJAT_RECRUITMENT_VOLUNTEER_TARGET_CODES = [
  'elementary',
  'middle',
  'high',
  'university',
  'adult',
  '기타',
] as const

export type UjatRecruitmentVolunteerTargetCode =
  (typeof UJAT_RECRUITMENT_VOLUNTEER_TARGET_CODES)[number]

const VOLUNTEER_TARGET_SET = new Set<string>(UJAT_RECRUITMENT_VOLUNTEER_TARGET_CODES)

export type UjatRecruitmentTypedRequestFields = {
  announcementPublished?: boolean | null
  documentPassAnnouncementAt?: string | null
  documentPassAnnouncementMethod?: string | null
  finalPassAnnouncementAt?: string | null
  finalPassAnnouncementMethod?: string | null
  interviewMethod?: string | null
  volunteerTargetDetail?: string | null
  activityTerm?: string | null
  noticeExposureTiming?: RecruitmentNoticeExposureTiming | null
  volunteerTargets?: string[] | null
  remarksNotApplicable?: boolean | null
  interviewConfig?: RecruitmentInterviewConfig | null
  expectedRevision?: number | null
}

export function isRecruitmentNoticeExposureTiming(
  value: unknown
): value is RecruitmentNoticeExposureTiming {
  return value === 'start-day' || value === 'one-day-before' || value === 'one-week-before'
}

export function mapUjatVolunteerTargetsToApi(values: unknown): string[] | null {
  if (values == null) return null
  if (!Array.isArray(values)) return null
  const next = values
    .map(item => (typeof item === 'string' ? item.trim() : ''))
    .filter(item => VOLUNTEER_TARGET_SET.has(item))
  return next
}

export function parseRecruitmentInterviewConfig(
  value: unknown
): RecruitmentInterviewConfig | null | undefined {
  if (value === undefined) return undefined
  if (value == null) return null
  if (typeof value !== 'object' || Array.isArray(value)) return null
  const row = value as Record<string, unknown>
  const timeUnit =
    typeof row.timeUnit === 'number' && Number.isFinite(row.timeUnit)
      ? row.timeUnit
      : typeof row.timeUnit === 'string' && row.timeUnit.trim()
        ? Number(row.timeUnit)
        : undefined
  const exclusion =
    row.exclusionState != null &&
    typeof row.exclusionState === 'object' &&
    !Array.isArray(row.exclusionState)
      ? (row.exclusionState as RecruitmentInterviewConfig['exclusionState'])
      : undefined
  const exceptions = Array.isArray(row.exceptions)
    ? row.exceptions.flatMap(item => {
        if (item == null || typeof item !== 'object' || Array.isArray(item)) return []
        const exception = item as RecruitmentInterviewException
        return [exception]
      })
    : undefined
  return {
    schemaVersion: 1,
    ...(Array.isArray(row.selectedSlotKeys)
      ? { selectedSlotKeys: row.selectedSlotKeys.filter((key): key is string => typeof key === 'string') }
      : {}),
    ...(timeUnit != null && Number.isFinite(timeUnit) ? { timeUnit } : {}),
    ...(Array.isArray(row.interviewTimeRange)
      ? {
          interviewTimeRange: row.interviewTimeRange.filter(
            (item): item is string => typeof item === 'string'
          ),
        }
      : {}),
    ...(Array.isArray(row.specificUnavailableDates)
      ? {
          specificUnavailableDates: row.specificUnavailableDates.filter(
            (item): item is string => typeof item === 'string'
          ),
        }
      : {}),
    ...(Array.isArray(row.appliedUnavailableDates)
      ? {
          appliedUnavailableDates: row.appliedUnavailableDates.filter(
            (item): item is string => typeof item === 'string'
          ),
        }
      : {}),
    ...(exclusion ? { exclusionState: exclusion } : {}),
    ...(exceptions ? { exceptions } : {}),
  }
}

export function interviewConfigFromLegacyOverlay(
  overlay: Record<string, unknown> | undefined,
  namespace: string
): RecruitmentInterviewConfig | null {
  if (overlay == null) return null
  const prefix = `${namespace}.`
  const selectedSlotKeys = Array.isArray(overlay[`${prefix}selectedSlotKeys`])
    ? (overlay[`${prefix}selectedSlotKeys`] as unknown[]).filter(
        (item): item is string => typeof item === 'string'
      )
    : []
  const timeUnitRaw = overlay[`${prefix}timeUnit`]
  const timeUnit =
    typeof timeUnitRaw === 'number'
      ? timeUnitRaw
      : typeof timeUnitRaw === 'string'
        ? Number(timeUnitRaw)
        : undefined
  const interviewTimeRange = Array.isArray(overlay[`${prefix}interviewTimeRange`])
    ? (overlay[`${prefix}interviewTimeRange`] as unknown[]).filter(
        (item): item is string => typeof item === 'string'
      )
    : []
  const specificUnavailableDates = Array.isArray(overlay[`${prefix}specificUnavailableDates`])
    ? (overlay[`${prefix}specificUnavailableDates`] as unknown[]).filter(
        (item): item is string => typeof item === 'string'
      )
    : []
  const appliedUnavailableDates = Array.isArray(overlay[`${prefix}appliedUnavailableDates`])
    ? (overlay[`${prefix}appliedUnavailableDates`] as unknown[]).filter(
        (item): item is string => typeof item === 'string'
      )
    : []
  const exclusionRaw = overlay[`${prefix}exclusionState`]
  const exclusionState =
    exclusionRaw != null && typeof exclusionRaw === 'object' && !Array.isArray(exclusionRaw)
      ? {
          excludeSaturday: (exclusionRaw as { excludeSaturday?: boolean }).excludeSaturday === true,
          excludeSunday: (exclusionRaw as { excludeSunday?: boolean }).excludeSunday === true,
          excludeHoliday: (exclusionRaw as { excludeHoliday?: boolean }).excludeHoliday === true,
        }
      : undefined
  const exceptions: RecruitmentInterviewException[] = []
  for (const [key, value] of Object.entries(overlay)) {
    const match = key.match(new RegExp(`^${namespace.replace('.', '\\.')}\\.exception\\.(\\d+)\\.exceptionDate$`))
    if (!match) continue
    const id = match[1]
    const selected = overlay[`${namespace}.exception.${id}.selectedSlotKeys`]
    exceptions.push({
      id,
      exceptionDate: typeof value === 'string' ? value : String(value ?? ''),
      selectedSlotKeys: Array.isArray(selected)
        ? selected.filter((item): item is string => typeof item === 'string')
        : [],
    })
  }
  const empty =
    selectedSlotKeys.length === 0 &&
    interviewTimeRange.length === 0 &&
    specificUnavailableDates.length === 0 &&
    appliedUnavailableDates.length === 0 &&
    exclusionState == null &&
    exceptions.length === 0 &&
    timeUnit == null
  if (empty) return null
  return {
    schemaVersion: 1,
    selectedSlotKeys,
    ...(timeUnit != null && Number.isFinite(timeUnit) ? { timeUnit } : {}),
    interviewTimeRange,
    specificUnavailableDates,
    appliedUnavailableDates,
    ...(exclusionState ? { exclusionState } : {}),
    exceptions,
  }
}

export function interviewConfigToLegacyOverlayRecord(
  config: RecruitmentInterviewConfig | null | undefined,
  namespace: string
): Record<string, unknown> {
  if (config == null) return {}
  const prefix = `${namespace}.`
  const out: Record<string, unknown> = {
    [`${prefix}selectedSlotKeys`]: config.selectedSlotKeys ?? [],
    [`${prefix}timeUnit`]:
      config.timeUnit == null ? undefined : String(config.timeUnit),
    [`${prefix}interviewTimeRange`]: config.interviewTimeRange ?? [],
    [`${prefix}specificUnavailableDates`]: config.specificUnavailableDates ?? [],
    [`${prefix}appliedUnavailableDates`]: config.appliedUnavailableDates ?? [],
    [`${prefix}exclusionState`]: config.exclusionState ?? {
      excludeSaturday: false,
      excludeSunday: false,
      excludeHoliday: false,
    },
  }
  for (const exception of config.exceptions ?? []) {
    const id = exception.id?.trim() || String(Date.now())
    out[`${prefix}exception.${id}.exceptionDate`] = exception.exceptionDate ?? ''
    out[`${prefix}exception.${id}.selectedSlotKeys`] = exception.selectedSlotKeys ?? []
  }
  return out
}

/** Preserve an explicit empty RHF or canonical row value; only absence permits legacy fallback. */
function isBlankInterviewException(exception: RecruitmentInterviewException): boolean {
  const date = (exception as { exceptionDate?: unknown }).exceptionDate
  const slots = (exception as { selectedSlotKeys?: unknown }).selectedSlotKeys
  const hasDate = date != null && String(date).trim() !== ''
  const hasSlots =
    Array.isArray(slots) && slots.some(slot => slot != null && String(slot).trim() !== '')
  return !hasDate && !hasSlots
}

/**
 * 저장된(불러오는) 면접 설정에서 날짜도 슬롯도 없는 예외 일정을 뺀다.
 * 편집 화면은 이런 예외 일정을 그리지 않아 지울 수 없는데, 검증은 「날짜 없음」으로 막는다.
 * 담긴 값이 없으므로 불러올 때 버린다. 화면에서 방금 추가한 빈 블록은 여기를 거치지 않아 계속 검증된다.
 */
export function dropBlankInterviewExceptions<T>(config: T): T {
  if (config == null || typeof config !== 'object' || Array.isArray(config)) return config
  const exceptions = (config as { exceptions?: unknown }).exceptions
  if (!Array.isArray(exceptions)) return config
  const kept = exceptions.filter(
    item =>
      item == null ||
      typeof item !== 'object' ||
      Array.isArray(item) ||
      !isBlankInterviewException(item as RecruitmentInterviewException)
  )
  return kept.length === exceptions.length ? config : { ...config, exceptions: kept }
}

export function resolveUjatRecruitmentEditInterviewSeed(
  formConfig: unknown,
  rowConfig: RecruitmentInterviewConfig | null | undefined,
  legacyConfig: RecruitmentInterviewConfig | null | undefined
): RecruitmentInterviewConfig | null | undefined {
  const fromForm = parseRecruitmentInterviewConfig(formConfig)
  return dropBlankInterviewExceptions(
    fromForm !== undefined ? fromForm : rowConfig !== undefined ? rowConfig : legacyConfig
  )
}

export function overlayRecordToInterviewConfig(
  record: Record<string, unknown>,
  namespace: string
): RecruitmentInterviewConfig {
  return (
    interviewConfigFromLegacyOverlay(record, namespace) ?? {
      schemaVersion: 1,
      selectedSlotKeys: [],
      interviewTimeRange: [],
      specificUnavailableDates: [],
      appliedUnavailableDates: [],
      exceptions: [],
    }
  )
}

/**
 * Use the live edit bridge for the active half only. No shared template/store
 * fallback is allowed. A cleared bridge is an explicit empty configuration.
 * Preserve incomplete exception blocks so validation cannot silently discard
 * a missing date during overlay-to-row conversion.
 */
export function resolveUjatRecruitmentEditInterviewConfig(
  formConfig: unknown,
  half: 'h1' | 'h2',
  liveRecord: Record<string, unknown> | null
): unknown {
  if (liveRecord == null) return formConfig
  const namespace = ujatVolunteerRecruitInterviewNamespace(half)
  const prefix = `${namespace}.`
  const keys = Object.keys(liveRecord)
  if (keys.length > 0 && !keys.some(key => key.startsWith(prefix))) return formConfig

  const snapshot = { ...liveRecord }
  const exceptionPrefix = `${prefix}exception.`
  for (const key of keys) {
    if (!key.startsWith(exceptionPrefix)) continue
    const id = key.slice(exceptionPrefix.length).split('.')[0]
    if (!/^\d+$/.test(id)) continue
    const dateKey = `${exceptionPrefix}${id}.exceptionDate`
    if (!Object.prototype.hasOwnProperty.call(snapshot, dateKey)) snapshot[dateKey] = ''
  }
  return overlayRecordToInterviewConfig(snapshot, namespace)
}

export function interviewConfigHasSelectedSlots(
  config: RecruitmentInterviewConfig | null | undefined
): boolean {
  return Array.isArray(config?.selectedSlotKeys) && config.selectedSlotKeys.length > 0
}

export function resolveInterviewConfigForDisplay(
  row: ProgramRecruitmentWindow | undefined,
  overlay: Record<string, unknown> | undefined,
  half: 'h1' | 'h2'
): RecruitmentInterviewConfig | null {
  if (row && Object.prototype.hasOwnProperty.call(row, 'interviewConfig')) {
    return row.interviewConfig ?? null
  }
  return interviewConfigFromLegacyOverlay(
    overlay,
    ujatVolunteerRecruitInterviewNamespace(half)
  )
}

/** 폼 문자열 — 빈 값은 `""`(해당 행만 비움). `null`은 기존 유지라서 쓰지 않는다. */
function formClearableText(value: string | undefined): string | null {
  return value == null ? null : value.trim()
}

function formDateOnly(value: unknown): string | null {
  if (value == null) return null
  if (typeof value === 'string') return value.trim() || null
  return ujatTypedDate(value)
}

export function typedFieldsFromRecruitmentFormValues(
  values: ProgramDetailEditFormValues,
  kind: 'institution' | 'volunteer'
): UjatRecruitmentTypedRequestFields {
  if (kind === 'institution') {
    return {
      announcementPublished:
        announcementPublishedFromFormValue(values.participantRecruitmentAnnouncementPublished) ??
        null,
      remarksNotApplicable: values.participantRecruitmentNotesNotApplicable === 'not_applicable',
      // 기관 폼의 최종 합격자 발표일 → 수정 경로(adapters finalPassAnnouncementAt)와 동일
      finalPassAnnouncementAt: formDateOnly(values.resultAnnouncementDate),
      finalPassAnnouncementMethod: formClearableText(values.resultAnnouncementMethod),
    }
  }
  return {
    announcementPublished:
      announcementPublishedFromFormValue(values.volunteerRecruitmentAnnouncementPublished) ?? null,
    noticeExposureTiming:
      toUjatVolunteerNoticeExposurePayload(values.volunteerRecruitmentNoticeExposure) ?? null,
    volunteerTargets: mapUjatVolunteerTargetsToApi(values.volunteerTargets),
    volunteerTargetDetail: formClearableText(values.volunteerTargetDetail),
    remarksNotApplicable: values.volunteerRecruitmentNotesNotApplicable === 'not_applicable',
    documentPassAnnouncementAt: formDateOnly(values.documentPassAnnouncementDate),
    documentPassAnnouncementMethod: formClearableText(values.documentPassAnnouncementMethod),
    finalPassAnnouncementAt: formDateOnly(values.finalPassAnnouncementDate),
    finalPassAnnouncementMethod: formClearableText(values.finalPassAnnouncementMethod),
    interviewMethod: formClearableText(values.interviewMethod),
    interviewConfig: parseRecruitmentInterviewConfig(values.volunteerInterviewConfig) ?? null,
  }
}

export function assignUjatTypedRecruitmentRequestFields(
  body: Record<string, unknown>,
  row: ProgramRecruitmentWindow,
  audience: 'participant' | 'volunteer'
): void {
  if (row.announcementPublished != null) body.announcementPublished = row.announcementPublished
  if (row.remarksNotApplicable != null) body.remarksNotApplicable = row.remarksNotApplicable
  if (row.contentRevision != null) body.expectedRevision = row.contentRevision
  // 기관·봉사자 모두 최종 발표일을 보낸다 (생성·수정 경로 동일)
  if (row.finalPassAnnouncementAt !== undefined) {
    body.finalPassAnnouncementAt = row.finalPassAnnouncementAt
  }
  if (row.finalPassAnnouncementMethod !== undefined) {
    body.finalPassAnnouncementMethod = row.finalPassAnnouncementMethod
  }
  if (audience !== 'volunteer') return
  if (row.documentPassAnnouncementAt !== undefined) {
    body.documentPassAnnouncementAt = row.documentPassAnnouncementAt
  }
  if (row.documentPassAnnouncementMethod !== undefined) {
    body.documentPassAnnouncementMethod = row.documentPassAnnouncementMethod
  }
  if (row.interviewMethod !== undefined) {
    body.interviewMethod = row.interviewMethod
  }
  if (row.volunteerTargetDetail !== undefined) {
    body.volunteerTargetDetail = row.volunteerTargetDetail
  }
  if (row.activityTerm !== undefined) body.activityTerm = row.activityTerm
  if (row.noticeExposureTiming !== undefined) {
    body.noticeExposureTiming = row.noticeExposureTiming
  }
  if (row.volunteerTargets !== undefined) body.volunteerTargets = row.volunteerTargets
  if (row.interviewConfig !== undefined) body.interviewConfig = row.interviewConfig
}

export function readUjatTypedRecruitmentWindowFields(
  row: Record<string, unknown>
): Partial<ProgramRecruitmentWindow> {
  const next: Partial<ProgramRecruitmentWindow> = {}
  if ('announcementPublished' in row && typeof row.announcementPublished === 'boolean') {
    next.announcementPublished = row.announcementPublished
  } else if (row.announcementPublished === null) {
    next.announcementPublished = null
  }
  if ('documentPassAnnouncementAt' in row) {
    next.documentPassAnnouncementAt =
      typeof row.documentPassAnnouncementAt === 'string' ? row.documentPassAnnouncementAt : null
  }
  if ('documentPassAnnouncementMethod' in row) {
    next.documentPassAnnouncementMethod =
      typeof row.documentPassAnnouncementMethod === 'string'
        ? row.documentPassAnnouncementMethod
        : null
  }
  if ('finalPassAnnouncementAt' in row) {
    next.finalPassAnnouncementAt =
      typeof row.finalPassAnnouncementAt === 'string' ? row.finalPassAnnouncementAt : null
  }
  if ('finalPassAnnouncementMethod' in row) {
    next.finalPassAnnouncementMethod =
      typeof row.finalPassAnnouncementMethod === 'string' ? row.finalPassAnnouncementMethod : null
  }
  if ('interviewMethod' in row) {
    next.interviewMethod = typeof row.interviewMethod === 'string' ? row.interviewMethod : null
  }
  if ('volunteerTargetDetail' in row) {
    next.volunteerTargetDetail =
      typeof row.volunteerTargetDetail === 'string' ? row.volunteerTargetDetail : null
  }
  if ('activityTerm' in row) {
    next.activityTerm = typeof row.activityTerm === 'string' ? row.activityTerm : null
  }
  if ('noticeExposureTiming' in row) {
    next.noticeExposureTiming = isRecruitmentNoticeExposureTiming(row.noticeExposureTiming)
      ? row.noticeExposureTiming
      : null
  }
  if ('volunteerTargets' in row) {
    next.volunteerTargets = mapUjatVolunteerTargetsToApi(row.volunteerTargets)
  }
  if ('remarksNotApplicable' in row && typeof row.remarksNotApplicable === 'boolean') {
    next.remarksNotApplicable = row.remarksNotApplicable
  } else if (row.remarksNotApplicable === null) {
    next.remarksNotApplicable = null
  }
  if ('interviewConfig' in row) {
    next.interviewConfig = parseRecruitmentInterviewConfig(row.interviewConfig) ?? null
  }
  if (typeof row.contentRevision === 'number' && Number.isFinite(row.contentRevision)) {
    next.contentRevision = row.contentRevision
  }
  return next
}
