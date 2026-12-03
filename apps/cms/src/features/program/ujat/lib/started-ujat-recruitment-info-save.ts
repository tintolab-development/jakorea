import type { Program, RecruitmentInterviewConfig } from '@/types/domain'
import { parseRecruitmentInterviewConfig } from './recruitment-typed-contract'
import type { ProgramRecruitmentRequest } from '@/shared/api/generated/dashboard/schemas/programRecruitmentRequest'
import { patchProgramRecruitment } from '@/features/program/shared/api/program-recruitment-rows'
import {
  canUjatRecruitmentInfoEdit,
  isStartedUjatRecruitmentInfoOnly,
  resolveUjatRecruitmentInfoRow,
  type UjatRecruitmentInfoTab,
} from '../ui/detail-modal/info/ujat-program-info-edit'

export type StartedUjatRecruitmentSession = {
  programId: string
  tab: UjatRecruitmentInfoTab
  rowId: number
  revision: number
}

export type StartedUjatRecruitmentInfoPlan = {
  rowId: number
  body: ProgramRecruitmentRequest
}

type PlanResult = { ok: true; plan: StartedUjatRecruitmentInfoPlan | null } | { ok: false; message: string }

/** Pin the row identity and revision at form entry, not at save after a background refetch. */
export function captureStartedUjatRecruitmentSession(
  program: Program,
  tab: UjatRecruitmentInfoTab,
  now: Date = new Date()
): StartedUjatRecruitmentSession | null {
  const row = resolveUjatRecruitmentInfoRow(program, tab)
  if (!isStartedUjatRecruitmentInfoOnly(program, tab, now) ||
      !canUjatRecruitmentInfoEdit(program, tab, now) ||
      row?.id == null || typeof row.contentRevision !== 'number') return null
  return { programId: program.id, tab, rowId: row.id, revision: row.contentRevision }
}

/** The current interview editor stores exception block identifiers as numeric keys. */
export function canRepresentStartedUjatInterviewConfig(config: RecruitmentInterviewConfig | null | undefined): boolean {
  const ids = (config?.exceptions ?? []).map(exception => exception.id)
  return ids.every(id => typeof id === 'string' && /^\d+$/.test(id) && Number.isSafeInteger(Number(id))) &&
    new Set(ids).size === ids.length
}

function comparableInterviewConfig(value: unknown): string | null {
  const config = parseRecruitmentInterviewConfig(value)
  if (config == null) return null
  const sorted = (items?: string[]) => [...(items ?? [])].sort()
  return JSON.stringify({
    selectedSlotKeys: sorted(config.selectedSlotKeys),
    timeUnit: config.timeUnit ?? null,
    interviewTimeRange: config.interviewTimeRange ?? [],
    specificUnavailableDates: sorted(config.specificUnavailableDates),
    appliedUnavailableDates: sorted(config.appliedUnavailableDates),
    exclusion: [
      config.exclusionState?.excludeSaturday === true,
      config.exclusionState?.excludeSunday === true,
      config.exclusionState?.excludeHoliday === true,
    ],
    exceptions: (config.exceptions ?? []).map(item => ({
      id: item.id,
      exceptionDate: item.exceptionDate ?? null,
      selectedSlotKeys: sorted(item.selectedSlotKeys),
    })),
  })
}

function roundCurriculumAt(rounds: unknown, index: number): string {
  if (!Array.isArray(rounds)) return ''
  const round = rounds[index] as { curriculum?: unknown } | undefined
  return typeof round?.curriculum === 'string' ? round.curriculum.trim() : ''
}

function withoutRoundCurriculum(rounds: unknown, index: number | null): unknown {
  if (!Array.isArray(rounds) || index == null) return rounds
  return rounds.map((round, i) => {
    if (i !== index || round == null || typeof round !== 'object') return round
    const { curriculum: _curriculum, ...rest } = round as Record<string, unknown>
    return rest
  })
}

export function buildStartedUjatRecruitmentInfoPlan(args: {
  program: Program
  tab: UjatRecruitmentInfoTab
  session: StartedUjatRecruitmentSession | null
  values: object
  defaults: object | undefined
  /** True only for the current row's verified GET and owned live interview editor. */
  interviewConfigVerified?: boolean
  now?: Date
}): PlanResult {
  const { program, tab, session, now } = args
  const row = resolveUjatRecruitmentInfoRow(program, tab)
  if (!args.defaults || !session || !row || session.programId !== program.id || session.tab !== tab ||
      row.id !== session.rowId || row.contentRevision !== session.revision ||
      !isStartedUjatRecruitmentInfoOnly(program, tab, now) ||
      !canUjatRecruitmentInfoEdit(program, tab, now)) {
    return { ok: false, message: '모집 정보 및 수정 가능 기간을 다시 확인해 주세요.' }
  }

  const institution = tab === 'recruit_participant'
  const end = institution ? 'applicationEndDate' : 'volunteerApplicationEndDate'
  const published = institution ? 'participantRecruitmentAnnouncementPublished' : 'volunteerRecruitmentAnnouncementPublished'
  const notesNA = institution ? 'participantRecruitmentNotesNotApplicable' : 'volunteerRecruitmentNotesNotApplicable'
  const contact = institution ? 'recruitmentContactOrganizationName' : 'volunteerRecruitmentContactOrganizationName'
  type TextField = 'announcementTitle' | 'programDescription' | 'recruitmentGuide' | 'applicationMethod' |
    'learningSupportContent' | 'additionalContentHtml' | 'otherMatters' | 'contactName' | 'contactPhone' | 'contactEmail'
  const mappings: Array<[string, TextField]> = [
    ['announcementTitle', 'announcementTitle'],
    ['description', 'programDescription'],
    ['recruitmentGuide', 'recruitmentGuide'],
    ['applicationMethod', 'applicationMethod'],
    ['additionalContentHtml', 'additionalContentHtml'],
    [contact, 'contactName'],
    ['contactPhone', 'contactPhone'],
    ['contactEmail', 'contactEmail'],
    institution ? ['learningSupportContent', 'learningSupportContent'] : ['otherNotes', 'otherMatters'],
  ]
  const allowed = new Set([...mappings.map(([key]) => key), end, published, notesNA, 'oneLineIntroduction'])
  const interviewEditable = !institution && args.interviewConfigVerified === true &&
    canRepresentStartedUjatInterviewConfig(row.interviewConfig)
  if (interviewEditable) allowed.add('volunteerInterviewConfig')
  // Attachment names are display-only; the existing GET refreshes them even in read mode.
  const displayOnly = new Set(['attachmentFileNames'])
  const values = args.values as Record<string, unknown>
  const defaults = args.defaults as Record<string, unknown>
  const changed = (key: string) => JSON.stringify(values[key]) !== JSON.stringify(defaults[key])
  // 활동 기수(`rounds.{0|1}.curriculum`)는 모집 시작 후에도 고칠 수 있다. 회차의 다른 값은 잠근다.
  const activityTermIndex = tab === 'recruit_volunteer_h1' ? 0 : tab === 'recruit_volunteer_h2' ? 1 : null
  const activityTermOf = (source: Record<string, unknown>) =>
    activityTermIndex == null ? '' : roundCurriculumAt(source.rounds, activityTermIndex)
  const roundsChangedBeyondActivityTerm = () =>
    JSON.stringify(withoutRoundCurriculum(values.rounds, activityTermIndex)) !==
    JSON.stringify(withoutRoundCurriculum(defaults.rounds, activityTermIndex))
  for (const key of new Set([...Object.keys(values), ...Object.keys(defaults)])) {
    if (key === 'rounds' && activityTermIndex != null && !roundsChangedBeyondActivityTerm()) continue
    if (!allowed.has(key) && !displayOnly.has(key) && changed(key)) {
      return { ok: false, message: '모집 시작 이후에는 신청 및 면접 관련 설정을 수정할 수 없습니다. 수정 취소 후 다시 시도해 주세요.' }
    }
  }

  const body: ProgramRecruitmentRequest = {
    recruitmentType: institution ? 'PARTICIPANT' : 'VOLUNTEER',
  }
  const clearFields: string[] = []
  if (interviewEditable &&
      comparableInterviewConfig(values.volunteerInterviewConfig) !== comparableInterviewConfig(defaults.volunteerInterviewConfig)) {
    const config = parseRecruitmentInterviewConfig(values.volunteerInterviewConfig)
    if (!config || !canRepresentStartedUjatInterviewConfig(config)) {
      return { ok: false, message: '면접 진행 가능 일정을 확인해 주세요.' }
    }
    body.interviewConfig = config
  }
  for (const [key, wire] of mappings) {
    if (!changed(key)) continue
    const raw = values[key]
    if (raw != null && typeof raw !== 'string') return { ok: false, message: '입력값을 확인해 주세요.' }
    const next = typeof raw === 'string' ? raw.trim() : ''
    if (next) body[wire] = next
    else clearFields.push(wire)
  }
  if (changed(end)) {
    const value = values[end]
    const text = typeof value === 'string' ? value.trim() : ''
    const endMs = /^\d{4}-\d{2}-\d{2}$/.test(text)
      ? Date.parse(text + 'T23:59:59.999+09:00') : Date.parse(text)
    const startMs = Date.parse(row.startAt ?? '')
    if (!Number.isFinite(endMs) || !Number.isFinite(startMs) || endMs < startMs) {
      return { ok: false, message: '모집 종료일을 확인해 주세요.' }
    }
    body.endAt = text
  }
  if (changed(published)) {
    const choice = values[published]
    if (choice !== 'published' && choice !== 'unpublished') return { ok: false, message: '공고 게시 여부를 확인해 주세요.' }
    body.announcementPublished = choice === 'published'
  }
  if (changed(notesNA) || changed('oneLineIntroduction')) {
    const choice = values[notesNA]
    if (choice !== 'applicable' && choice !== 'not_applicable') return { ok: false, message: '입력값을 확인해 주세요.' }
    const notApplicable = choice === 'not_applicable'
    const raw = values.oneLineIntroduction
    const notes = !notApplicable && typeof raw === 'string' ? raw.trim() : ''
    if (notes) body.remarks = notes
    else clearFields.push('remarks')
    body.remarksNotApplicable = notApplicable
  }
  if (activityTermIndex != null) {
    const nextTerm = activityTermOf(values)
    if (nextTerm !== activityTermOf(defaults)) {
      if (nextTerm) body.activityTerm = nextTerm
      else clearFields.push('activityTerm')
    }
  }
  if (clearFields.length) body.clearFields = clearFields
  if (Object.keys(body).length === 1) return { ok: true, plan: null }
  body.expectedRevision = session.revision
  return { ok: true, plan: { rowId: session.rowId, body } }
}

export class StartedUjatRecruitmentRefetchError extends Error {
  constructor() {
    super('모집 정보는 저장되었으나 최신 정보를 다시 조회하지 못했습니다.')
    this.name = 'StartedUjatRecruitmentRefetchError'
  }
}

/** Never fall back to a program-wide PATCH or a different recruitment row. */
export async function persistStartedUjatRecruitmentInfo(args: {
  program: Program
  plan: StartedUjatRecruitmentInfoPlan
  refetchProgram: (id: string) => Promise<Program>
}): Promise<Program> {
  const id = Number(args.program.id)
  if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(args.plan.rowId) || args.plan.rowId <= 0) {
    throw new Error('모집 정보를 다시 조회해 주세요.')
  }
  const inlineFields = ['programDescription', 'recruitmentGuide', 'applicationMethod',
    'learningSupportContent', 'additionalContentHtml', 'otherMatters', 'remarks']
  const changesInlineContent = inlineFields.some(field =>
    Object.prototype.hasOwnProperty.call(args.plan.body, field) ||
    args.plan.body.clearFields?.includes(field))
  if (changesInlineContent) {
    const rows = (args.program.programRecruitments ?? []).filter(row => row.id === args.plan.rowId)
    if (rows.length !== 1 || rows[0].ujatRecruitmentInfoWindow?.inlineImageBindingSupported !== true) {
      throw new Error('본문 이미지 안전 저장을 지원하는 최신 모집 정보를 다시 조회해 주세요.')
    }
  }
  // The supported server binds persisted inline references inside this row PATCH.
  // Never call the legacy program-wide replacement route from a started-row edit.
  await patchProgramRecruitment(id, args.plan.rowId, args.plan.body, {
    skipGlobalErrorAlert: true,
    syncInlineImages: false,
  })
  try {
    return await args.refetchProgram(args.program.id)
  } catch {
    throw new StartedUjatRecruitmentRefetchError()
  }
}
