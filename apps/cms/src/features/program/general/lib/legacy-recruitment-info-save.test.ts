import { describe, expect, it, vi } from 'vitest'
import type { Program } from '@/types/domain'
import {
  buildLegacyRecruitmentInfoSavePlan, captureLegacyRecruitmentInfoSession, resolveLegacyRecruitmentInfoMode,
} from './legacy-recruitment-info-save'
import customInstance from '@/shared/api/orval-mutator'
import { patchLegacyRecruitmentInfo } from '@/features/program/shared/api/program-recruitment-rows'

vi.mock('@/shared/api/orval-mutator', () => ({ default: vi.fn() }))
vi.mock('@/features/program/shared/api/program-inline-images', () => ({ syncProgramInlineImages: vi.fn() }))

const now = new Date('2026-06-01T12:00:00+09:00')
const program = {
  id: '101', backendProgramType: 'COMPANY_SCHOOL', startDate: '2026-01-01', endDate: '2026-12-31',
  updatedAt: '2026-05-01T02:03:04.123456Z',
  programRecruitments: [
    { id: 11, recruitmentType: 'PARTICIPANT', startAt: '2026-05-01T00:00:00Z', contentRevision: 5 },
    { id: 12, recruitmentType: 'INSTRUCTOR', startAt: '2026-05-02T00:00:00Z', contentRevision: 6 },
  ],
} as Program

function plan(defaults: object, values: object, audience: 'participant' | 'instructor' = 'participant', p = program) {
  const session = captureLegacyRecruitmentInfoSession(p, audience, defaults, now)
  if (!session) throw Error('missing scoped session')
  return buildLegacyRecruitmentInfoSavePlan({ program: p, session, audience, values, now })
}

describe('JA-45 legacy scoped recruitment information', () => {
  it('sends only changed participant information with the exact revision', () => {
    const defaults = { description: 'old', remarks: 'keep', contactPhone: '010-1111-2222', participantRecruitmentAnnouncementPublished: 'published', applicationEndDate: '2026-06-30', targetLevels: ['high'] }
    expect(plan(defaults, { ...defaults, description: 'new', contactPhone: '010-3333-4444', participantRecruitmentAnnouncementPublished: 'unpublished' })).toEqual({
      ok: true, body: { recruitmentType: 'PARTICIPANT', programDescription: 'new', contactPhone: '010-3333-4444', announcementPublished: false, expectedRevision: 5 },
    })
  })

  it('uses instructor row and remark fields without sending participant or operational data', () => {
    const defaults = { instructorRecruitmentRemarks: 'old', remarks: 'keep participant', instructorContactEmail: 'old@example.com' }
    expect(plan(defaults, { ...defaults, instructorRecruitmentRemarks: '', instructorContactEmail: 'new@example.com' }, 'instructor')).toEqual({
      ok: true, body: { recruitmentType: 'INSTRUCTOR', contactEmail: 'new@example.com', clearFields: ['remarks'], expectedRevision: 6 },
    })
  })

  it('supports trained teachers and rejects staff edits for that type', () => {
    const p = { ...program, backendProgramType: 'TRAINED_TEACHER' }
    expect(plan({ remarks: 'old', participantRecruitmentNotesNotApplicable: 'applicable' }, { remarks: '', participantRecruitmentNotesNotApplicable: 'not_applicable' }, 'participant', p)).toEqual({
      ok: true, body: { recruitmentType: 'PARTICIPANT', remarksNotApplicable: true, clearFields: ['remarks'], expectedRevision: 5 },
    })
    expect(resolveLegacyRecruitmentInfoMode(p, 'instructor', now)).toBe('blocked')
  })

  it('keeps pre-start legacy save available and leaves other program types unchanged', () => {
    expect(resolveLegacyRecruitmentInfoMode(program, 'participant', new Date('2026-04-01T00:00:00Z'))).toBe('full')
    expect(resolveLegacyRecruitmentInfoMode({ ...program, backendProgramType: 'GENERAL_ORGANIZATION' }, 'participant', now)).toBeNull()
    expect(resolveLegacyRecruitmentInfoMode({ ...program, backendProgramType: 'UJAT' }, 'participant', now)).toBeNull()
    expect(resolveLegacyRecruitmentInfoMode({ ...program, backendProgramType: 'GEMINI' }, 'participant', now)).toBeNull()
  })

  it('rejects missing or ambiguous rows, missing version tokens and ended business', () => {
    for (const p of [
      { ...program, programRecruitments: [] },
      { ...program, programRecruitments: [...program.programRecruitments!, { ...program.programRecruitments![0], id: 99 }] },
      { ...program, updatedAt: '' },
      { ...program, endDate: '2026-05-31' },
      { ...program, programRecruitments: [{ ...program.programRecruitments![0], contentRevision: undefined }] },
    ]) expect(resolveLegacyRecruitmentInfoMode(p, 'participant', now)).toBe('blocked')
  })

  it('rejects stale program/row versions, mismatched audience or ended window', () => {
    const defaults = { remarks: 'old' }
    const session = captureLegacyRecruitmentInfoSession(program, 'participant', defaults, now)!
    const values = { remarks: 'new' }
    for (const p of [
      { ...program, updatedAt: '2026-05-01T02:03:04.123457Z' },
      { ...program, programRecruitments: [{ ...program.programRecruitments![0], contentRevision: 6 }] },
      { ...program, endDate: '2026-05-31' },
    ]) expect(buildLegacyRecruitmentInfoSavePlan({ program: p, session, audience: 'participant', values, now }).ok).toBe(false)
    expect(buildLegacyRecruitmentInfoSavePlan({ program, session, audience: 'instructor', values, now }).ok).toBe(false)
  })

  it('sends a changed end date for participant and instructor rows like general programs', () => {
    expect(plan({ applicationEndDate: '2026-06-30T14:59:59.999Z' }, { applicationEndDate: '2026-07-10' })).toEqual({
      ok: true, body: { recruitmentType: 'PARTICIPANT', endAt: '2026-07-10', expectedRevision: 5 },
    })
    expect(plan({ instructorApplicationEndDate: '2026-06-30' }, { instructorApplicationEndDate: '2026-07-01' }, 'instructor')).toEqual({
      ok: true, body: { recruitmentType: 'INSTRUCTOR', endAt: '2026-07-01', expectedRevision: 6 },
    })
    expect(plan({ applicationEndDate: '2026-06-30' }, { applicationEndDate: '' }).ok).toBe(false)
  })

  it('treats the same Seoul end date as unchanged and rejects an end date before the row start', () => {
    expect(plan({ applicationEndDate: '2026-06-30T14:59:59.999Z' }, { applicationEndDate: '2026-06-30' })).toEqual({ ok: true, body: null })
    // 참여 행 시작 2026-05-01 09:00 KST
    expect(plan({ applicationEndDate: '2026-06-30' }, { applicationEndDate: '2026-04-30' }).ok).toBe(false)
    expect(plan({ applicationEndDate: '2026-06-30' }, { applicationEndDate: '2026-05-01' })).toEqual({
      ok: true, body: { recruitmentType: 'PARTICIPANT', endAt: '2026-05-01', expectedRevision: 5 },
    })
  })

  it('rejects protected values rather than silently discarding them', () => {
    for (const key of ['applicationStartDate', 'instructorApplicationStartDate', 'attachmentFileNames', 'additionalContentHtml', 'targetLevels', 'teacherTrainingEnabled', 'instructorContactPhone']) {
      expect(plan({ [key]: 'old' }, { [key]: 'new' }).ok).toBe(false)
    }
  })

  it('rejects masked contact, invalid telephone, and embedded media changes', () => {
    expect(plan({ contactPhone: '010-1111-2222' }, { contactPhone: '010-****-2222' }).ok).toBe(false)
    expect(plan({ contactPhone: '' }, { contactPhone: '123' }).ok).toBe(false)
    expect(plan({ description: '' }, { description: '<img src="file-object:123">' }).ok).toBe(false)
    expect(plan({ description: '<img src="file-object:123">' }, { description: '' }).ok).toBe(false)
  })

  it('does not write unchanged form values, including unchanged masked data', () => {
    expect(plan({ contactPhone: '010-****-2222', remarks: 'keep' }, { contactPhone: '010-****-2222', remarks: 'keep' })).toEqual({ ok: true, body: null })
  })

  it('uses only the guarded endpoint and preserves microsecond version precision; no fallback on error', async () => {
    vi.mocked(customInstance).mockReset()
    vi.mocked(customInstance).mockRejectedValueOnce(new Error('conflict'))
    const body = { recruitmentType: 'PARTICIPANT' as const, remarks: 'new', expectedRevision: 5 }
    await expect(patchLegacyRecruitmentInfo(101, 11, program.updatedAt as string, body)).rejects.toThrow('conflict')
    expect(customInstance).toHaveBeenCalledTimes(1)
    expect(customInstance).toHaveBeenCalledWith({
      url: '/api/admin/programs/101/recruitments/11/legacy-info', method: 'PATCH',
      headers: { 'If-Match': '"2026-05-01T02:03:04.123456Z"' }, data: body,
    })
  })
})
