import type { GeminiApprovedTrainingRow } from '@/features/program/gemini/model/approved/types'
import { mapGeminiTrainingDateCandidates } from '@/features/program/gemini/lib/approved/training-date-candidates'
import type {
  GeminiInstitutionApplicationRow,
  GeminiInstitutionApprovalStatus,
} from '@/features/program/gemini/model/recruitment/institution-application-types'
import type { GeminiRecruitmentDetail } from '@/features/program/gemini/model/recruitment/detail-types'
import type { GeminiRecruitmentAddFormSnapshot } from '@/features/program/gemini/lib/recruitment/add-local-save'
import {
  GEMINI_RECRUITMENT_DEFAULT_EDUCATION_STRUCTURE,
  type GeminiRecruitmentEducationForm,
  type GeminiRecruitmentEducationStructure,
} from '@/features/program/gemini/lib/recruitment/add-form-options'
import type { GeminiRecruitmentInfoEditDraft } from '@/features/program/gemini/model/recruitment/info-edit-draft'
import type { GeminiRecruitmentRow } from '@/features/program/gemini/model/recruitment/types'
import type { GeminiApprovedTrainingItem } from '@/shared/api/generated/dashboard/schemas/geminiApprovedTrainingItem'
import type { GeminiOrganizationApplicationItem } from '@/shared/api/generated/dashboard/schemas/geminiOrganizationApplicationItem'
import type { GeminiRecruitmentDetailResponse } from '@/shared/api/generated/dashboard/schemas/geminiRecruitmentDetailResponse'
import type { GeminiRecruitmentItem } from '@/shared/api/generated/dashboard/schemas/geminiRecruitmentItem'
import type { ProgramCreateRequest } from '@/shared/api/generated/dashboard/schemas/programCreateRequest'
import { ProgramCreateRequestEducationStructure } from '@/shared/api/generated/dashboard/schemas/programCreateRequestEducationStructure'
import type { ProgramUpdateRequest } from '@/shared/api/generated/dashboard/schemas/programUpdateRequest'
import { ProgramUpdateRequestEducationStructure } from '@/shared/api/generated/dashboard/schemas/programUpdateRequestEducationStructure'
import {
  normalizeTargetLevelValue,
  parseTargetLevelsFromDisplayLabel,
} from '@/features/program/shared/lib/program-detail-info-constants'
import { GEMINI_VISITING_TRAINING_PROGRAM_TYPE } from './capabilities'
import { resolveGeminiPreferredLectureSchedule } from './preferred-lecture-schedule'

function toId(value: number | string | undefined): string {
  if (value == null) return ''
  return String(value)
}

function isDraftStatus(value?: string): boolean {
  const normalized = value?.trim().toUpperCase() ?? ''
  return normalized === 'DRAFT' || normalized === 'TEMPORARY' || normalized === 'TEMP'
}

function mapAnnouncementPublishedToDraftStatus(
  value: GeminiRecruitmentAddFormSnapshot['announcementPublished'] | undefined
): 'DRAFT' | 'PUBLISHED' | undefined {
  if (value === 'unpublished') return 'DRAFT'
  if (value === 'published') return 'PUBLISHED'
  return undefined
}

function optionalDate(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

function pickEarlierIso(a?: string, b?: string): string | undefined {
  if (!a) return b
  if (!b) return a
  const ta = Date.parse(a)
  const tb = Date.parse(b)
  if (Number.isNaN(ta)) return b
  if (Number.isNaN(tb)) return a
  return ta <= tb ? a : b
}

function pickLaterIso(a?: string, b?: string): string | undefined {
  if (!a) return b
  if (!b) return a
  const ta = Date.parse(a)
  const tb = Date.parse(b)
  if (Number.isNaN(ta)) return b
  if (Number.isNaN(tb)) return a
  return ta >= tb ? a : b
}

/**
 * Gemini 사업 운영 기간.
 * 기관 모집 기간만 넣으면 모집 종료 직후 에디터 이미지 PATCH가
 * PROGRAM_COMMON_INFO_EDIT_PERIOD_ENDED 로 거절된다.
 * 모집·연수 요청 기간을 모두 덮는 구간을 쓴다.
 */
function geminiBusinessPeriod(persist: {
  applicationPeriodStart?: string | null
  applicationPeriodEnd?: string | null
  trainingRequestPeriodStart?: string | null
  trainingRequestPeriodEnd?: string | null
}): { start?: string; end?: string } {
  const applicationStart = optionalDate(persist.applicationPeriodStart)
  const applicationEnd = optionalDate(persist.applicationPeriodEnd)
  const trainingStart = optionalDate(persist.trainingRequestPeriodStart)
  const trainingEnd = optionalDate(persist.trainingRequestPeriodEnd)
  return {
    start: pickEarlierIso(applicationStart, trainingStart),
    end: pickLaterIso(applicationEnd, trainingEnd),
  }
}

function trimmedOrEmpty(value: string | null | undefined): string {
  return value?.trim() ?? ''
}

/** Portal `date` 또는 ISO datetime → YYYY-MM-DD. 타임존 변환으로 하루 밀리지 않게 앞 10자리만 쓴다. */
function toTrainingDateKey(value: string | null | undefined): string {
  const trimmed = trimmedOrEmpty(value)
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed)
  return match?.[1] ?? trimmed
}

function normalizeOptionalFileName(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  const lowered = trimmed.toLowerCase()
  if (lowered === 'null' || lowered === 'undefined') return null
  return trimmed
}

/** BE: online|offline|hybrid|null. Gemini UI 셀렉트는 online|offline만 — hybrid·기타는 offline으로 표시(정책: UI 미지원). */
function mapEducationForm(
  value: string | null | undefined
): GeminiRecruitmentEducationForm {
  const normalized = value?.trim().toLowerCase()
  if (normalized === 'online') return 'online'
  return 'offline'
}

/** Gemini wire — UI 셀렉트 없으면 SCHEDULE 고정. CURRICULUM은 detailedProgramId 필수. */
function resolveGeminiEducationStructureWire(
  value: string | null | undefined
): typeof ProgramCreateRequestEducationStructure.SCHEDULE | typeof ProgramCreateRequestEducationStructure.CURRICULUM {
  const normalized = value?.trim().toUpperCase()
  if (normalized === ProgramCreateRequestEducationStructure.CURRICULUM) {
    return ProgramCreateRequestEducationStructure.CURRICULUM
  }
  return ProgramCreateRequestEducationStructure.SCHEDULE
}

/** GET 상세 educationStructure — null/미지이면 null 유지(SCHEDULE 하드코딩으로 PATCH 왜곡 금지). */
function resolveGeminiEducationStructureFromDetail(
  value: string | null | undefined
): GeminiRecruitmentEducationStructure | null {
  const normalized = value?.trim().toUpperCase()
  if (normalized === 'CURRICULUM') return 'CURRICULUM'
  if (normalized === 'SCHEDULE') return 'SCHEDULE'
  return null
}

/**
 * 교육 대상. 배열이 있으면(빈 배열 포함) 그 배열이 SSOT.
 * 키가 없을 때만 상세 라벨에서 파싱한다. 첫 값이 있으면 targetLevel과 맞춘다.
 */
function wireGeminiTargetLevels(
  levels: string[] | null | undefined,
  detail?: string
): {
  targetLevels: string[]
  targetLevel?: string
} {
  if (Array.isArray(levels)) {
    const unique = [
      ...new Set(
        levels
          .map(normalizeTargetLevelValue)
          .filter((level): level is NonNullable<typeof level> => level != null)
      ),
    ]
    const targetLevel = unique[0]
    return targetLevel ? { targetLevels: unique, targetLevel } : { targetLevels: unique }
  }
  const targetLevels = parseTargetLevelsFromDisplayLabel(detail)
  const targetLevel = targetLevels[0]
  return targetLevel ? { targetLevels, targetLevel } : { targetLevels }
}

function wireGeminiThumbnail(
  body: ProgramCreateRequest | ProgramUpdateRequest,
  clearFields: string[] | null,
  thumbnailFileName: string | null | undefined
): void {
  const name = normalizeOptionalFileName(thumbnailFileName)
  if (name) {
    body.keyVisualImage = name
    return
  }
  // 상세 GET은 thumbnailFileName ← keyVisualImage. 지우면 clear.
  if (clearFields) clearFields.push('keyVisualImage')
}

/** BulkIdsRequest 용 — 숫자로 파싱 가능한 id만 사용 */
export function toGeminiNumericIds(ids: string[]): number[] {
  const out: number[] = []
  for (const id of ids) {
    const n = Number(id)
    if (Number.isFinite(n) && Number.isInteger(n)) out.push(n)
  }
  return out
}

export function buildGeminiRecruitmentPersistSnapshot(
  draft: GeminiRecruitmentAddFormSnapshot | GeminiRecruitmentInfoEditDraft
): GeminiRecruitmentAddFormSnapshot {
  const defaults = {
    institutionSectionDescription: '',
    detailSectionDescription: '',
  }
  const { targetLevels } = wireGeminiTargetLevels(
    draft.educationTargetLevels,
    draft.educationTargetDetail
  )
  return {
    title: draft.title?.trim() ?? '',
    announcementPublished: draft.announcementPublished,
    educationTargetLevels: targetLevels,
    educationTargetDetail: trimmedOrEmpty(draft.educationTargetDetail),
    applicationPeriodStart: optionalDate(draft.applicationPeriodStart) ?? null,
    applicationPeriodEnd: optionalDate(draft.applicationPeriodEnd) ?? null,
    trainingRequestPeriodStart: optionalDate(draft.trainingRequestPeriodStart) ?? null,
    trainingRequestPeriodEnd: optionalDate(draft.trainingRequestPeriodEnd) ?? null,
    minStudentCount: draft.minStudentCount ?? null,
    educationForm: mapEducationForm(draft.educationForm),
    educationStructure: GEMINI_RECRUITMENT_DEFAULT_EDUCATION_STRUCTURE,
    inquiryContactName: trimmedOrEmpty(draft.inquiryContactName),
    inquiryTel: trimmedOrEmpty(draft.inquiryTel),
    inquiryEmail: trimmedOrEmpty(draft.inquiryEmail),
    notesNotApplicable: draft.notesNotApplicable === true,
    notes: draft.notesNotApplicable ? '' : trimmedOrEmpty(draft.notes),
    thumbnailFileName: normalizeOptionalFileName(draft.thumbnailFileName),
    programDescription: draft.programDescription ?? '',
    recruitmentGuide: draft.recruitmentGuide ?? '',
    applicationMethod: draft.applicationMethod ?? '',
    learningSupportContent: draft.learningSupportContent ?? '',
    additionalContentMarkdown: draft.additionalContentMarkdown ?? '',
    attachmentFileNames: [...(draft.attachmentFileNames ?? [])],
    institutionSectionDescription:
      'institutionSectionDescription' in draft
        ? (draft.institutionSectionDescription ?? '')
        : defaults.institutionSectionDescription,
    detailSectionDescription:
      'detailSectionDescription' in draft
        ? (draft.detailSectionDescription ?? '')
        : defaults.detailSectionDescription,
  }
}

export function mapGeminiRecruitmentSnapshotToCreateRequest(
  snapshot: GeminiRecruitmentAddFormSnapshot
): ProgramCreateRequest {
  const persist = buildGeminiRecruitmentPersistSnapshot(snapshot)
  const contactName = persist.inquiryContactName.trim() || undefined
  const otherMatters =
    persist.notesNotApplicable ? undefined : persist.notes.trim() || undefined
  const recruitmentTargetDetail = persist.educationTargetDetail.trim() || undefined
  const applicationMethod = persist.applicationMethod.trim() || undefined
  // Gemini create: educationStructure는 ProgramCreateRequest top-level 비즈니스 필수.
  // UI 셀렉트 없음 → SCHEDULE. serviceDetailJson 안 값으로 top-level을 대체하지 않음.
  const educationStructure = resolveGeminiEducationStructureWire(
    persist.educationStructure
  )
  const { targetLevels, targetLevel } = wireGeminiTargetLevels(
    persist.educationTargetLevels,
    recruitmentTargetDetail
  )
  const business = geminiBusinessPeriod(persist)
  const requestBody: ProgramCreateRequest = {
    programType: GEMINI_VISITING_TRAINING_PROGRAM_TYPE,
    title: persist.title.trim() || undefined,
    description: persist.programDescription || undefined,
    businessStartDate: business.start,
    businessEndDate: business.end,
    applicationStartDate: optionalDate(persist.applicationPeriodStart),
    // 모집 종료 시각 — BE는 YYYY-MM-DD만 그날 23:59:59.999(KST)로 저장한다(ISO 시각은 그대로 저장).
    applicationEndDate: seoulDateKey(persist.applicationPeriodEnd) ?? undefined,
    trainingRequestStartDate: optionalDate(persist.trainingRequestPeriodStart),
    trainingRequestEndDate: optionalDate(persist.trainingRequestPeriodEnd),
    educationStructure,
    educationForm: persist.educationForm,
    targetLevels,
    ...(targetLevel ? { targetLevel } : {}),
    // GET SSOT는 GeminiRecruitmentDetailResponse.minimumParticipantCount.
    // ProgramCreateRequest에 동명 필드가 없어 BE가 totalParticipants로 매핑한다.
    totalParticipants: persist.minStudentCount ?? undefined,
    managerName: contactName,
    contactName,
    contactPhone: persist.inquiryTel || undefined,
    contactEmail: persist.inquiryEmail || undefined,
    otherMatters,
    recruitmentTargetDetail,
    recruitmentGuide: persist.recruitmentGuide || undefined,
    applicationMethod,
    learningSupportContent: persist.learningSupportContent || undefined,
    additionalContentHtml: persist.additionalContentMarkdown || undefined,
    draftStatus: mapAnnouncementPublishedToDraftStatus(persist.announcementPublished),
    attachmentFileNames: persist.attachmentFileNames,
    serviceDetailJson: JSON.stringify({ geminiRecruitment: persist }),
  }
  wireGeminiThumbnail(requestBody, null, persist.thumbnailFileName)
  return requestBody
}

function wireGeminiClearableString(
  body: ProgramUpdateRequest,
  clearFields: string[],
  apiField:
    | 'contactName'
    | 'otherMatters'
    | 'recruitmentTargetDetail'
    | 'applicationMethod'
    | 'contactPhone'
    | 'contactEmail'
    | 'recruitmentGuide'
    | 'learningSupportContent'
    | 'additionalContentHtml'
    | 'description'
    | 'managerName',
  next: string | undefined
): void {
  if (next) {
    body[apiField] = next
    return
  }
  clearFields.push(apiField)
}

function wireGeminiOptionalDate(
  body: ProgramUpdateRequest,
  clearFields: string[],
  apiField: 'trainingRequestStartDate' | 'trainingRequestEndDate',
  next: string | undefined
): void {
  if (next) {
    body[apiField] = next
    return
  }
  clearFields.push(apiField)
}

/** 날짜 전용 값은 서울 00:00으로 읽고, 서울 달력 날짜로 비교한다. */
function seoulDateKey(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  const ms = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed + 'T00:00:00+09:00' : trimmed)
  if (!Number.isFinite(ms)) return null
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date(ms))
}

/**
 * 모집 시작 뒤 — 일반 프로그램과 같이 시작일은 고정하고 종료일만 수정한다.
 * 시작일·사업 기간은 PATCH에서 빼고, 종료일은 저장된 값과 날짜가 다를 때만 보낸다
 * (바꾸지 않은 저장이 모집 창 보호에 걸리지 않게).
 */
function omitLockedParticipantRecruitmentWindow(
  body: ProgramUpdateRequest,
  persist: ReturnType<typeof buildGeminiRecruitmentPersistSnapshot>,
  existingApplicationPeriodEnd: string | null | undefined
): ProgramUpdateRequest {
  const {
    applicationStartDate: _applicationStartDate,
    applicationEndDate,
    businessStartDate: _businessStartDate,
    businessEndDate: _businessEndDate,
    ...rest
  } = body
  const {
    applicationPeriodStart: _applicationPeriodStart,
    applicationPeriodEnd: _applicationPeriodEnd,
    ...persistRest
  } = persist
  const nextEndKey = lockedGeminiApplicationEndDate(applicationEndDate, existingApplicationPeriodEnd)
  // 종료일은 서울 날짜(YYYY-MM-DD)로만 보내 그날 23:59:59.999까지 포함되게 한다.
  // 모집 기간 미러는 서버가 정본 종료일로 다시 채우므로 보내지 않는다.
  return {
    ...rest,
    ...(nextEndKey != null ? { applicationEndDate: nextEndKey } : {}),
    serviceDetailJson: JSON.stringify({ geminiRecruitment: persistRest }),
  }
}

/** 모집 시작 뒤 바뀐 종료일의 서울 날짜. 저장된 값을 모르거나 같은 날짜면 null. */
function lockedGeminiApplicationEndDate(
  nextEnd: string | null | undefined,
  existingEnd: string | null | undefined
): string | null {
  const existingEndKey = seoulDateKey(existingEnd)
  const nextEndKey = seoulDateKey(nextEnd)
  return existingEndKey != null && nextEndKey != null && existingEndKey !== nextEndKey
    ? nextEndKey
    : null
}

/**
 * 모집 시작 뒤 종료일만 바뀐 저장 — `{ applicationEndDate }` 하나만 보낸다(JA-45).
 * 다른 항목도 바뀌었거나 종료일이 그대로면 null(기존 전체 저장 경로).
 */
export function buildGeminiEndOnlyUpdateRequest(
  draft: GeminiRecruitmentInfoEditDraft,
  baseDraft: GeminiRecruitmentInfoEditDraft,
  existingApplicationPeriodEnd: string | null | undefined
): ProgramUpdateRequest | null {
  const applicationEndDate = lockedGeminiApplicationEndDate(
    draft.applicationPeriodEnd,
    existingApplicationPeriodEnd
  )
  if (applicationEndDate == null) return null
  const {
    applicationPeriodStart: _nextStart,
    applicationPeriodEnd: _nextEnd,
    ...nextRest
  } = draft
  const {
    applicationPeriodStart: _baseStart,
    applicationPeriodEnd: _baseEnd,
    ...baseRest
  } = baseDraft
  const keys = new Set([...Object.keys(nextRest), ...Object.keys(baseRest)])
  for (const key of keys) {
    const next = (nextRest as Record<string, unknown>)[key]
    const base = (baseRest as Record<string, unknown>)[key]
    if (JSON.stringify(next) !== JSON.stringify(base)) return null
  }
  return { applicationEndDate }
}

export function mapGeminiRecruitmentDetailToUpdateRequest(
  draft: GeminiRecruitmentInfoEditDraft,
  options?: { recruitmentWindowLocked?: boolean; existingApplicationPeriodEnd?: string | null }
): ProgramUpdateRequest {
  const persist = buildGeminiRecruitmentPersistSnapshot(draft)
  const contactName = persist.inquiryContactName.trim() || undefined
  const otherMatters =
    persist.notesNotApplicable ? undefined : persist.notes.trim() || undefined
  const recruitmentTargetDetail = persist.educationTargetDetail.trim() || undefined
  const applicationMethod = persist.applicationMethod.trim() || undefined
  const programDescription = persist.programDescription.trim() || undefined
  const recruitmentGuide = persist.recruitmentGuide.trim() || undefined
  const learningSupportContent = persist.learningSupportContent.trim() || undefined
  const additionalContentHtml = persist.additionalContentMarkdown.trim() || undefined
  const inquiryTel = persist.inquiryTel.trim() || undefined
  const inquiryEmail = persist.inquiryEmail.trim() || undefined
  const clearFields: string[] = []
  // GET educationStructure가 null이면 PATCH에 포함하지 않음(SCHEDULE로 채우면 왜곡).
  // SCHEDULE|CURRICULUM이 있으면 그 값을 왕복. clearFields에도 넣지 않음.
  const educationStructureFromDraft = resolveGeminiEducationStructureFromDetail(
    draft.educationStructure
  )
  const educationStructure =
    educationStructureFromDraft === 'CURRICULUM'
      ? ProgramUpdateRequestEducationStructure.CURRICULUM
      : educationStructureFromDraft === 'SCHEDULE'
        ? ProgramUpdateRequestEducationStructure.SCHEDULE
        : undefined
  const { targetLevels, targetLevel } = wireGeminiTargetLevels(
    persist.educationTargetLevels,
    recruitmentTargetDetail
  )
  const business = geminiBusinessPeriod(persist)
  const body: ProgramUpdateRequest = {
    title: persist.title.trim() || undefined,
    businessStartDate: business.start,
    businessEndDate: business.end,
    applicationStartDate: optionalDate(persist.applicationPeriodStart),
    // 모집 종료 시각 — BE는 YYYY-MM-DD만 그날 23:59:59.999(KST)로 저장한다(ISO 시각은 그대로 저장).
    applicationEndDate: seoulDateKey(persist.applicationPeriodEnd) ?? undefined,
    ...(educationStructure != null ? { educationStructure } : {}),
    educationForm: persist.educationForm,
    targetLevels: targetLevels as ProgramUpdateRequest['targetLevels'],
    ...(targetLevel ? { targetLevel } : {}),
    totalParticipants: persist.minStudentCount ?? undefined,
    draftStatus: mapAnnouncementPublishedToDraftStatus(persist.announcementPublished),
    attachmentFileNames: persist.attachmentFileNames,
    serviceDetailJson: JSON.stringify({ geminiRecruitment: persist }),
  }
  wireGeminiThumbnail(body, clearFields, persist.thumbnailFileName)
  wireGeminiClearableString(body, clearFields, 'description', programDescription)
  wireGeminiClearableString(body, clearFields, 'contactName', contactName)
  wireGeminiClearableString(body, clearFields, 'managerName', contactName)
  wireGeminiClearableString(body, clearFields, 'otherMatters', otherMatters)
  wireGeminiClearableString(body, clearFields, 'recruitmentTargetDetail', recruitmentTargetDetail)
  wireGeminiClearableString(body, clearFields, 'applicationMethod', applicationMethod)
  wireGeminiClearableString(body, clearFields, 'contactPhone', inquiryTel)
  wireGeminiClearableString(body, clearFields, 'contactEmail', inquiryEmail)
  wireGeminiClearableString(body, clearFields, 'recruitmentGuide', recruitmentGuide)
  wireGeminiClearableString(body, clearFields, 'learningSupportContent', learningSupportContent)
  wireGeminiClearableString(body, clearFields, 'additionalContentHtml', additionalContentHtml)
  wireGeminiOptionalDate(
    body,
    clearFields,
    'trainingRequestStartDate',
    optionalDate(persist.trainingRequestPeriodStart)
  )
  wireGeminiOptionalDate(
    body,
    clearFields,
    'trainingRequestEndDate',
    optionalDate(persist.trainingRequestPeriodEnd)
  )
  if (!targetLevel) clearFields.push('targetLevel')
  if (clearFields.length > 0) body.clearFields = clearFields
  if (options?.recruitmentWindowLocked) {
    return omitLockedParticipantRecruitmentWindow(body, persist, options.existingApplicationPeriodEnd)
  }
  return body
}

/**
 * 목록 응답의 삭제 판정 필드. 생성 타입(`GeminiRecruitmentItem`)을 다시 만들기 전까지 여기서 덧붙인다.
 * 구버전 BE는 필드 없음, 판정 실패면 null.
 */
export type GeminiRecruitmentItemDeleteEligibility = {
  deletable?: boolean | null
  deleteBlockers?: string[] | null
}

export function mapGeminiRecruitmentItemToRow(
  dto: GeminiRecruitmentItem & GeminiRecruitmentItemDeleteEligibility,
  index: number
): GeminiRecruitmentRow {
  return {
    id: toId(dto.programId),
    displayNo: index + 1,
    title: dto.nameKo?.trim() || '-',
    applicationPeriodStart: trimmedOrEmpty(dto.applicationStartDate),
    applicationPeriodEnd: trimmedOrEmpty(dto.applicationEndDate),
    trainingRequestPeriodStart: trimmedOrEmpty(dto.trainingRequestStartDate),
    trainingRequestPeriodEnd: trimmedOrEmpty(dto.trainingRequestEndDate),
    isDraft: isDraftStatus(dto.draftStatus ?? undefined),
    organizationApplicationCount: dto.organizationApplicationCount ?? 0,
    approvedOrganizationApplicationCount: dto.approvedOrganizationApplicationCount ?? 0,
    deletable: typeof dto.deletable === 'boolean' ? dto.deletable : null,
  }
}

export function mapGeminiRecruitmentDetailToDetail(
  dto: GeminiRecruitmentDetailResponse,
  base?: GeminiRecruitmentRow
): GeminiRecruitmentDetail {
  const row =
    base ??
    mapGeminiRecruitmentItemToRow(
      {
        programId: dto.programId ?? 0,
        programType: dto.programType ?? GEMINI_VISITING_TRAINING_PROGRAM_TYPE,
        nameKo: dto.nameKo ?? '',
        businessStartDate: dto.businessStartDate ?? undefined,
        businessEndDate: dto.businessEndDate ?? undefined,
        applicationStartDate: dto.applicationStartDate ?? undefined,
        applicationEndDate: dto.applicationEndDate ?? undefined,
        trainingRequestStartDate: dto.trainingRequestStartDate ?? undefined,
        trainingRequestEndDate: dto.trainingRequestEndDate ?? undefined,
        draftStatus: dto.draftStatus,
        organizationApplicationCount: dto.organizationApplicationCount ?? undefined,
        approvedOrganizationApplicationCount: dto.approvedOrganizationApplicationCount ?? undefined,
      },
      0
    )
  const applicationPeriodStart = trimmedOrEmpty(dto.applicationStartDate)
  const applicationPeriodEnd = trimmedOrEmpty(dto.applicationEndDate)
  const trainingRequestPeriodStart = trimmedOrEmpty(dto.trainingRequestStartDate)
  const trainingRequestPeriodEnd = trimmedOrEmpty(dto.trainingRequestEndDate)
  const otherMatters = dto.otherMatters?.trim() || null
  const notesNotApplicable = otherMatters == null
  const minStudentCount =
    typeof dto.minimumParticipantCount === 'number' && Number.isFinite(dto.minimumParticipantCount)
      ? dto.minimumParticipantCount
      : 0
  return {
    ...row,
    title: dto.nameKo?.trim() || '-',
    applicationPeriodStart,
    applicationPeriodEnd,
    trainingRequestPeriodStart,
    trainingRequestPeriodEnd,
    isDraft: isDraftStatus(dto.draftStatus) || row.isDraft,
    createdAt: dto.createdAt?.trim() || '-',
    createdByName: dto.createdByName?.trim() || '-',
    updatedAt: dto.updatedAt?.trim() || '-',
    updatedByName: dto.updatedByName?.trim() || '-',
    announcementPublished: isDraftStatus(dto.draftStatus) ? 'unpublished' : 'published',
    educationTargetLevels: wireGeminiTargetLevels(
      dto.targetLevels,
      dto.recruitmentTargetDetail ?? undefined
    ).targetLevels,
    educationTargetDetail: trimmedOrEmpty(dto.recruitmentTargetDetail),
    minStudentCount,
    educationForm: mapEducationForm(dto.educationForm),
    educationStructure: resolveGeminiEducationStructureFromDetail(dto.educationStructure),
    inquiryContactName: trimmedOrEmpty(dto.contactName),
    inquiryTel: trimmedOrEmpty(dto.contactPhone),
    inquiryEmail: trimmedOrEmpty(dto.contactEmail),
    notesNotApplicable,
    notes: notesNotApplicable ? '' : otherMatters,
    thumbnailFileName: normalizeOptionalFileName(dto.thumbnailFileName),
    programDescription: trimmedOrEmpty(dto.description),
    recruitmentGuide: trimmedOrEmpty(dto.recruitmentGuide),
    applicationMethod: trimmedOrEmpty(dto.applicationMethod),
    learningSupportContent: trimmedOrEmpty(dto.learningSupportContent),
    additionalContentMarkdown: trimmedOrEmpty(dto.additionalContentHtml),
    attachmentFileNames: Array.isArray(dto.attachmentFileNames)
      ? [...dto.attachmentFileNames]
      : [],
  }
}

function mapApplicationStatus(status?: string): GeminiInstitutionApprovalStatus {
  const normalized = status?.trim().toUpperCase() ?? ''
  if (['APPROVED', 'ASSIGNED'].includes(normalized)) return 'APPROVED'
  if (['REJECTED', 'AUTO_REJECTED', 'CANCELLED'].includes(normalized)) return 'REJECTED'
  return 'PENDING'
}

export function mapGeminiOrganizationApplicationToRow(
  dto: GeminiOrganizationApplicationItem,
  index: number
): GeminiInstitutionApplicationRow {
  return {
    id: toId(dto.applicationId),
    no: index + 1,
    institutionName: dto.organizationName?.trim() || '기관명 없음',
    institutionSido: dto.regionSido?.trim() || '',
    institutionSigungu: dto.regionSigungu?.trim() || '',
    approvalStatus: mapApplicationStatus(dto.applicationStatus),
    preferredLectureSchedule: resolveGeminiPreferredLectureSchedule(dto),
    preferredScheduleBlocks: Array.isArray(dto.preferredScheduleBlocks)
      ? dto.preferredScheduleBlocks.filter(block => block != null)
      : [],
    studentCount: dto.requestedStudentCount ?? 0,
    teacherName: dto.teacherName?.trim() || '-',
    resultNotificationSentAt: dto.resultNotificationSentAt ?? null,
    availableActions: dto.availableActions ?? [],
  }
}

/**
 * 승인 연수 목록 행.
 * Primary Case: 행별 예정/중/완료/미진행은 trainingDate+강사로 FE 파생.
 * 목록 progressStatus는 program.period_status일 수 있어 배지에 쓰지 않는다.
 * 확정일(trainingDate)과 3지망 마지막일(lastPreferredDate)을 섞지 않는다.
 * 목록 OpenAPI에 lastPreferredDate가 없어도 BE가 주면 사용한다.
 */
type GeminiApprovedTrainingListItem = GeminiApprovedTrainingItem & {
  lastPreferredDate?: string | null
}

export function mapGeminiRecruitmentItemToApprovedRow(
  dto: GeminiApprovedTrainingListItem,
  index: number
): GeminiApprovedTrainingRow {
  const rawName = dto.instructorName?.trim()
  const instructorAssigned = Boolean(rawName) && rawName !== '미지정'
  const instructorName = instructorAssigned ? rawName! : '미지정'
  const trainingDate = toTrainingDateKey(dto.trainingDate)
  const trainingTimeText = trimmedOrEmpty(dto.trainingTimeText)
  const trainingDateCandidates = mapGeminiTrainingDateCandidates(dto.trainingDateCandidates)
  const lastPreferredDate = toTrainingDateKey(dto.lastPreferredDate)
  return {
    id: toId(dto.id ?? dto.organizationApplicationId ?? dto.programId),
    no: index + 1,
    recruitmentTitle: dto.recruitmentTitle?.trim() || undefined,
    institutionName: dto.institutionName?.trim() || '기관명 없음',
    institutionSido: dto.institutionSido?.trim() || '',
    institutionSigungu: dto.institutionSigungu?.trim() || '',
    officialDocumentRequired: dto.officialDocumentRequired === true,
    lastPreferredDate,
    instructorAssigned,
    trainingDate,
    trainingTimeText,
    trainingDateCandidates,
    studentCount: dto.studentCount ?? 0,
    instructorName,
    managerName: dto.managerName?.trim() || '-',
  }
}
