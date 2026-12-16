import type { Program } from '@/types/domain'
import type { ProgramRecruitmentRequest } from '@/shared/api/generated/dashboard/schemas/programRecruitmentRequest'
import { isValidKoreanPhoneNumber } from '@jakorea/domain/shared/korean-phone'
import { isCommonInfoEditPeriodOpen, isProgramOperationStartLocked } from '@/features/program/shared/lib/program-edit-window'
import type { RecruitmentCopyAudience } from '@/features/program/shared/lib/recruitment-row-copy'

export type LegacyRecruitmentInfoMode = 'full' | 'scoped' | 'blocked'
export const LEGACY_INFO_RELOAD_MESSAGE = '모집 정보가 변경되었거나 수정 가능 기간을 확인할 수 없습니다. 수정 취소 후 다시 조회해 주세요.'
export const LEGACY_INFO_PROTECTED_MESSAGE = '모집 시작 이후에는 신청 설정, 모집 시작일, 이미지 및 첨부파일을 수정할 수 없습니다. 수정 취소 후 다시 시도해 주세요.'
export const LEGACY_INFO_MEDIA_MESSAGE = '이미지가 포함된 내용은 이 수정 화면에서 변경할 수 없습니다.'

const EMBEDDED_MEDIA = /<\s*(?:img|picture|source|svg|video|audio|iframe|object|embed)\b|!\[[^\]]*\]\(|file-object\s*:|\/api\/(?:admin|portal\/public)\/files\/|data\s*:\s*image\/|\bsrcset\s*=|\burl\s*\(/i

export function hasLegacyRecruitmentEmbeddedMedia(value: unknown): boolean {
  return typeof value === 'string' && EMBEDDED_MEDIA.test(value)
}

function legacyType(program: Program) {
  return program.backendProgramType?.trim().toUpperCase()
}

function isLegacyProgram(program: Program) {
  const type = legacyType(program)
  return type === 'COMPANY_SCHOOL' || type === 'ONE_COMPANY_ONE_SCHOOL' || type === 'TRAINED_TEACHER'
}

function addressedRows(program: Program, audience: RecruitmentCopyAudience) {
  const type = audience === 'participant' ? 'PARTICIPANT' : audience === 'instructor' ? 'INSTRUCTOR' : 'VOLUNTEER'
  return (program.programRecruitments ?? []).filter(row => row.recruitmentType === type)
}

function dateMs(value: unknown) {
  if (value instanceof Date) return value.getTime()
  if (typeof value !== 'string' || !value.trim()) return Number.NaN
  return Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T00:00:00+09:00' : value)
}

/** 서울 달력 날짜(YYYY-MM-DD). 날짜 전용 값은 서울 00:00으로 읽는다. */
function seoulYmd(value: unknown): string | null {
  const ms = dateMs(value)
  if (!Number.isFinite(ms)) return null
  return new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' })
}

function programVersion(program: Program): string | null {
  // 원격 GET의 마이크로초 정밀도 토큰을 그대로 사용한다.
  if (typeof program.updatedAt !== 'string' || !Number.isFinite(Date.parse(program.updatedAt))) return null
  return program.updatedAt
}

export type LegacyRecruitmentInfoSession = {
  programId: string
  audience: 'participant' | 'instructor'
  rowId: number
  expectedRevision: number
  expectedUpdatedAt: string
  defaults: Record<string, unknown>
}

function address(program: Program, audience: RecruitmentCopyAudience) {
  const rows = addressedRows(program, audience)
  const row = rows.length === 1 ? rows[0] : undefined
  const version = programVersion(program)
  const programId = Number(program.id)
  if (!row || typeof row.id !== 'number' || !Number.isSafeInteger(row.id) || row.id <= 0 ||
      typeof row.contentRevision !== 'number' || !Number.isSafeInteger(row.contentRevision) || row.contentRevision <= 0 ||
      !Number.isSafeInteger(programId) || programId <= 0 || !version) return null
  return { rowId: row.id, expectedRevision: row.contentRevision, expectedUpdatedAt: version }
}

/** 원격 1사1교·교육받은 교사만 적용. 다른 프로그램은 기존 수정 정책을 그대로 사용한다. */
export function resolveLegacyRecruitmentInfoMode(
  program: Program,
  audience: RecruitmentCopyAudience,
  now = new Date()
): LegacyRecruitmentInfoMode | null {
  if (!isLegacyProgram(program)) return null
  if (audience === 'volunteer' || (legacyType(program) === 'TRAINED_TEACHER' && audience === 'instructor')) return 'blocked'
  if (!isCommonInfoEditPeriodOpen(program.endDate, now)) return 'blocked'
  const rows = addressedRows(program, audience)
  const recruitmentType = audience === 'participant' ? 'PARTICIPANT' : 'INSTRUCTOR'
  const started = rows.some(row => dateMs(row.startAt) <= now.getTime()) ||
    isProgramOperationStartLocked(program, recruitmentType, now)
  // 시작 전에는 기존 등록/모집 설정 저장 경로를 유지한다.
  if (!started && rows.length === 1 && Number.isFinite(dateMs(rows[0].startAt)) &&
      dateMs(rows[0].startAt) > now.getTime()) return 'full'
  // 모집행이 없는 미게시 초기 데이터는 사업 시작 전의 기존 설정 경로만 유지한다.
  if (!started && rows.length === 0 && dateMs(program.startDate) > now.getTime() &&
      (audience !== 'participant' || !Number.isFinite(dateMs(program.applicationStartDate)) ||
        dateMs(program.applicationStartDate) > now.getTime())) return 'full'
  // 모집행이 없거나 중복되거나 버전을 확인할 수 없으면 전체 PATCH로 우회하지 않는다.
  return address(program, audience) ? 'scoped' : 'blocked'
}

export function captureLegacyRecruitmentInfoSession(
  program: Program,
  audience: RecruitmentCopyAudience,
  defaults: object,
  now = new Date()
): LegacyRecruitmentInfoSession | null {
  if (resolveLegacyRecruitmentInfoMode(program, audience, now) !== 'scoped' || audience === 'volunteer') return null
  const target = address(program, audience)
  if (!target) return null
  return { programId: program.id, audience, ...target, defaults: { ...defaults } }
}

const FIELDS = {
  participant: {
    end: 'applicationEndDate',
    published: 'participantRecruitmentAnnouncementPublished',
    name: 'recruitmentContactOrganizationName', phone: 'contactPhone', email: 'contactEmail',
    remarks: 'remarks', na: 'participantRecruitmentNotesNotApplicable',
  },
  instructor: {
    end: 'instructorApplicationEndDate',
    published: 'instructorRecruitmentAnnouncementPublished',
    name: 'instructorRecruitmentContactOrganizationName', phone: 'instructorContactPhone', email: 'instructorContactEmail',
    remarks: 'instructorRecruitmentRemarks', na: 'instructorRecruitmentNotesNotApplicable',
  },
} as const

type PlanResult =
  | { ok: true; body: ProgramRecruitmentRequest | null }
  | { ok: false; message: string }

/** 변경된 일반 정보만 허용한다. 화면 밖 설정 및 파일 필드의 변경은 무시하지 않고 거절한다. */
export function buildLegacyRecruitmentInfoSavePlan(args: {
  program: Program
  session: LegacyRecruitmentInfoSession
  audience: RecruitmentCopyAudience
  values: object
  now?: Date
}): PlanResult {
  const { program, session, audience, now } = args
  const target = address(program, audience)
  if (resolveLegacyRecruitmentInfoMode(program, audience, now) !== 'scoped' ||
      session.programId !== program.id || session.audience !== audience ||
      !target || session.rowId !== target.rowId ||
      session.expectedRevision !== target.expectedRevision ||
      session.expectedUpdatedAt !== target.expectedUpdatedAt) {
    return { ok: false, message: LEGACY_INFO_RELOAD_MESSAGE }
  }
  const fields = FIELDS[session.audience]
  const values = args.values as Record<string, unknown>
  const changed = (key: string) => JSON.stringify(values[key]) !== JSON.stringify(session.defaults[key])
  const allowed = new Set<string>(['description', ...Object.values(fields)])
  if (Array.from(new Set([...Object.keys(session.defaults), ...Object.keys(values)])).some(key => !allowed.has(key) && changed(key))) {
    return { ok: false, message: LEGACY_INFO_PROTECTED_MESSAGE }
  }
  const body: ProgramRecruitmentRequest = {
    recruitmentType: session.audience === 'participant' ? 'PARTICIPANT' : 'INSTRUCTOR',
  }
  const clearFields: string[] = []
  const texts = [
    ['description', 'programDescription'], [fields.name, 'contactName'],
    [fields.phone, 'contactPhone'], [fields.email, 'contactEmail'],
  ] as const
  for (const [key, wire] of texts) {
    if (!changed(key)) continue
    const raw = values[key]
    if (raw != null && typeof raw !== 'string') return { ok: false, message: '입력값을 확인해 주세요.' }
    const value = typeof raw === 'string' ? raw.trim() : ''
    if (hasLegacyRecruitmentEmbeddedMedia(value) || hasLegacyRecruitmentEmbeddedMedia(session.defaults[key])) return { ok: false, message: LEGACY_INFO_MEDIA_MESSAGE }
    if (wire !== 'programDescription' && value.includes('*')) return { ok: false, message: '마스킹되지 않은 문의처 정보를 입력해 주세요.' }
    if (wire === 'contactPhone' && value && !isValidKoreanPhoneNumber(value)) return { ok: false, message: '올바른 전화번호 형식이 아닙니다 (예: 010-1234-5678)' }
    if (value) body[wire] = value
    else clearFields.push(wire)
  }
  // 모집 시작 뒤에도 종료일은 일반 프로그램과 같이 수정한다(시작일은 화면에서 잠금).
  // 서울 날짜(YYYY-MM-DD)로 보내 그날 23:59:59.999까지 포함되게 하고, 같은 날짜면 보내지 않는다.
  if (changed(fields.end)) {
    const endYmd = seoulYmd(values[fields.end])
    if (endYmd == null) return { ok: false, message: '모집 종료일을 확인해 주세요.' }
    if (endYmd !== seoulYmd(session.defaults[fields.end])) {
      const row = addressedRows(program, session.audience)[0]
      const startYmd = seoulYmd(row?.startAt)
      if (startYmd != null && endYmd < startYmd) {
        return { ok: false, message: '모집 종료일은 모집 시작일 이후로 선택해 주세요.' }
      }
      body.endAt = endYmd
    }
  }
  if (changed(fields.published)) {
    const value = values[fields.published]
    if (value !== 'published' && value !== 'unpublished') return { ok: false, message: '공고 게시 여부를 확인해 주세요.' }
    body.announcementPublished = value === 'published'
  }
  if (changed(fields.remarks) || changed(fields.na)) {
    const raw = values[fields.remarks]
    const na = values[fields.na]
    if (raw != null && typeof raw !== 'string') return { ok: false, message: '비고를 확인해 주세요.' }
    if (changed(fields.na) && na !== 'not_applicable' && na !== 'applicable') return { ok: false, message: '비고 입력 여부를 확인해 주세요.' }
    const value = na === 'not_applicable' ? '' : typeof raw === 'string' ? raw.trim() : ''
    if (hasLegacyRecruitmentEmbeddedMedia(value) || hasLegacyRecruitmentEmbeddedMedia(session.defaults[fields.remarks])) return { ok: false, message: LEGACY_INFO_MEDIA_MESSAGE }
    if (value) body.remarks = value
    else clearFields.push('remarks')
    if (changed(fields.na)) body.remarksNotApplicable = na === 'not_applicable'
  }
  if (clearFields.length) body.clearFields = clearFields
  if (Object.keys(body).length === 1) return { ok: true, body: null }
  body.expectedRevision = session.expectedRevision
  return { ok: true, body }
}
