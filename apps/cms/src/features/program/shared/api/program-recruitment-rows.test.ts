import { beforeEach, describe, expect, it, vi } from 'vitest'
import customInstance from '@/shared/api/orval-mutator'
import { syncProgramInlineImages } from '@/features/program/shared/api/program-inline-images'
import { patchProgramRecruitment, type ProgramRecruitmentRowPatchRequest } from './program-recruitment-rows'

vi.mock('@/shared/api/orval-mutator', () => ({ default: vi.fn() }))
vi.mock('@/features/program/shared/api/program-inline-images', () => ({ syncProgramInlineImages: vi.fn() }))

describe('JA-87 recruitment publication-only write', () => {
  const response = { id: 11, additionalContentHtml: '<img src="file-object:42" />' }
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(customInstance).mockResolvedValue({ success: true, data: response })
    vi.mocked(syncProgramInlineImages).mockResolvedValue(undefined)
  })

  it.each([true, false])('changes publication to %s with one row PATCH and no media write', async announcementPublished => {
    const body: ProgramRecruitmentRowPatchRequest = { recruitmentType: 'PARTICIPANT', expectedRevision: 5, announcementPublished }
    await expect(patchProgramRecruitment(101, 11, body)).resolves.toEqual(response)
    expect(customInstance).toHaveBeenCalledTimes(1)
    expect(customInstance).toHaveBeenCalledWith({
      url: '/api/admin/programs/101/recruitments/11', method: 'PATCH', data: body,
    })
    expect(syncProgramInlineImages).not.toHaveBeenCalled()
  })

  it('retains the existing content sync when HTML or another field is also edited', async () => {
    const body: ProgramRecruitmentRowPatchRequest = { recruitmentType: 'PARTICIPANT', announcementPublished: true,
      additionalContentHtml: '<img src="file-object:43" />' }
    await patchProgramRecruitment(101, 11, body)
    expect(syncProgramInlineImages).toHaveBeenCalledWith(101, [body, response])
  })

  it('does not treat an explicit clear operation or unrelated edit as a publication-only write', async () => {
    const body: ProgramRecruitmentRowPatchRequest = { recruitmentType: 'PARTICIPANT', announcementPublished: false, clearFields: ['additionalContentHtml'] }
    await patchProgramRecruitment(101, 11, body)
    expect(syncProgramInlineImages).toHaveBeenCalledWith(101, [body, response])
  })

  it('propagates a row revision conflict without any follow-up write', async () => {
    vi.mocked(customInstance).mockRejectedValueOnce(new Error('RECRUITMENT_REVISION_CONFLICT'))
    await expect(patchProgramRecruitment(101, 11, {
      recruitmentType: 'PARTICIPANT', announcementPublished: true, expectedRevision: 5,
    })).rejects.toThrow('RECRUITMENT_REVISION_CONFLICT')
    expect(customInstance).toHaveBeenCalledTimes(1)
    expect(syncProgramInlineImages).not.toHaveBeenCalled()
  })
})
