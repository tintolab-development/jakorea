import type { Program } from '@/types/domain'
import type { ProgramRecruitmentRequest } from '@/shared/api/generated/dashboard/schemas/programRecruitmentRequest'
import { pickRecruitmentCopyRow, type RecruitmentCopyAudience } from '@/features/program/shared/lib/recruitment-row-copy'
import { patchProgramRecruitment } from '@/features/program/shared/api/program-recruitment-rows'
import { canGeneralProgramRecruitmentInfoEdit, isStartedGeneralRecruitmentInfoOnly } from './common-info-edit-policy'

const FIELDS = {
  participant: {
    end: 'applicationEndDate', published: 'participantRecruitmentAnnouncementPublished',
    contact: ['recruitmentContactOrganizationName', 'contactPhone', 'contactEmail'],
    remarks: 'remarks', na: 'participantRecruitmentNotesNotApplicable',
    protected: ['applicationStartDate', 'studentListRequired', 'participantRecruitmentPreEducationRequired',
      'participantRecruitmentCertificateProvided', 'participantRecruitmentMaxInstructors', 'participantRecruitmentMaxClassCount',
      'participantRecruitmentMaxScheduleCount', 'participantRecruitmentMaxSessionsPerDay',
      'participantRecruitmentInterviewEnabled', 'participantProgramOperationStartDate', 'participantProgramOperationEndDate',
      'targetLevels', 'educationTargetDetail', 'documentPassAnnouncementDate', 'documentPassAnnouncementMethod',
      'interviewStartDate', 'interviewEndDate', 'interviewMethod', 'resultAnnouncementDate', 'resultAnnouncementMethod'],
  },
  instructor: {
    end: 'instructorApplicationEndDate', published: 'instructorRecruitmentAnnouncementPublished',
    contact: ['instructorRecruitmentContactOrganizationName', 'instructorContactPhone', 'instructorContactEmail'],
    remarks: 'instructorRecruitmentRemarks', na: 'instructorRecruitmentNotesNotApplicable',
    protected: ['instructorApplicationStartDate', 'instructorProgramOperationStartDate', 'instructorProgramOperationEndDate',
      'instructorCapacity', 'instructorTargets', 'instructorTargetDetail', 'finalPassAnnouncementDate', 'finalPassAnnouncementMethod'],
  },
  volunteer: {
    end: 'volunteerApplicationEndDate', published: 'volunteerRecruitmentAnnouncementPublished',
    contact: ['volunteerRecruitmentContactOrganizationName', 'volunteerContactPhone', 'volunteerContactEmail'],
    remarks: 'oneLineIntroduction', na: 'volunteerRecruitmentNotesNotApplicable',
    protected: ['volunteerApplicationStartDate', 'volunteerProgramOperationStartDate', 'volunteerProgramOperationEndDate',
      'volunteerTargets', 'volunteerTargetDetail', 'volunteerRecruitmentInterviewEnabled', 'volunteerInterviewConfig',
      'interviewStartDate', 'interviewEndDate', 'interviewMethod', 'documentPassAnnouncementDate', 'documentPassAnnouncementMethod',
      'finalPassAnnouncementDate', 'finalPassAnnouncementMethod', 'volunteerRecruitmentNoticeExposure'],
  },
} as const

export type StartedGeneralRecruitmentInfoSavePlan = {
  rowId: number
  body: ProgramRecruitmentRequest
}

type PlanResult = { ok: true; plan: StartedGeneralRecruitmentInfoSavePlan | null } | { ok: false; message: string }

/**
 * Do not reuse a full-form recruitment snapshot after start: even unchanged form defaults
 * can carry stale application settings, dates, or interview overlays. Explicitly map the
 * edited ordinary information of the addressed row. The server synchronizes its mirror atomically.
 */
export function buildStartedGeneralRecruitmentInfoSavePlan(args: {
  program: Program
  audience: RecruitmentCopyAudience
  values: object
  defaults: object | undefined
  now?: Date
}): PlanResult {
  const { program, audience, now } = args
  const type = audience === 'participant' ? 'PARTICIPANT' : audience === 'instructor' ? 'INSTRUCTOR' : 'VOLUNTEER'
  const row = pickRecruitmentCopyRow(program, audience)
  if (!args.defaults || row?.id == null || !isStartedGeneralRecruitmentInfoOnly(program, type, now) ||
      !canGeneralProgramRecruitmentInfoEdit(program, type, now)) {
    return { ok: false, message: '모집 정보 및 수정 가능 기간을 다시 확인해 주세요.' }
  }
  const fields = FIELDS[audience]
  const values = args.values as Record<string, unknown>
  const defaults = args.defaults as Record<string, unknown>
  const changed = (key: string) => JSON.stringify(values[key]) !== JSON.stringify(defaults[key])
  if (fields.protected.some(changed)) {
    return { ok: false, message: '모집 시작 이후에는 신청 및 면접 관련 설정을 수정할 수 없습니다. 수정 취소 후 다시 시도해 주세요.' }
  }
  const body: ProgramRecruitmentRequest = { recruitmentType: type }
  const clearFields: string[] = []
  type TextField = 'contactName' | 'contactPhone' | 'contactEmail' | 'programDescription' |
    'recruitmentGuide' | 'applicationMethod' | 'additionalContentHtml' | 'learningSupportContent' | 'otherMatters'
  const setText = (key: string, wire: TextField) => {
    if (!changed(key)) return
    const raw = values[key]
    const next = typeof raw === 'string' ? raw.trim() : ''
    if (next) body[wire] = next
    else clearFields.push(wire)
  }
  if (changed(fields.end)) {
    const end = values[fields.end]
    if (typeof end !== 'string' || !end.trim() || !Number.isFinite(Date.parse(end))) {
      return { ok: false, message: '모집 종료일을 확인해 주세요.' }
    }
    body.endAt = end
  }
  if (changed(fields.published)) {
    const choice = values[fields.published]
    if (choice !== 'published' && choice !== 'unpublished') return { ok: false, message: '공고 게시 여부를 확인해 주세요.' }
    body.announcementPublished = choice === 'published'
  }
  setText(fields.contact[0], 'contactName')
  setText(fields.contact[1], 'contactPhone')
  setText(fields.contact[2], 'contactEmail')
  setText('description', 'programDescription')
  setText('recruitmentGuide', 'recruitmentGuide')
  setText('applicationMethod', 'applicationMethod')
  setText('additionalContentHtml', 'additionalContentHtml')
  if (audience === 'participant') setText('learningSupportContent', 'learningSupportContent')
  else setText('otherNotes', 'otherMatters')
  if (changed(fields.remarks) || changed(fields.na)) {
    const notApplicable = values[fields.na] === 'not_applicable'
    const rawRemarks = values[fields.remarks]
    const remarks = !notApplicable && typeof rawRemarks === 'string' ? rawRemarks.trim() : ''
    if (remarks) body.remarks = remarks
    else clearFields.push('remarks')
    body.remarksNotApplicable = notApplicable
  }
  if (clearFields.length) body.clearFields = clearFields
  if (Object.keys(body).length === 1) return { ok: true, plan: null }
  if (typeof row.contentRevision === 'number') body.expectedRevision = row.contentRevision
  return {
    ok: true,
    plan: {
      rowId: row.id,
      body,
    },
  }
}

/** The row PATCH commits canonical content and its scoped mirror together. */
export async function persistStartedGeneralRecruitmentInfoSave(args: {
  program: Program
  plan: StartedGeneralRecruitmentInfoSavePlan
  refetchProgram: (programId: string) => Promise<Program>
}): Promise<{ mode: 'row'; program: Program }> {
  const id = Number(args.program.id)
  if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(args.plan.rowId) || args.plan.rowId <= 0) {
    throw new Error('모집 정보를 다시 조회해 주세요.')
  }
  await patchProgramRecruitment(id, args.plan.rowId, args.plan.body)
  return { mode: 'row', program: await args.refetchProgram(args.program.id) }
}
