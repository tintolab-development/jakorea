import { beforeEach, describe, expect, it, vi } from 'vitest'

const putProgramAttachments = vi.fn(async () => [])
const fetchProgramAttachments = vi.fn(async () => [] as Array<Record<string, unknown>>)
const updateGeminiRecruitmentRemote = vi.fn(async () => undefined)
const updateGeminiRecruitmentInfoRemote = vi.fn(async () => undefined)
const mapUpdateRequest = vi.fn((_draft: unknown, _options?: { recruitmentWindowLocked?: boolean }) => ({}))
const fetchGeminiRecruitmentDetailRemote = vi.fn(async () => ({ id: 5 }))

vi.mock('@/features/program/shared/api/program-attachments', () => ({
  putProgramAttachments: (...a: unknown[]) => putProgramAttachments(...(a as [])),
  fetchProgramAttachments: (...a: unknown[]) => fetchProgramAttachments(...(a as [])),
}))
vi.mock('@/features/program/shared/api/program-thumbnail', () => ({ putProgramThumbnail: vi.fn() }))
vi.mock('./capabilities', () => ({ shouldUseGeminiVisitingTrainingRemoteApi: () => true }))
vi.mock('./client', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  updateGeminiRecruitmentRemote: (...a: unknown[]) => updateGeminiRecruitmentRemote(...(a as [])),
  updateGeminiRecruitmentInfoRemote: (...a: unknown[]) => updateGeminiRecruitmentInfoRemote(...(a as [])),
  fetchGeminiRecruitmentDetailRemote: (...a: unknown[]) =>
    fetchGeminiRecruitmentDetailRemote(...(a as [])),
}))
vi.mock('./adapters', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  mapGeminiRecruitmentDetailToUpdateRequest: (...a: Parameters<typeof mapUpdateRequest>) => mapUpdateRequest(...a),
  mapGeminiRecruitmentDetailDtoToDetail: () => null,
}))

import { updateGeminiRecruitment } from './service'
import type { GeminiRecruitmentInfoEditDraft } from '../../model/recruitment/info-edit-draft'

function draft(patch: Partial<GeminiRecruitmentInfoEditDraft>): GeminiRecruitmentInfoEditDraft {
  return { applicationPeriodStart: '2099-01-01', trainingRequestPeriodStart: '2099-02-01', attachmentFileNames: [], ...patch } as GeminiRecruitmentInfoEditDraft
}

describe('updateGeminiRecruitment 첨부 연결 (QA C-23)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('첨부 변경이 없으면 attachments API를 부르지 않는다', async () => {
    await updateGeminiRecruitment('5', draft({ attachmentFileNames: ['a.pdf'] }), { existingTrainingRequestPeriodStart: '2099-02-01', existingApplicationPeriodStart: '2099-01-01' }).catch(() => undefined)
    expect(fetchProgramAttachments).not.toHaveBeenCalled()
    expect(putProgramAttachments).not.toHaveBeenCalled()
  })

  it('새 업로드는 기존 연결 첨부와 합쳐 PUT 한다', async () => {
    fetchProgramAttachments.mockResolvedValueOnce([{ fileObjectId: 100, originalFileName: 'old.pdf' }])
    await updateGeminiRecruitment(
      '5',
      draft({ attachmentFileNames: ['old.pdf', 'new.pdf'], attachmentFileObjectIds: [null, 7] }),
      { existingTrainingRequestPeriodStart: '2099-02-01', existingApplicationPeriodStart: '2099-01-01' }
    ).catch(() => undefined)
    expect(putProgramAttachments).toHaveBeenCalledWith(5, [100, 7])
  })
})

describe('JA-45 Gemini persisted training request window', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('does not send a PATCH or attachment writes when the stored window started, even if the draft moves it', async () => {
    await expect(updateGeminiRecruitment(
      '5',
      draft({ trainingRequestPeriodStart: '2099-02-01', attachmentFileNames: ['new.pdf'], attachmentFileObjectIds: [7] }),
      { existingTrainingRequestPeriodStart: '2000-01-01', existingApplicationPeriodStart: '1999-01-01' }
    )).rejects.toThrow()
    expect(updateGeminiRecruitmentRemote).not.toHaveBeenCalled()
    expect(updateGeminiRecruitmentInfoRemote).not.toHaveBeenCalled()
    expect(fetchProgramAttachments).not.toHaveBeenCalled()
    expect(putProgramAttachments).not.toHaveBeenCalled()
  })

  it('sends a PATCH after recruitment start when the persisted training request start is future', async () => {
    await updateGeminiRecruitment(
      '5',
      draft({ applicationPeriodStart: '2099-01-01', trainingRequestPeriodStart: '2099-02-01' }),
      { existingTrainingRequestPeriodStart: '2099-02-01', existingApplicationPeriodStart: '2000-01-01' }
    ).catch(() => undefined)
    expect(mapUpdateRequest).toHaveBeenCalledWith(expect.anything(), { recruitmentWindowLocked: true })
    expect(updateGeminiRecruitmentInfoRemote).toHaveBeenCalledTimes(1)
    expect(updateGeminiRecruitmentRemote).not.toHaveBeenCalled()
  })

  it('preserves the existing missing-date edit behavior without reading the changed draft date', async () => {
    await updateGeminiRecruitment(
      '5',
      draft({ trainingRequestPeriodStart: '2000-01-01' }),
      { existingTrainingRequestPeriodStart: null, existingApplicationPeriodStart: '2099-01-01' }
    ).catch(() => undefined)
    expect(updateGeminiRecruitmentInfoRemote).toHaveBeenCalledTimes(1)
    expect(updateGeminiRecruitmentRemote).not.toHaveBeenCalled()
  })
})

describe('JA-45 guarded editor transport', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('does not fall back to the legacy PATCH or link attachments after a server rejection', async () => {
    updateGeminiRecruitmentInfoRemote.mockRejectedValueOnce(new Error('window closed'))
    await expect(updateGeminiRecruitment(
      '5',
      draft({ attachmentFileNames: ['new.pdf'], attachmentFileObjectIds: [7] }),
      { existingTrainingRequestPeriodStart: '2099-02-01', existingApplicationPeriodStart: '2000-01-01' }
    )).rejects.toThrow('window closed')
    expect(updateGeminiRecruitmentInfoRemote).toHaveBeenCalledTimes(1)
    expect(updateGeminiRecruitmentRemote).not.toHaveBeenCalled()
    expect(fetchProgramAttachments).not.toHaveBeenCalled()
    expect(putProgramAttachments).not.toHaveBeenCalled()
  })
})

describe('JA-45 Gemini end-only save after recruitment start', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('sends only the Seoul end date and skips file writes when only the end date changed', async () => {
    const base = draft({
      applicationPeriodStart: '2000-01-01', applicationPeriodEnd: '2099-01-10',
      attachmentFileNames: ['old.pdf'], attachmentFileObjectIds: [7],
    })
    await updateGeminiRecruitment(
      '5',
      { ...base, applicationPeriodEnd: '2099-01-19T15:00:00.000Z' },
      {
        existingTrainingRequestPeriodStart: '2099-02-01', existingApplicationPeriodStart: '2000-01-01',
        existingApplicationPeriodEnd: '2099-01-10', baseDraft: base,
      }
    ).catch(() => undefined)
    expect(updateGeminiRecruitmentInfoRemote).toHaveBeenCalledTimes(1)
    expect(updateGeminiRecruitmentInfoRemote).toHaveBeenCalledWith('5', { applicationEndDate: '2099-01-20' })
    expect(mapUpdateRequest).not.toHaveBeenCalled()
    expect(fetchProgramAttachments).not.toHaveBeenCalled()
    expect(putProgramAttachments).not.toHaveBeenCalled()
  })

  it('keeps the full save path when other information changed too', async () => {
    const base = draft({ applicationPeriodStart: '2000-01-01', applicationPeriodEnd: '2099-01-10' })
    await updateGeminiRecruitment(
      '5',
      { ...base, applicationPeriodEnd: '2099-01-20', notes: '변경' },
      {
        existingTrainingRequestPeriodStart: '2099-02-01', existingApplicationPeriodStart: '2000-01-01',
        existingApplicationPeriodEnd: '2099-01-10', baseDraft: base,
      }
    ).catch(() => undefined)
    expect(mapUpdateRequest).toHaveBeenCalledTimes(1)
    expect(updateGeminiRecruitmentInfoRemote).toHaveBeenCalledTimes(1)
  })
})
