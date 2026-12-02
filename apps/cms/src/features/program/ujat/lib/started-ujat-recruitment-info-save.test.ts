import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { Program } from '@/types/domain'
import { patchProgramRecruitment } from '@/features/program/shared/api/program-recruitment-rows'
import { parseUjatRecruitmentInfoWindow } from '@/features/program/shared/lib/program-edit-window'
import {
  buildStartedUjatRecruitmentInfoPlan,
  captureStartedUjatRecruitmentSession,
  persistStartedUjatRecruitmentInfo,
  canRepresentStartedUjatInterviewConfig,
  StartedUjatRecruitmentRefetchError,
} from './started-ujat-recruitment-info-save'

vi.mock('@/features/program/shared/api/program-recruitment-rows', () => ({
  patchProgramRecruitment: vi.fn(),
}))

const now = new Date('2026-09-15T12:00:00+09:00')
const program = {
  id: '8001', endDate: '2026-12-31',
  programRecruitments: [
    { id: 11, ujatRecruitmentInfoWindow: { firstEducationDate: null, editable: true, inlineImageBindingSupported: true }, recruitmentType: 'PARTICIPANT', contentRevision: 1, startAt: '2026-01-01T00:00:00+09:00' },
    { id: 12, ujatRecruitmentInfoWindow: { firstEducationDate: null, editable: true, inlineImageBindingSupported: true }, recruitmentType: 'VOLUNTEER', recruitTerm: 'FIRST_HALF', contentRevision: 2, startAt: '2026-03-01T00:00:00+09:00' },
    { id: 13, ujatRecruitmentInfoWindow: { firstEducationDate: null, editable: true, inlineImageBindingSupported: true }, recruitmentType: 'VOLUNTEER', recruitTerm: 'SECOND_HALF', contentRevision: 3, startAt: '2026-09-01T00:00:00+09:00' },
  ],
} as Program
const tab = 'recruit_volunteer_h2' as const
const session = captureStartedUjatRecruitmentSession(program, tab, now)
const defaults = {
  announcementTitle: 'Second half', contactPhone: '02-1234-5678',
  volunteerApplicationStartDate: '2026-09-01', volunteerApplicationEndDate: '2026-09-30',
  volunteerRecruitmentNotesNotApplicable: 'applicable', oneLineIntroduction: 'old notes',
  volunteerInterviewConfig: { selectedSlotKeys: ['keep'] }, volunteerTargets: ['COLLEGE_STUDENT'],
  recruitmentThumbnailFileObjectId: 999,
}
function build(values: object, other: Partial<Parameters<typeof buildStartedUjatRecruitmentInfoPlan>[0]> = {}) {
  return buildStartedUjatRecruitmentInfoPlan({ program, tab, session, values, defaults, now, ...other })
}

describe('JA-45 started UJAT row plan', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('sends only changed ordinary fields of the selected second half and pinned revision', () => {
    expect(build({ ...defaults, announcementTitle: 'New second half', contactPhone: '02-9876-5432' })).toEqual({
      ok: true, plan: { rowId: 13, body: { recruitmentType: 'VOLUNTEER', announcementTitle: 'New second half', contactPhone: '02-9876-5432', expectedRevision: 3 } },
    })
    expect(session).toEqual({ programId: '8001', tab, rowId: 13, revision: 3 })
  })

  it('sends an institution row independently and uses its own contact field', () => {
    const institution = 'recruit_participant' as const
    const initial = { recruitmentContactOrganizationName: 'Old', learningSupportContent: 'Old support' }
    expect(build({ ...initial, recruitmentContactOrganizationName: 'New', learningSupportContent: 'New support' }, {
      tab: institution, session: captureStartedUjatRecruitmentSession(program, institution, now), defaults: initial,
    })).toEqual({
      ok: true, plan: { rowId: 11, body: { recruitmentType: 'PARTICIPANT', contactName: 'New', learningSupportContent: 'New support', expectedRevision: 1 } },
    })
  })

  it('omits unchanged fields and treats an attachment name refresh as display-only', () => {
    expect(build({ ...defaults, attachmentFileNames: ['existing.pdf'] })).toEqual({ ok: true, plan: null })
  })

  it('preserves explicit text clears and the existing notes-not-applicable choice', () => {
    expect(build({ ...defaults, contactPhone: '', volunteerRecruitmentNotesNotApplicable: 'not_applicable' })).toEqual({
      ok: true, plan: { rowId: 13, body: { recruitmentType: 'VOLUNTEER', remarksNotApplicable: true, clearFields: ['contactPhone', 'remarks'], expectedRevision: 3 } },
    })
  })

  it.each([
    ['volunteerApplicationStartDate', '2026-10-01'],
    ['volunteerInterviewConfig', {}],
    ['volunteerTargets', ['INDIVIDUAL']],
    ['recruitmentThumbnailFileObjectId', 1000],
    ['recruitmentAttachmentFileObjectIds', [1001]],
    ['finalPassAnnouncementDate', '2026-10-01'],
  ])('rejects a protected field change (%s)', (field, value) => {
    expect(build({ ...defaults, [String(field)]: value }).ok).toBe(false)
  })

  it('rejects missing or stale session and changed row identity after refetch', () => {
    expect(build({ ...defaults, announcementTitle: 'Changed' }, { session: null }).ok).toBe(false)
    const stale = { ...program, programRecruitments: program.programRecruitments!.map(row => row.id === 13 ? { ...row, contentRevision: 4 } : row) }
    expect(build({ ...defaults, announcementTitle: 'Changed' }, { program: stale }).ok).toBe(false)
    expect(build({ ...defaults, announcementTitle: 'Changed' }, { tab: 'recruit_volunteer_h1' }).ok).toBe(false)
  })

  it('validates a date-only end against the stored start and preserves the KST day contract', () => {
    expect(build({ ...defaults, volunteerApplicationEndDate: '2026-08-31' }).ok).toBe(false)
    expect(build({ ...defaults, volunteerApplicationEndDate: '2026-09-01' })).toEqual({
      ok: true, plan: { rowId: 13, body: { recruitmentType: 'VOLUNTEER', endAt: '2026-09-01', expectedRevision: 3 } },
    })
    expect(build({ ...defaults, volunteerApplicationEndDate: '' }).ok).toBe(false)
  })

  it('uses one row PATCH and returns the server refetch without merging a draft', async () => {
    const result = build({ ...defaults, announcementTitle: 'Changed' })
    if (!result.ok || !result.plan) throw new Error('Expected a plan')
    const fetched = { ...program, title: 'Server response' }
    const refetch = vi.fn(async () => fetched)
    expect(await persistStartedUjatRecruitmentInfo({ program, plan: result.plan, refetchProgram: refetch })).toBe(fetched)
    expect(patchProgramRecruitment).toHaveBeenCalledTimes(1)
    expect(patchProgramRecruitment).toHaveBeenCalledWith(8001, 13, result.plan.body, { skipGlobalErrorAlert: true, syncInlineImages: false })
    expect(refetch).toHaveBeenCalledTimes(1)
    expect(refetch).toHaveBeenCalledWith('8001')
  })

  it('does not refetch or fall back after the row PATCH is rejected', async () => {
    const result = build({ ...defaults, announcementTitle: 'Changed' })
    if (!result.ok || !result.plan) throw new Error('Expected a plan')
    vi.mocked(patchProgramRecruitment).mockRejectedValueOnce(new Error('Revision conflict'))
    const refetch = vi.fn(async () => program)
    await expect(persistStartedUjatRecruitmentInfo({ program, plan: result.plan, refetchProgram: refetch })).rejects.toThrow('Revision conflict')
    expect(patchProgramRecruitment).toHaveBeenCalledTimes(1)
    expect(refetch).not.toHaveBeenCalled()
  })
})

describe('started UJAT verified interview edits', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('sends only the current half interview config and pinned revision after successful selected-slot verification', () => {
    const config = { schemaVersion: 1 as const, selectedSlotKeys: ['keep', 'new'], timeUnit: 30 }
    expect(build({ ...defaults, volunteerInterviewConfig: config }, { interviewConfigVerified: true })).toEqual({
      ok: true, plan: { rowId: 13, body: { recruitmentType: 'VOLUNTEER', interviewConfig: config, expectedRevision: 3 } },
    })
    expect(build({ ...defaults, volunteerInterviewConfig: config }).ok).toBe(false)
    expect(build({ ...defaults, volunteerInterviewConfig: config, interviewStartDate: '2026-10-01' },
      { interviewConfigVerified: true }).ok).toBe(false)
  })

  it('does not send a replay merely because the editor supplied empty defaults or reordered a slot set', () => {
    const baseline = { ...defaults, volunteerInterviewConfig: { selectedSlotKeys: ['a', 'b'] } }
    const hydrated = { schemaVersion: 1, selectedSlotKeys: ['b', 'a'], exceptions: [],
      appliedUnavailableDates: [], specificUnavailableDates: [], interviewTimeRange: [],
      exclusionState: { excludeSaturday: false, excludeSunday: false, excludeHoliday: false } }
    expect(build({ ...baseline, volunteerInterviewConfig: hydrated },
      { defaults: baseline, interviewConfigVerified: true })).toEqual({ ok: true, plan: null })
  })

  it('keeps institution and unsupported legacy exception configurations protected', () => {
    expect(canRepresentStartedUjatInterviewConfig({ exceptions: [{ id: 'legacy-id' }] })).toBe(false)
    expect(canRepresentStartedUjatInterviewConfig({ exceptions: [{ id: '123' }, { id: '123' }] })).toBe(false)
    expect(canRepresentStartedUjatInterviewConfig({ exceptions: [{ id: '123' }] })).toBe(true)
    const institution = 'recruit_participant' as const
    expect(build({ volunteerInterviewConfig: { selectedSlotKeys: ['new'] } }, {
      tab: institution, session: captureStartedUjatRecruitmentSession(program, institution, now),
      defaults: {}, interviewConfigVerified: true,
    }).ok).toBe(false)
  })

  it('distinguishes a committed row followed by refetch failure and never sends a second PATCH', async () => {
    const result = build({ ...defaults, announcementTitle: 'Changed' })
    if (!result.ok || !result.plan) throw new Error('Expected a plan')
    const refetch = vi.fn(async () => { throw new Error('GET failed') })
    await expect(persistStartedUjatRecruitmentInfo({ program, plan: result.plan, refetchProgram: refetch }))
      .rejects.toBeInstanceOf(StartedUjatRecruitmentRefetchError)
    expect(patchProgramRecruitment).toHaveBeenCalledTimes(1)
    expect(refetch).toHaveBeenCalledTimes(1)
  })
})

describe('UJAT atomic row inline image contract', () => {
  it('preserves the explicit capability and rejects malformed capability values', () => {
    const base = { firstEducationDate: null, editable: true }
    expect(parseUjatRecruitmentInfoWindow({ ...base, inlineImageBindingSupported: true }))
      .toEqual({ ...base, inlineImageBindingSupported: true })
    expect(parseUjatRecruitmentInfoWindow({ ...base, inlineImageBindingSupported: false }))
      .toEqual({ ...base, inlineImageBindingSupported: false })
    expect(parseUjatRecruitmentInfoWindow({ ...base, inlineImageBindingSupported: 'true' })).toEqual(base)
  })

  it('saves inline content with one row PATCH and no program-wide image synchronization', async () => {
    vi.clearAllMocks()
    const refetch = vi.fn(async () => program)
    const body = {
      recruitmentType: 'VOLUNTEER' as const,
      expectedRevision: 3,
      additionalContentHtml: '<img src="/api/admin/files/999/content">',
    }
    await persistStartedUjatRecruitmentInfo({ program, plan: { rowId: 13, body }, refetchProgram: refetch })
    expect(patchProgramRecruitment).toHaveBeenCalledTimes(1)
    expect(patchProgramRecruitment).toHaveBeenCalledWith(8001, 13, body, {
      skipGlobalErrorAlert: true,
      syncInlineImages: false,
    })
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it.each([undefined, false])('blocks unsupported inline writes before PATCH (%s)', async supported => {
    vi.clearAllMocks()
    const oldProgram = {
      ...program,
      programRecruitments: program.programRecruitments?.map(row => row.id === 13
        ? { ...row, ujatRecruitmentInfoWindow: { firstEducationDate: null, editable: true, inlineImageBindingSupported: supported } }
        : row),
    }
    const refetch = vi.fn(async () => oldProgram)
    await expect(persistStartedUjatRecruitmentInfo({
      program: oldProgram,
      plan: { rowId: 13, body: { recruitmentType: 'VOLUNTEER', expectedRevision: 3, additionalContentHtml: '<img src="/api/admin/files/999/content">' } },
      refetchProgram: refetch,
    })).rejects.toThrow('본문 이미지 안전 저장')
    expect(patchProgramRecruitment).not.toHaveBeenCalled()
    expect(refetch).not.toHaveBeenCalled()
  })

  it('keeps inline clear operations row scoped without deleting other program bindings', async () => {
    vi.clearAllMocks()
    const refetch = vi.fn(async () => program)
    const body = { recruitmentType: 'VOLUNTEER' as const, expectedRevision: 3, clearFields: ['additionalContentHtml'] }
    await persistStartedUjatRecruitmentInfo({ program, plan: { rowId: 13, body }, refetchProgram: refetch })
    expect(patchProgramRecruitment).toHaveBeenCalledTimes(1)
    expect(patchProgramRecruitment).toHaveBeenCalledWith(8001, 13, body, {
      skipGlobalErrorAlert: true,
      syncInlineImages: false,
    })
  })
})
