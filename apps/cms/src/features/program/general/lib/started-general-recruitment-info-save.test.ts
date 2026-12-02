import { describe, expect, it, vi } from 'vitest'
import type { Program } from '@/types/domain'
import { patchProgramRecruitment } from '@/features/program/shared/api/program-recruitment-rows'
import { buildStartedGeneralRecruitmentInfoSavePlan, persistStartedGeneralRecruitmentInfoSave } from './started-general-recruitment-info-save'

vi.mock('@/features/program/shared/api/program-recruitment-rows', () => ({ patchProgramRecruitment: vi.fn() }))

const now = new Date('2026-06-01T12:00:00+09:00')
const program = {
  id: '101', title: '테스트', backendProgramType: 'GENERAL_ORGANIZATION', endDate: '2026-12-31',
  programRecruitments: [
    { id: 11, recruitmentType: 'PARTICIPANT', startAt: '2026-05-01T00:00:00Z', contentRevision: 5 },
    { id: 12, recruitmentType: 'INSTRUCTOR', startAt: '2026-05-01T00:00:00Z', contentRevision: 6 },
    { id: 13, recruitmentType: 'VOLUNTEER', startAt: '2026-05-01T00:00:00Z', contentRevision: 7 },
  ],
} as Program

describe('JA-45 started general recruitment ordinary information', () => {
  it('sends only changed participant copy, publish and end date, retaining revision and row identity', () => {
    const defaults = { description: 'old', applicationStartDate: 'old-start', applicationEndDate: '2026-06-02',
      participantRecruitmentAnnouncementPublished: 'published', targetLevels: ['HIGH'], recruitmentGuide: 'unchanged' }
    const result = buildStartedGeneralRecruitmentInfoSavePlan({ program, audience: 'participant', defaults, now,
      values: { ...defaults, description: 'new', applicationEndDate: '2026-06-03', participantRecruitmentAnnouncementPublished: 'unpublished' } })
    expect(result.ok).toBe(true)
    if (!result.ok || !result.plan) throw new Error('missing plan')
    expect(result.plan.rowId).toBe(11)
    expect(result.plan.body).toEqual({ recruitmentType: 'PARTICIPANT', programDescription: 'new', endAt: '2026-06-03', announcementPublished: false, expectedRevision: 5 })
    expect(Object.keys(result.plan).sort()).toEqual(['body', 'rowId'])
  })

  it('publishes a previously unpublished general participant recruitment at the exact KST start', async () => {
    const start = new Date('2026-05-01T09:00:00+09:00')
    const defaults = { participantRecruitmentAnnouncementPublished: 'unpublished',
      applicationStartDate: '2026-05-01T00:00:00Z',
      applicationEndDate: '2026-06-02',
      additionalContentHtml: '<img src="file-object:42" />' }
    const values = { ...defaults, participantRecruitmentAnnouncementPublished: 'published' }
    const result = buildStartedGeneralRecruitmentInfoSavePlan({ program, audience: 'participant', defaults, values, now: start })
    if (!result.ok || !result.plan) throw new Error('missing publication plan')
    expect(result.plan).toEqual({ rowId: 11, body: {
      recruitmentType: 'PARTICIPANT', announcementPublished: true, expectedRevision: 5,
    } })
    const refetchProgram = vi.fn(async () => program)
    await persistStartedGeneralRecruitmentInfoSave({ program, plan: result.plan, refetchProgram })
    expect(patchProgramRecruitment).toHaveBeenLastCalledWith(101, 11, result.plan.body)
    expect(refetchProgram).toHaveBeenCalledWith('101')
    expect(buildStartedGeneralRecruitmentInfoSavePlan({ program, audience: 'participant', defaults,
      values: { ...values, applicationStartDate: '2026-05-02T00:00:00Z' }, now: start }).ok).toBe(false)
  })

  it('does not silently discard a protected field change', () => {
    const defaults = { volunteerApplicationStartDate: 'old', volunteerRecruitmentInterviewEnabled: 'yes' }
    for (const values of [{ ...defaults, volunteerApplicationStartDate: 'new' }, { ...defaults, volunteerRecruitmentInterviewEnabled: 'no' }]) {
      expect(buildStartedGeneralRecruitmentInfoSavePlan({ program, audience: 'volunteer', defaults, values, now }).ok).toBe(false)
    }
  })

  it('does not write on an unchanged form, after business end, or to a non-general program', () => {
    const defaults = { description: 'same' }
    expect(buildStartedGeneralRecruitmentInfoSavePlan({ program, audience: 'instructor', defaults, values: defaults, now })).toEqual({ ok: true, plan: null })
    expect(buildStartedGeneralRecruitmentInfoSavePlan({ program, audience: 'instructor', defaults, values: { description: 'changed' }, now: new Date('2027-01-01T00:00:00+09:00') }).ok).toBe(false)
    expect(buildStartedGeneralRecruitmentInfoSavePlan({ program: { ...program, backendProgramType: 'UJAT' }, audience: 'instructor', defaults, values: { description: 'changed' }, now }).ok).toBe(false)
  })

  it('clears changed remarks only for the addressed instructor row', () => {
    const defaults = { instructorRecruitmentRemarks: 'old', instructorRecruitmentNotesNotApplicable: 'applicable' }
    const result = buildStartedGeneralRecruitmentInfoSavePlan({ program, audience: 'instructor', defaults, now, values: { ...defaults, instructorRecruitmentNotesNotApplicable: 'not_applicable' } })
    if (!result.ok || !result.plan) throw new Error('missing plan')
    expect(result.plan.rowId).toBe(12)
    expect(result.plan.body).toEqual({ recruitmentType: 'INSTRUCTOR', remarksNotApplicable: true, clearFields: ['remarks'], expectedRevision: 6 })
    expect(Object.keys(result.plan).sort()).toEqual(['body', 'rowId'])
  })

  it('keeps a volunteer row request typed and does not add unchanged fields', () => {
    const defaults = { volunteerApplicationStartDate: '2026-05-01', volunteerApplicationEndDate: '2026-06-02',
      volunteerContactPhone: '010-1111-2222', description: 'unchanged' }
    const result = buildStartedGeneralRecruitmentInfoSavePlan({ program, audience: 'volunteer', defaults, now,
      values: { ...defaults, volunteerContactPhone: '010-3333-4444' } })
    if (!result.ok || !result.plan) throw new Error('missing plan')
    expect(result.plan.rowId).toBe(13)
    expect(result.plan.body).toEqual({
      recruitmentType: 'VOLUNTEER', contactPhone: '010-3333-4444', expectedRevision: 7,
    })
  })

  it('does not report a failed atomic row save as success', async () => {
    vi.mocked(patchProgramRecruitment).mockRejectedValueOnce(new Error('atomic save failed'))
    const refetchProgram = vi.fn(async () => program)
    await expect(persistStartedGeneralRecruitmentInfoSave({
      program, plan: { rowId: 13, body: { recruitmentType: 'VOLUNTEER', contactName: 'new' } }, refetchProgram,
    })).rejects.toThrow('atomic save failed')
    expect(patchProgramRecruitment).toHaveBeenCalledWith(101, 13, { recruitmentType: 'VOLUNTEER', contactName: 'new' })
    expect(refetchProgram).not.toHaveBeenCalled()
  })

  it('persists notes-not-applicable for participant and volunteer using their own rows', () => {
    for (const [audience, key, rowId, recruitmentType] of [
      ['participant', 'participantRecruitmentNotesNotApplicable', 11, 'PARTICIPANT'],
      ['volunteer', 'volunteerRecruitmentNotesNotApplicable', 13, 'VOLUNTEER'],
    ] as const) {
      const defaults = { [key]: 'applicable' }
      const result = buildStartedGeneralRecruitmentInfoSavePlan({
        program, audience, defaults, now, values: { [key]: 'not_applicable' },
      })
      if (!result.ok || !result.plan) throw new Error('missing plan')
      expect(result.plan.rowId).toBe(rowId)
      expect(result.plan.body).toMatchObject({
        recruitmentType, remarksNotApplicable: true, clearFields: ['remarks'],
      })
    }
  })
})
