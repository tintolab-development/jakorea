import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Program } from '@/types/domain'
import type { ProgramResponse } from '@/shared/api/generated/dashboard/schemas/programResponse'
import { fromDetail, toCreateRequest } from '../api/adapters'
import { programToUjatRecruitCanonicalFormValues, applyUjatRecruitFormValuesToProgram } from './ujat-recruit-display-program'
import { buildUjatRecruitInstitutionOverlayFromDetailEditValues } from './ujat-recruit-institution-template-merge'
import { UJAT_RECRUIT_INSTITUTION_OVERLAY_KEYS } from './ujat-recruit-overlay-keys'
import {
  captureUjatInstitutionEducationTargetSession,
  buildUjatInstitutionEducationTargetSave,
} from './ujat-institution-education-target-save'
import { persistRecruitmentTabSave } from '@/features/program/shared/lib/persist-recruitment-row-save'
import { patchProgramRecruitment } from '@/features/program/shared/api/program-recruitment-rows'

vi.mock('@/features/program/shared/api/program-recruitment-rows', () => ({
  patchProgramRecruitment: vi.fn(async () => ({ id: 11 })),
}))
const now = new Date('2027-01-01T12:00:00+09:00')
const program: Program = {
  id: '1', title: 'UJAT', sponsorId: '1', type: 'offline', format: 'course', category: 'school',
  status: 'active', backendProgramType: 'UJAT', rounds: [], startDate: '2027-01-01',
  endDate: '2027-12-31', createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-02T07:00:00.123456Z', district: '종로구',
  educationTargetDetail: '기존 학년',
  programRecruitments: [
    { id: 11, recruitmentType: 'PARTICIPANT', applicationType: 'ORGANIZATION',
      targetType: 'ORGANIZATION', startAt: '2027-02-01T00:00:00+09:00', endAt: '2027-03-01T00:00:00+09:00',
      contentRevision: 3 },
    { id: 12, recruitmentType: 'VOLUNTEER', applicationType: 'VOLUNTEER',
      targetType: 'COLLEGE_STUDENT', recruitTerm: 'FIRST_HALF', contentRevision: 7 },
    { id: 13, recruitmentType: 'VOLUNTEER', applicationType: 'VOLUNTEER',
      targetType: 'COLLEGE_STUDENT', recruitTerm: 'SECOND_HALF', contentRevision: 8 },
  ],
}
const value = '초등학교 4~6학년'
const pinned = captureUjatInstitutionEducationTargetSession(program, now)
function plan() {
  const target = buildUjatInstitutionEducationTargetSave({
    program, session: pinned, value, defaultValue: '기존 학년', now,
  })
  if (!target) throw new Error('Missing plan')
  return target
}

describe('JA-36 UJAT education target detail', () => {
  beforeEach(() => vi.mocked(patchProgramRecruitment).mockClear())
  it('hydrates the GET education target detail separately from the geographic district', () => {
    const result = fromDetail({
      id: '1', programType: 'UJAT', title: 'UJAT', district: '종로구',
      educationTargetDetail: value, createdAt: program.createdAt, updatedAt: program.updatedAt,
    } as ProgramResponse)
    expect(result.educationTargetDetail).toBe(value)
    expect(result.district).toBe('종로구')
  })

  it('reads an omitted GET field from the legacy canonical document, not the region or overlay', () => {
    const result = fromDetail({
      id: '1', programType: 'UJAT', title: 'UJAT', district: '종로구',
      serviceDetailJson: JSON.stringify({
        educationTargetDetail: value,
        program: { educationTargetDetail: 'stale' },
        registration: { overlay: { [UJAT_RECRUIT_INSTITUTION_OVERLAY_KEYS.district]: 'stale overlay' } },
      }),
    } as ProgramResponse)
    expect(result.educationTargetDetail).toBe(value)
    expect(result.district).toBe('종로구')
  })

  it('does not replace an explicit null GET field with stale legacy detail', () => {
    const result = fromDetail({
      id: '1', programType: 'UJAT', title: 'UJAT', educationTargetDetail: null,
      serviceDetailJson: JSON.stringify({ educationTargetDetail: 'stale' }),
    } as unknown as ProgramResponse)
    expect(result.educationTargetDetail).toBe('')
  })

  it('preserves the exact timestamp string and rejects lossy Date tokens', () => {
    expect(pinned?.updatedAt).toBe('2026-12-02T07:00:00.123456Z')
    expect(captureUjatInstitutionEducationTargetSession({
      ...program, updatedAt: new Date('2026-12-02T07:00:00.123Z'),
    }, now)).toBeNull()
  })

  it('uses the canonical form field and keeps the region and volunteer rows unchanged', () => {
    const values = programToUjatRecruitCanonicalFormValues(program, 'institution')
    expect(values.educationTargetDetail).toBe('기존 학년')
    expect(values.district).toBe('종로구')
    const draft = applyUjatRecruitFormValuesToProgram(program, 'institution', { ...values, educationTargetDetail: value })
    expect(draft.educationTargetDetail).toBe(value)
    expect(draft.district).toBe('종로구')
    expect(draft.programRecruitments?.slice(1)).toEqual(program.programRecruitments?.slice(1))
    const body = toCreateRequest(draft)
    expect(body).toMatchObject({ educationTargetDetail: value, district: '종로구' })
  })

  it('does not use a real region or a stale overlay to replace an explicitly empty education detail', () => {
    const values = programToUjatRecruitCanonicalFormValues({
      ...program, educationTargetDetail: '',
      ujatRegistrationOverlay: { [UJAT_RECRUIT_INSTITUTION_OVERLAY_KEYS.district]: '오래된 값' },
    }, 'institution')
    expect(values.educationTargetDetail).toBe('')
    expect(buildUjatRecruitInstitutionOverlayFromDetailEditValues(values)[UJAT_RECRUIT_INSTITUTION_OVERLAY_KEYS.district]).toBe('')
  })

  it('preserves the original row-only contract on unchanged input', () => {
    expect(buildUjatInstitutionEducationTargetSave({
      program, session: null, value: ' 기존 학년 ', defaultValue: '기존 학년', now,
    })).toBeUndefined()
  })

  it('rejects stale program and row versions or started recruitment before sending', () => {
    for (const changed of [
      { ...program, updatedAt: '2026-12-02T07:01:00Z' },
      { ...program, programRecruitments: program.programRecruitments!.map(row => row.id === 11 ? { ...row, contentRevision: 4 } : row) },
      { ...program, programRecruitments: program.programRecruitments!.map(row => row.id === 11 ? { ...row, startAt: '2026-12-31T00:00:00Z' } : row) },
    ]) {
      expect(() => buildUjatInstitutionEducationTargetSave({
        program: changed, session: pinned, value, defaultValue: '기존 학년', now,
      })).toThrow()
    }
    expect(patchProgramRecruitment).not.toHaveBeenCalled()
  })

  it('sends exactly one addressed row PATCH with both pinned tokens, then uses the server readback', async () => {
    const target = plan()
    const saved = { ...program, educationTargetDetail: value }
    const refetchProgram = vi.fn(async () => saved)
    const result = await persistRecruitmentTabSave({
      baseline: program, draft: saved, patch: {}, audience: 'participant',
      ujatInstitutionEducationTarget: target, remoteResponsePriority: true, refetchProgram,
    })
    expect(patchProgramRecruitment).toHaveBeenCalledTimes(1)
    expect(patchProgramRecruitment).toHaveBeenCalledWith(1, 11, expect.objectContaining({
      recruitmentType: 'PARTICIPANT', expectedRevision: 3,
      expectedProgramUpdatedAt: program.updatedAt, educationTargetDetail: value,
    }))
    expect(refetchProgram).toHaveBeenCalledOnce()
    expect(result).toEqual({ mode: 'row', program: saved })
  })

  it('fails rather than reports success when the readback did not persist the education detail', async () => {
    await expect(persistRecruitmentTabSave({
      baseline: program, draft: { ...program, educationTargetDetail: value }, patch: {},
      audience: 'participant', ujatInstitutionEducationTarget: plan(),
      remoteResponsePriority: true, refetchProgram: async () => program,
    })).rejects.toThrow('교육 대상 상세 저장 결과')
    expect(patchProgramRecruitment).toHaveBeenCalledTimes(1)
  })

  it('does not send a target-detail extension to a volunteer or other program type', async () => {
    await expect(persistRecruitmentTabSave({
      baseline: program, draft: program, patch: {}, audience: 'volunteer', volunteerHalf: 'h1',
      ujatInstitutionEducationTarget: plan(), remoteResponsePriority: true, refetchProgram: async () => program,
    })).rejects.toThrow()
    expect(patchProgramRecruitment).not.toHaveBeenCalled()
  })
})
