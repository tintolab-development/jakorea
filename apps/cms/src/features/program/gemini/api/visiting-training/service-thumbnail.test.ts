import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDefaultGeminiRecruitmentAddFormSnapshot } from '../../lib/recruitment/add-local-save'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  thumbnail: vi.fn(),
  remove: vi.fn(),
  inlineImages: vi.fn(),
  detail: vi.fn(),
}))
vi.mock('./capabilities', () => ({ shouldUseGeminiVisitingTrainingRemoteApi: () => true }))
vi.mock('./client', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createGeminiRecruitmentRemote: (...args: unknown[]) => mocks.create(...args),
  deleteGeminiRecruitmentRemote: (...args: unknown[]) => mocks.remove(...args),
  fetchGeminiRecruitmentDetailRemote: (...args: unknown[]) => mocks.detail(...args),
}))
vi.mock('./adapters', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  mapGeminiRecruitmentSnapshotToCreateRequest: () => ({}),
}))
vi.mock('@/features/program/shared/api/program-thumbnail', () => ({
  putProgramThumbnail: (...args: unknown[]) => mocks.thumbnail(...args),
}))
vi.mock('@/features/program/shared/api/program-inline-images', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  syncProgramInlineImagesKeepProgram: (...args: unknown[]) => mocks.inlineImages(...args),
}))
vi.mock('@/features/program/shared/api/program-attachments', () => ({
  fetchProgramAttachments: vi.fn(async () => []),
  putProgramAttachments: vi.fn(async () => []),
}))

import { createGeminiRecruitment } from './service'

describe('Gemini recruitment creation thumbnail guard', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.create.mockResolvedValue({ id: 42 })
    mocks.thumbnail.mockResolvedValue(undefined)
    mocks.remove.mockResolvedValue(undefined)
    mocks.inlineImages.mockResolvedValue(undefined)
    mocks.detail.mockRejectedValue(new Error('mock detail unavailable'))
  })

  it('never creates a program with an unconfirmed named thumbnail', async () => {
    await expect(createGeminiRecruitment({
      ...createDefaultGeminiRecruitmentAddFormSnapshot(),
      thumbnailFileName: 'failed.png',
    })).rejects.toThrow('썸네일 업로드가 완료되지 않았습니다')
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.thumbnail).not.toHaveBeenCalled()
  })

  it('links a confirmed thumbnail to the newly created program', async () => {
    await expect(createGeminiRecruitment({
      ...createDefaultGeminiRecruitmentAddFormSnapshot(),
      thumbnailFileName: 'poster.png', thumbnailFileObjectId: 321,
    })).resolves.toMatchObject({ id: '42' })
    expect(mocks.thumbnail).toHaveBeenCalledWith(42, 321)
    expect(mocks.remove).not.toHaveBeenCalled()
  })

  it('does not report success if thumbnail binding fails', async () => {
    mocks.thumbnail.mockRejectedValueOnce(new Error('binding rejected'))
    await expect(createGeminiRecruitment({
      ...createDefaultGeminiRecruitmentAddFormSnapshot(),
      thumbnailFileName: 'poster.png', thumbnailFileObjectId: 321,
    })).rejects.toThrow('binding rejected')
    expect(mocks.remove).toHaveBeenCalledWith('42')
  })

  it('keeps the thumbnail optional and does not invoke PUT for an empty selection', async () => {
    await expect(createGeminiRecruitment(createDefaultGeminiRecruitmentAddFormSnapshot()))
      .resolves.toMatchObject({ id: '42' })
    expect(mocks.thumbnail).not.toHaveBeenCalled()
  })
})
