/**
 * 일반 프로그램 등록 폼 — API 연동 전 임시 저장 (localStorage).
 * 등록 에디터 재개용이며 관리 목록 카탈로그에 합치지 않는다.
 */

import dayjs from 'dayjs'
import { formatDateRangeDot } from '@/shared/utils/date'
import type {
  GeneralProgramParticipantType,
  GeneralProgramScheduleDetailRow,
  Program,
  ProgramCategory,
  ProgramLifecycleStatus,
  ProgramRound,
} from '@/types/domain'
import type { WritingFormDraft } from '@/features/template/model/writing-form-draft.schema'
import type {
  ProgramRegistrationEducationScheduleMode,
  ProgramRegistrationParticipantState,
  ProgramRegistrationSessionRoundType,
  ProgramRegistrationType,
} from '@/features/template/ui/form-set/registration-form/general/paragraph-body'
import type { ProgramRegistrationFormVariant } from '@/features/template/model/program-registration-draft'
import { createGeneralProgram } from '@/features/program/general/api/admin-general-programs-service'
import { shouldUseGeneralProgramsRemoteApi } from '@/features/program/general/api/general-programs-remote-capabilities'
import { shouldUseCompanySchoolRemoteApi } from '@/features/program/1c-1s/api/capabilities'
import { shouldUseTrainedTeacherProgramsRemoteApi } from '@/features/program/trained-teachers/api/capabilities'
import { resolveScheduleTypeDetailedProgramNameFromDetails } from '@/features/program/general/lib/detail-common-info-display'
import {
  getProgramRegistrationOverlayRecord,
  readGeneralRegistrationOverlaySponsorIds,
} from '@/features/template/ui/form-set/registration-form/general/program-registration-overlay-sync'
import {
  applyGeneralRegistrationOverlayToProgram,
  normalizeRegistrationOverlayForApply,
  type GeneralRegistrationEditorExtras,
} from '@/features/program/general/lib/registration-overlay-to-program'
import { readRegistrationOverlaySponsorId } from '@/features/template/ui/form-set/registration-form/general/program-registration-overlay-sync'
import { applyGeneralRecruitOverlayToProgram } from '@/features/program/general/lib/general-recruit-overlay-to-program'
import { withGeneralRecruitRadioDefaults } from '@/features/program/general/lib/recruit-radio-defaults'
import { resolveVisibleRecruitTabsForProgram } from '@/features/program/general/lib/recruit-radio-visible-tabs'
import { peekGeneralRegistrationWizardRhf } from '@/features/program/general/lib/overlay-phase1/registration-wizard-rhf-api'
import { collectSelectedRecruitOverlaysForProgram } from '@/features/program/general/lib/registration-operational-form-drafts'
import { flushRecruitDetailAdditionalContentIntoGeneralRecruitOverlay } from '@/features/template/ui/form-set/recruit-form/shared/recruit-detail-info-additional-content-flush'
import {
  assertRecruitDetailThumbnailOverlayReady,
  awaitRecruitDetailMediaUploads,
  bindRecruitDetailMediaAfterProgramCreate,
  pickRecruitmentCreateMediaOverlay,
} from '@/features/template/ui/form-set/recruit-form/shared/recruit-detail-info-media'

import { applyEconomyRegistrationOverlayToProgram } from '@/features/program/general/lib/economy-registration-overlay-to-program'
import { resolvePersistedProgramTargetLevels } from '@/features/program/shared/lib/program-detail-info-constants'
import { peekCompanySchoolRegistrationRhf } from '@/features/program/1c-1s/lib/registration-rhf-api'
import { serializeCompanySchoolRecruitmentForFormVersion } from '@/features/program/1c-1s/lib/registration-rhf-recruitment'

export function resolveTrainedTeacherEducationJournalEnabled(
  raw: unknown,
  fallback?: boolean
): boolean {
  if (raw === true || raw === 1) return true
  if (raw === false || raw === 0) return false
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase()
    if (normalized === 'true' || normalized === 'yes' || normalized === 'y' || normalized === '1') {
      return true
    }
    if (normalized === 'false' || normalized === 'no' || normalized === 'n' || normalized === '0') {
      return false
    }
  }
  if (fallback === true || fallback === false) return fallback
  return false
}

function persistRegistrationAndRecruitOverlay(
  program: Program,
  generalOverlay: Record<string, unknown>
): Record<string, unknown> {
  return {
    ...generalOverlay,
    ...collectSelectedRecruitOverlaysForProgram(program),
  }
}

function withPersistedTargetLevels(program: Program): Program {
  const targetLevels = resolvePersistedProgramTargetLevels(program)
  if (targetLevels.length === 0) return program
  return { ...program, targetLevels, targetLevel: targetLevels[0] }
}

export const GENERAL_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX = 'general-local-'
export const COMPANY_SCHOOL_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX = 'company-school-local-'
export const TRAINED_TEACHERS_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX = 'trained-teachers-local-'

/**
 * 등록 완료 직전 스냅샷 id.
 * 유형 판별은 id prefix·제목 휴리스틱이라, 공통 id `pending-registration` + 제목에
 * 「1사1교」가 없으면 GENERAL draft가 COMPANY_SCHOOL create에 붙어
 * `PROGRAM_DRAFT_TYPE_MISMATCH`가 난다. variant별 prefix를 붙인다.
 */
export function registrationPendingSnapshotId(variant: ProgramRegistrationFormVariant): string {
  if (variant === 'economy') return `${COMPANY_SCHOOL_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX}pending`
  if (variant === 'trainedTeachers') {
    return `${TRAINED_TEACHERS_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX}pending`
  }
  return 'pending-registration'
}

const STORAGE_KEY = 'cms.jakorea.generalRegistrationLocalSaves.v1'

type LocalSaveFile = {
  version: 1
  items: GeneralRegistrationLocalSaveRecord[]
}

export type GeneralRegistrationLocalSaveRecord = {
  version: 1
  id: string
  savedAt: string
  program: Program
  registrationDraft: WritingFormDraft
}

function resolveDefaultSponsorId(): string {
  return ''
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function newLocalProgramId(): string {
  const uuid = globalThis.crypto?.randomUUID?.()
  return `${GENERAL_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX}${uuid ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`}`
}

function newCompanySchoolLocalProgramId(): string {
  const uuid = globalThis.crypto?.randomUUID?.()
  return `${COMPANY_SCHOOL_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX}${uuid ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`}`
}

function newTrainedTeachersLocalProgramId(): string {
  const uuid = globalThis.crypto?.randomUUID?.()
  return `${TRAINED_TEACHERS_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX}${uuid ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`}`
}

function participantTypesFromState(
  participant: ProgramRegistrationParticipantState
): GeneralProgramParticipantType[] {
  const types: GeneralProgramParticipantType[] = []
  if (participant.individual) types.push('individual')
  if (participant.organization) types.push('school_institution')
  if (participant.teacherInstructor) types.push('teacher_instructor')
  if (participant.volunteer) types.push('volunteer')
  return types.length > 0 ? types : ['school_institution']
}

function audienceFromParticipant(
  participant: ProgramRegistrationParticipantState
): Program['generalProgramAudience'] {
  if (participant.individual && !participant.organization) return 'individual'
  if (participant.organization && !participant.individual) return 'organization'
  // 둘 다/둘 다 아님 → 미설정. applicationTargetMode 는 participantTypes 로 보정
  return undefined
}

function primaryCategoryFromParticipant(
  participant: ProgramRegistrationParticipantState
): ProgramCategory {
  // 대분류(개인/기관)가 category 1순위 — 강사·봉사는 generalParticipantTypes 로 표현
  if (participant.individual && !participant.organization) return 'individual'
  if (participant.organization && !participant.individual) return 'school'
  if (participant.organization) return 'school'
  if (participant.teacherInstructor) return 'instructor'
  if (participant.volunteer) return 'volunteer'
  return 'individual'
}

/** 등록 overlay 일정명 → scheduleDetails (단일·복수 공통). 실적 세부 프로그램명 반영용 */
export function buildScheduleDetailsFromRegistrationOverlay(
  overlay: Record<string, unknown>,
  detailCount: number
): GeneralProgramScheduleDetailRow[] {
  const count = Math.max(1, detailCount)
  const rawNames = overlay['generalRegistration.educationScheduleCurriculum.eventNameByDetail']
  const names =
    rawNames != null && typeof rawNames === 'object' && !Array.isArray(rawNames)
      ? (rawNames as Record<number, unknown>)
      : {}

  return Array.from({ length: count }, (_, index) => {
    const n = index + 1
    const nameRaw = names[n]
    const name = typeof nameRaw === 'string' ? nameRaw.trim() : ''
    return {
      scheduleLabel: `세부 일정 ${String(n).padStart(2, '0')}`,
      name,
    }
  })
}

export function buildGeneralProgramListRowFromRegistrationSnapshot(args: {
  id: string
  participant: ProgramRegistrationParticipantState
  programType: ProgramRegistrationType
  variant: ProgramRegistrationFormVariant
  /** 일반 등록 UI에서 선택한 후원사. 없으면 local mock 폴백 */
  sponsorId?: string
  /** 목록·생성 요청에 쓸 프로그램명. 없으면 자동 생성 */
  title?: string
  sessionRoundType?: ProgramRegistrationSessionRoundType
  educationScheduleMode?: ProgramRegistrationEducationScheduleMode
  educationScheduleLines?: string[]
  /** 일정형 — 세부 일정 블록 수(단일·복수). 실적 세부 프로그램명 반영 */
  scheduleCurriculumDetailCount?: number
  /** 일반 등록 — overlay 매핑용 editor 상태 (미전달 시 기본값) */
  editorExtras?: Omit<
    GeneralRegistrationEditorExtras,
    'programType' | 'sessionRoundType' | 'educationScheduleMode' | 'scheduleCurriculumDetailCount'
  >
}): Program {
  const now = new Date().toISOString()
  const y = dayjs().year()
  const isCompanySchool = args.variant === 'economy'
  const isTrainedTeachers = args.variant === 'trainedTeachers'
  const programLabel = isCompanySchool ? '1사1교' : isTrainedTeachers ? '교육받은 교사' : '일반'
  const title =
    args.title?.trim() || `신규 ${programLabel} 프로그램 (${dayjs().format('YYYY-MM-DD HH:mm:ss')})`
  const mainTitle = title
  const participantTypes: GeneralProgramParticipantType[] = isCompanySchool
    ? ['school_institution', 'teacher_instructor']
    : isTrainedTeachers
      ? ['school_institution']
      : participantTypesFromState(args.participant)
  const capacity = 30
  const overlaySponsorId = isTrainedTeachers
    ? readRegistrationOverlaySponsorId('trainedTeachers')
    : isCompanySchool
      ? readRegistrationOverlaySponsorId('economy')
      : readRegistrationOverlaySponsorId('general')
  const sponsorId =
    args.sponsorId?.trim() ||
    overlaySponsorId ||
    (isTrainedTeachers ? '' : resolveDefaultSponsorId())

  const rounds: ProgramRound[] = [
    {
      id: `${args.id}-round-1`,
      programId: args.id,
      roundNumber: 1,
      startDate: dayjs(`${y}-03-01`).startOf('day').toISOString(),
      endDate: dayjs(`${y}-03-15`).endOf('day').toISOString(),
      capacity,
      status: 'active',
      deliveryType: 'offline',
      curriculum: `${mainTitle} 커리큘럼`,
    },
  ]

  const lifecycleStatus: ProgramLifecycleStatus = 'recruiting_students'
  const generalProgramAudience: Program['generalProgramAudience'] =
    isCompanySchool || isTrainedTeachers
      ? 'organization'
      : audienceFromParticipant(args.participant)
  /** 개인 프로그램은 학생 명단 제출 기능을 쓸 수 없음 (BE `GENERAL_INDIVIDUAL_STUDENT_ROSTER_NOT_ALLOWED`) */
  const studentListRequired: Program['studentListRequired'] =
    isCompanySchool || generalProgramAudience === 'individual' ? 'not_required' : 'required'

  // 버그 수정: 교육받은 교사는 일정형이어도 「세부 프로그램명」select 잠금이 없어
  // 사용자가 실제 값을 고를 수 있다 (basic-info-paragraph-title-fields.tsx
  // lockDetailedProgramToNone과 동일 조건). 여기서 isGeneralSchedule에 TT를 포함시키면
  // 아래 textbookName/teamDivision이 스케줄 상세명(세션 제목 등)으로 고정돼, 사용자가
  // 고른 세부 프로그램명이 요청 시 다시 스케줄 상세명으로 덮어써진다.
  const isGeneralSchedule =
    !isCompanySchool && !isTrainedTeachers && args.programType === 'schedule'
  const scheduleDetails = isGeneralSchedule
    ? buildScheduleDetailsFromRegistrationOverlay(
        getProgramRegistrationOverlayRecord(),
        args.scheduleCurriculumDetailCount ?? 1
      )
    : undefined
  const scheduleDetailedProgramName = isGeneralSchedule
    ? resolveScheduleTypeDetailedProgramNameFromDetails(scheduleDetails)
    : undefined
  const sponsorManagementIds = isCompanySchool
    ? sponsorId
      ? [sponsorId]
      : undefined
    : (() => {
        if (isTrainedTeachers) {
          const overlay = getProgramRegistrationOverlayRecord()
          const raw = overlay['trainedTeachersRegistration.basicInfo.sponsorIds']
          if (Array.isArray(raw)) {
            const ids = raw
              .map(String)
              .map(id => id.trim())
              .filter(Boolean)
            if (ids.length > 0) return ids
          }
          return sponsorId ? [sponsorId] : []
        }
        const fromOverlay = readGeneralRegistrationOverlaySponsorIds()
        if (fromOverlay.length > 0) return fromOverlay
        return sponsorId ? [sponsorId] : []
      })()

  const base: Program = {
    id: args.id,
    sponsorId,
    title,
    mainTitle,
    type: 'offline',
    format: 'workshop',
    category:
      isCompanySchool || isTrainedTeachers
        ? 'school'
        : primaryCategoryFromParticipant(args.participant),
    description: `${programLabel} 프로그램 등록(임시 저장)`,
    startDate: dayjs(`${y}-${isCompanySchool ? '01-01' : '04-01'}`)
      .startOf('day')
      .toISOString(),
    endDate: dayjs(`${y}-12-31`).endOf('day').toISOString(),
    applicationStartDate: dayjs().startOf('day').toISOString(),
    applicationEndDate: dayjs().add(30, 'day').endOf('day').toISOString(),
    status: 'pending',
    lifecycleStatus,
    businessArea: '경제금융',
    targetLevel: 'elementary',
    approvedStudentCount: 0,
    instructors: 0,
    instructorCapacity: isCompanySchool ? 30 : undefined,
    instructorApplicationStartDate: isCompanySchool
      ? dayjs(`${y}-01-01`).startOf('day').toISOString()
      : undefined,
    instructorApplicationEndDate: isCompanySchool
      ? dayjs(`${y}-12-31`).endOf('day').toISOString()
      : undefined,
    participatingSchoolCount: 0,
    participatingStudentCount: 0,
    scheduleTimeEnabled: true,
    startTime: '09:00',
    endTime: '18:00',
    studentListRequired,
    teamDivision: scheduleDetailedProgramName,
    generalProgramAudience,
    // 교육받은 교사 — 일반과 동일하게 등록 UI의 교육 진행 구조·회차 유형 반영 (1사1교만 curriculum 고정)
    generalProgramEducationStructure: isCompanySchool ? 'curriculum' : args.programType,
    generalProgramSessionRound: isCompanySchool ? undefined : (args.sessionRoundType ?? 'single'),
    generalCommonInfo: isCompanySchool
      ? {
          educationScheduleMode: 'period',
          curriculumSessions: [
            {
              sessionLabel: '1차시',
              title: '1단원 나를 알리는 기술',
              description: '채용 공고 읽기, 이력서 작성하기 등 취업에 필요한 단계들을 알아봅니다.',
            },
            {
              sessionLabel: '2차시',
              title: '2단원 나를 보여주는 기술',
              description:
                '올바른 면접 태도에 대해 알아보고, 직접 면접 체험을 해보는 시간을 갖습니다.',
            },
          ],
          educationScheduleLines: [formatDateRangeDot(`${y}-03-01`, `${y}-12-31`)],
          wageGradeRows: [
            {
              grade: '1급 강사비',
              pricing: '1시간 당 | 기본 : 500,000원 | 장거리 : 500,000원',
            },
            {
              grade: '2급 강사비',
              pricing: '1시간 당 | 기본 : 400,000원 | 장거리 : 400,000원',
            },
            {
              grade: '3급 강사비',
              pricing: '1시간 당 | 기본 : 300,000원 | 장거리 : 300,000원',
            },
          ],
          paymentItems: '교통비(일사일교), 숙박비(일사일교)',
          deductionItems: '원천징수세액',
          participantRecruitmentInfo: {
            preEducationNoticeRequired: true,
            maxAssignableInstructors: 2,
            maxClassCount: 4,
            maxScheduleCount: 2,
            maxSessionsPerDay: 2,
          },
        }
      : {
          educationScheduleMode: args.educationScheduleMode ?? 'date',
          educationScheduleLines: [...(args.educationScheduleLines ?? [])],
          ...(sponsorManagementIds && sponsorManagementIds.length > 0
            ? {
                sponsorManagementId: sponsorManagementIds[0],
                sponsorManagementIds,
              }
            : {}),
          ...(isGeneralSchedule
            ? {
                detailedProgramName: '해당없음',
                scheduleDetails,
              }
            : {}),
        },
    generalParticipantTypes: participantTypes,
    generalSurveyMenuKeys: ['survey', 'satisfaction', 'lecture_evaluation'],
    rounds,
    createdAt: now,
    updatedAt: now,
  }

  if (isCompanySchool) {
    // 버그 수정: 예전엔 여기서 바로 `base`(하드코딩 목업 커리큘럼·강사비)를 반환해
    // 등록 위저드 「공통정보」·「모집」에 실제로 입력한 값이 생성된 프로그램에 전혀 반영되지 않았다.
    const registrationOverlay = getProgramRegistrationOverlayRecord()
    const withEconomyRegistration = applyEconomyRegistrationOverlayToProgram(
      base,
      registrationOverlay
    )
    flushRecruitDetailAdditionalContentIntoGeneralRecruitOverlay()
    // 1사1교 기관 탭은 RHF 기본값 ''(화면 미선택)이라 제외. 강사·개인·봉사 탭(일반 단락)만 화면 기본값을 채운다.
    const economyRecruitOverlay = collectSelectedRecruitOverlaysForProgram(withEconomyRegistration)
    const recruitOverlay = withGeneralRecruitRadioDefaults(economyRecruitOverlay, {
      ...resolveVisibleRecruitTabsForProgram(withEconomyRegistration),
      organization: false,
    })
    const persistedOverlay = persistRegistrationAndRecruitOverlay(
      withEconomyRegistration,
      registrationOverlay
    )
    return withPersistedTargetLevels({
      ...applyGeneralRecruitOverlayToProgram(withEconomyRegistration, recruitOverlay, {
        preferOverlay: true,
      }),
      registrationOverlay: persistedOverlay,
    })
  }

  const overlay = normalizeRegistrationOverlayForApply(
    getProgramRegistrationOverlayRecord(),
    isTrainedTeachers ? 'trainedTeachers' : 'general'
  )

  const withRegistration = applyGeneralRegistrationOverlayToProgram(base, overlay, {
    programType: args.programType,
    sessionRoundType: args.sessionRoundType ?? 'single',
    educationScheduleMode: args.educationScheduleMode,
    scheduleCurriculumDetailCount: args.scheduleCurriculumDetailCount,
    participantOrganization: isTrainedTeachers ? true : args.participant.organization,
    isTrainedTeachers,
    ...args.editorExtras,
  })

  flushRecruitDetailAdditionalContentIntoGeneralRecruitOverlay()
  // 교육받은 교사 기관 모집은 RHF 상태 기본값이 ''(화면 미선택)이라 채우지 않는다.
  const recruitOverlay = isTrainedTeachers
    ? collectSelectedRecruitOverlaysForProgram(withRegistration)
    : withGeneralRecruitRadioDefaults(
        collectSelectedRecruitOverlaysForProgram(withRegistration),
        {
          individual: args.participant.individual === true,
          organization: args.participant.organization === true,
          teacherInstructor: args.participant.teacherInstructor === true,
          volunteer: args.participant.volunteer === true,
        },
        { wizardKv: peekGeneralRegistrationWizardRhf() != null }
      )
  const withRecruit = applyGeneralRecruitOverlayToProgram(withRegistration, recruitOverlay, {
    preferOverlay: true,
  })

  if (!isTrainedTeachers) {
    return withPersistedTargetLevels({
      ...withRecruit,
      registrationOverlay: persistRegistrationAndRecruitOverlay(
        withRecruit,
        getProgramRegistrationOverlayRecord()
      ),
    })
  }

  // BE 계약: teacherTrainingEnabled / educationJournalEnabled는 create 시 항상 명시
  const journalRaw =
    getProgramRegistrationOverlayRecord()[
      'trainedTeachersRegistration.educationCurriculum.educationJournalEnabled'
    ]
  const educationJournalEnabled = resolveTrainedTeacherEducationJournalEnabled(
    journalRaw,
    withRecruit.generalCommonInfo?.educationJournalEnabled
  )
  const teacherTrainingEnabled =
    args.editorExtras?.teacherTrainingEnabled ??
    withRecruit.generalCommonInfo?.teacherTrainingEnabled ??
    false

  const recruitment = withRecruit.generalCommonInfo?.participantRecruitmentInfo
  return withPersistedTargetLevels({
    ...withRecruit,
    registrationOverlay: persistRegistrationAndRecruitOverlay(
      withRecruit,
      getProgramRegistrationOverlayRecord()
    ),
    generalParticipantTypes: ['school_institution'],
    generalProgramAudience: 'organization',
    generalCommonInfo: {
      ...withRecruit.generalCommonInfo,
      teacherTrainingEnabled,
      educationJournalEnabled,
      participantRecruitmentInfo: recruitment
        ? {
            ...recruitment,
            // TT: 강사 배정 수 UI 미사용 — BE echo 0/null
            maxAssignableInstructors: 0,
            preEducationNoticeRequired: false,
          }
        : {
            maxAssignableInstructors: 0,
            preEducationNoticeRequired: false,
          },
    },
  })
}

export function readGeneralRegistrationLocalSaveRecords(): GeneralRegistrationLocalSaveRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as LocalSaveFile
    if (parsed?.version !== 1 || !Array.isArray(parsed.items)) return []
    return parsed.items.filter(
      (row): row is GeneralRegistrationLocalSaveRecord =>
        row != null &&
        typeof row === 'object' &&
        row.version === 1 &&
        typeof row.id === 'string' &&
        (row.id.startsWith(GENERAL_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX) ||
          row.id.startsWith(COMPANY_SCHOOL_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX) ||
          row.id.startsWith(TRAINED_TEACHERS_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX)) &&
        row.program != null &&
        typeof row.program === 'object'
    )
  } catch {
    return []
  }
}

export function readGeneralRegistrationLocalSavePrograms(): Program[] {
  return readGeneralRegistrationLocalSaveRecords()
    .filter(r => r.id.startsWith(GENERAL_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX))
    .map(r => r.program)
}

export function readCompanySchoolRegistrationLocalSavePrograms(): Program[] {
  return readGeneralRegistrationLocalSaveRecords()
    .filter(r => r.id.startsWith(COMPANY_SCHOOL_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX))
    .map(r => r.program)
}

export function updateCompanySchoolRegistrationLocalSaveProgram(
  programId: string,
  patch: Partial<Program>
): Program | null {
  const records = readGeneralRegistrationLocalSaveRecords()
  const index = records.findIndex(record => record.id === programId)
  if (index < 0) return null

  const current = records[index]
  const updatedAt = new Date().toISOString()
  const updatedProgram: Program = {
    ...current.program,
    ...patch,
    id: current.program.id,
    createdAt: current.program.createdAt,
    updatedAt,
  }
  records[index] = {
    ...current,
    savedAt: updatedAt,
    program: updatedProgram,
  }
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: 1, items: records } satisfies LocalSaveFile)
  )
  return updatedProgram
}

export function deleteCompanySchoolRegistrationLocalSaveProgram(programId: string): boolean {
  const records = readGeneralRegistrationLocalSaveRecords()
  const nextRecords = records.filter(record => record.id !== programId)
  if (nextRecords.length === records.length) return false
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: 1, items: nextRecords } satisfies LocalSaveFile)
  )
  return true
}

export function readTrainedTeachersRegistrationLocalSavePrograms(): Program[] {
  return readGeneralRegistrationLocalSaveRecords()
    .filter(r => r.id.startsWith(TRAINED_TEACHERS_REGISTRATION_LOCAL_PROGRAM_ID_PREFIX))
    .map(r => r.program)
}

export function findGeneralRegistrationLocalSaveProgramById(id: string): Program | undefined {
  return readGeneralRegistrationLocalSaveRecords().find(r => r.id === id)?.program
}

export function persistGeneralRegistrationFormLocal(args: {
  draft: WritingFormDraft
  participant: ProgramRegistrationParticipantState
  programType: ProgramRegistrationType
  variant?: ProgramRegistrationFormVariant
  sponsorId?: string
  title?: string
  sessionRoundType?: ProgramRegistrationSessionRoundType
  educationScheduleMode?: ProgramRegistrationEducationScheduleMode
  educationScheduleLines?: string[]
  scheduleCurriculumDetailCount?: number
  editorExtras?: Omit<
    GeneralRegistrationEditorExtras,
    'programType' | 'sessionRoundType' | 'educationScheduleMode' | 'scheduleCurriculumDetailCount'
  >
}): Program {
  const variant = args.variant ?? 'general'
  const id =
    variant === 'economy'
      ? newCompanySchoolLocalProgramId()
      : variant === 'trainedTeachers'
        ? newTrainedTeachersLocalProgramId()
        : newLocalProgramId()
  const program = buildGeneralProgramListRowFromRegistrationSnapshot({
    id,
    participant: args.participant,
    programType: args.programType,
    variant,
    sponsorId: args.sponsorId,
    title: args.title,
    sessionRoundType: args.sessionRoundType,
    educationScheduleMode: args.educationScheduleMode,
    educationScheduleLines: args.educationScheduleLines,
    scheduleCurriculumDetailCount: args.scheduleCurriculumDetailCount,
    editorExtras: args.editorExtras,
  })
  const record: GeneralRegistrationLocalSaveRecord = {
    version: 1,
    id,
    savedAt: new Date().toISOString(),
    program,
    registrationDraft: cloneJson(args.draft),
  }

  const prev = readGeneralRegistrationLocalSaveRecords()
  const nextFile: LocalSaveFile = { version: 1, items: [...prev, record] }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextFile))

  return program
}

async function bindCreatedProgramMediaOrRollback(
  created: Program,
  bind: () => Promise<void>
): Promise<Program> {
  try {
    await bind()
    return created
  } catch (error) {
    const { deleteAdminProgramRemote } =
      await import('@/features/program/general/api/programs-api-client')
    await deleteAdminProgramRemote(created.id).catch(rollbackError => {
      console.error('[registration] rollback created program failed', created.id, rollbackError)
    })
    throw error
  }
}

export async function persistGeneralProgramRegistration(args: {
  draft: WritingFormDraft
  participant: ProgramRegistrationParticipantState
  programType: ProgramRegistrationType
  variant?: ProgramRegistrationFormVariant
  sponsorId?: string
  title?: string
  sessionRoundType?: ProgramRegistrationSessionRoundType
  educationScheduleMode?: ProgramRegistrationEducationScheduleMode
  educationScheduleLines?: string[]
  scheduleCurriculumDetailCount?: number
  editorExtras?: Omit<
    GeneralRegistrationEditorExtras,
    'programType' | 'sessionRoundType' | 'educationScheduleMode' | 'scheduleCurriculumDetailCount'
  >
  preparedFormBindings?:
    | import('@/features/program/general/lib/build-registration-create-form-bindings').RegistrationCreateFormBindingsPayload
    | null
  /** 일반 위저드 RHF Independent 스냅샷. 있으면 overlay apply snapshot을 쓰지 않는다. */
  programOverride?: Program
}): Promise<Program> {
  const { shouldUseRegistrationCreateFormBindings, assertRegistrationWizardRemoteReady } =
    await import('@/features/program/general/lib/registration-create-form-bindings-capabilities')
  if (!shouldUseRegistrationCreateFormBindings()) {
    assertRegistrationWizardRemoteReady()
  }

  const variant = args.variant ?? 'general'
  // 썸네일·첨부 업로드가 끝나기 전에 스냅샷하지 않음
  await awaitRecruitDetailMediaUploads()
  const id =
    variant === 'economy'
      ? newCompanySchoolLocalProgramId()
      : variant === 'trainedTeachers'
        ? newTrainedTeachersLocalProgramId()
        : newLocalProgramId()
  const program =
    args.programOverride ??
    buildGeneralProgramListRowFromRegistrationSnapshot({
      id,
      participant: args.participant,
      programType: args.programType,
      variant,
      sponsorId: args.sponsorId,
      title: args.title,
      sessionRoundType: args.sessionRoundType,
      educationScheduleMode: args.educationScheduleMode,
      educationScheduleLines: args.educationScheduleLines,
      scheduleCurriculumDetailCount: args.scheduleCurriculumDetailCount,
      editorExtras: args.editorExtras,
    })

  // 생성 요청 전에 스냅샷 — 일반은 recruitments[] 미디어 필드, 1사1교·교육받은 교사는 생성 후 PUT
  const recruitMediaOverlay = (() => {
    const leftover = collectSelectedRecruitOverlaysForProgram(program, true)
    if (variant !== 'economy') return leftover
    const rhf = peekCompanySchoolRegistrationRhf()
    if (rhf == null) return leftover
    return {
      ...leftover,
      ...serializeCompanySchoolRecruitmentForFormVersion(rhf.getValues().recruitment),
      // The scoped sidecar can contain an upload that completed after leaving the tab.
      ...pickRecruitmentCreateMediaOverlay(leftover),
    }
  })()
  if (variant !== 'general') assertRecruitDetailThumbnailOverlayReady(recruitMediaOverlay)

  const programForCreate = {
    ...program,
    registrationOverlay: {
      ...(program.registrationOverlay ?? {}),
      ...recruitMediaOverlay,
    },
  }

  if (variant === 'economy' && shouldUseCompanySchoolRemoteApi()) {
    const { createCompanySchoolProgram } = await import('@/features/program/1c-1s/api/service')
    const created = await createCompanySchoolProgram(programForCreate, args.preparedFormBindings)
    return bindCreatedProgramMediaOrRollback(created, () =>
      bindRecruitDetailMediaAfterProgramCreate(created.id, recruitMediaOverlay)
    )
  }

  if (variant === 'trainedTeachers' && shouldUseTrainedTeacherProgramsRemoteApi()) {
    const { applyTrainedTeacherTrainingEducationFormatAfterCreate, createTrainedTeacherProgram } =
      await import('@/features/program/trained-teachers/api/service')
    const created = await createTrainedTeacherProgram(programForCreate, args.preparedFormBindings)
    return bindCreatedProgramMediaOrRollback(created, async () => {
      await bindRecruitDetailMediaAfterProgramCreate(created.id, recruitMediaOverlay)
      // ■ 교사 연수 교육 형태 — 생성 API에 없는 필드라 생성 직후 detail PATCH (실패 시 생성 롤백)
      await applyTrainedTeacherTrainingEducationFormatAfterCreate(created.id, programForCreate)
    })
  }

  if (
    variant !== 'economy' &&
    variant !== 'trainedTeachers' &&
    shouldUseGeneralProgramsRemoteApi()
  ) {
    return createGeneralProgram(programForCreate, args.preparedFormBindings)
  }

  return persistGeneralRegistrationFormLocal(args)
}
