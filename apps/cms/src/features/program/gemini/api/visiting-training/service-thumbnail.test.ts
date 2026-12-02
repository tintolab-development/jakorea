import { beforeEach, describe, expect, it, vi } from 'vitest'
import { rememberProgramInlineImageDraft, resetProgramInlineImageDraftsForTests, takeProgramInlineImageDraft } from '@/shared/lib/admin-file-upload/inline-image'
import { createDefaultGeminiRecruitmentAddFormSnapshot } from '../../lib/recruitment/add-local-save'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  thumbnail: vi.fn(),
  remove: vi.fn(),
  inlineImages: vi.fn(),
  putImages: vi.fn(),
  legacyPatch: vi.fn(),
  boundImages: vi.fn(),
  mapCreate: vi.fn(),
  detail: vi.fn(),
}))
vi.mock('./capabilities', () => ({ shouldUseGeminiVisitingTrainingRemoteApi: () => true }))
vi.mock('./client', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  createGeminiRecruitmentRemote: (...args: unknown[]) => mocks.create(...args),
  updateGeminiRecruitmentRemote: (...args: unknown[]) => mocks.legacyPatch(...args),
  deleteGeminiRecruitmentRemote: (...args: unknown[]) => mocks.remove(...args),
  fetchGeminiRecruitmentDetailRemote: (...args: unknown[]) => mocks.detail(...args),
}))
vi.mock('./adapters', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  mapGeminiRecruitmentSnapshotToCreateRequest: (...args: unknown[]) => mocks.mapCreate(...args),
}))
vi.mock('@/features/program/shared/api/program-thumbnail', () => ({
  putProgramThumbnail: (...args: unknown[]) => mocks.thumbnail(...args),
}))
vi.mock('@/features/program/shared/api/program-inline-images', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  syncProgramInlineImagesKeepProgram: (...args: unknown[]) => mocks.inlineImages(...args),
  getProgramInlineImages: (...args: unknown[]) => mocks.boundImages(...args),
  putProgramInlineImages: (...args: unknown[]) => mocks.putImages(...args),
}))
vi.mock('@/features/program/shared/api/program-attachments', () => ({
  fetchProgramAttachments: vi.fn(async () => []),
  putProgramAttachments: vi.fn(async () => []),
}))

import { createGeminiRecruitment } from './service'

describe('Gemini recruitment creation thumbnail guard', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    resetProgramInlineImageDraftsForTests()
    mocks.mapCreate.mockReturnValue({})
    mocks.boundImages.mockResolvedValue(null)
    mocks.create.mockResolvedValue({ id: 42 })
    mocks.thumbnail.mockResolvedValue(undefined)
    mocks.remove.mockResolvedValue(undefined)
    mocks.inlineImages.mockResolvedValue(undefined)
    mocks.putImages.mockResolvedValue(undefined)
    mocks.legacyPatch.mockResolvedValue(undefined)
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
    expect(mocks.boundImages).not.toHaveBeenCalled()
    expect(mocks.inlineImages).not.toHaveBeenCalled()
    expect(mocks.putImages).not.toHaveBeenCalled()
    expect(mocks.legacyPatch).not.toHaveBeenCalled()
  })

  it('JA-45 skips registration reupload when all original image IDs are confirmed by the server', async () => {
    const request = { description: '<img src="/api/admin/files/9/content"><img src="/api/admin/files/10/content">' }
    mocks.mapCreate.mockReturnValue(request)
    mocks.boundImages.mockResolvedValue([10, 9])
    const cached = new File(['image'], 'ja45.png', { type: 'image/png' })
    rememberProgramInlineImageDraft(9, cached)
    rememberProgramInlineImageDraft(10, cached)
    await expect(createGeminiRecruitment(createDefaultGeminiRecruitmentAddFormSnapshot()))
      .resolves.toMatchObject({ id: '42' })
    expect(mocks.create).toHaveBeenCalledWith(request)
    expect(mocks.boundImages).toHaveBeenCalledWith('42')
    expect(mocks.inlineImages).not.toHaveBeenCalled()
    expect(mocks.putImages).not.toHaveBeenCalled()
    expect(mocks.legacyPatch).not.toHaveBeenCalled()
    expect(takeProgramInlineImageDraft(9)).toBeUndefined()
    expect(takeProgramInlineImageDraft(10)).toBeUndefined()
    expect(mocks.remove).not.toHaveBeenCalled()
  })

  it('JA-45 rechecks partial bindings without replacing a concurrent administrator’s images', async () => {
    const request = { description: '<img src="/api/admin/files/9/content"><img src="/api/admin/files/10/content">' }
    mocks.mapCreate.mockReturnValue(request)
    mocks.boundImages.mockResolvedValueOnce([11, 9]).mockResolvedValueOnce([11, 9, 10, 12])
    await expect(createGeminiRecruitment(createDefaultGeminiRecruitmentAddFormSnapshot()))
      .resolves.toMatchObject({ id: '42' })
    expect(mocks.boundImages).toHaveBeenCalledTimes(2)
    expect(mocks.putImages).not.toHaveBeenCalled()
    expect(mocks.inlineImages).not.toHaveBeenCalled()
    expect(mocks.legacyPatch).not.toHaveBeenCalled()
  })

  it('JA-45 does not rewrite metadata or repeat the committed POST when the binding read fails', async () => {
    const request = { description: '<img src="/api/admin/files/9/content">' }
    mocks.mapCreate.mockReturnValue(request)
    mocks.boundImages.mockRejectedValueOnce(new Error('binding read unavailable'))
    await expect(createGeminiRecruitment(createDefaultGeminiRecruitmentAddFormSnapshot()))
      .resolves.toMatchObject({ id: '42' })
    expect(mocks.create).toHaveBeenCalledTimes(1)
    expect(mocks.putImages).not.toHaveBeenCalled()
    expect(mocks.inlineImages).not.toHaveBeenCalled()
    expect(mocks.legacyPatch).not.toHaveBeenCalled()
  })

  it('JA-45 reports the existing program when a partial binding cannot be rechecked', async () => {
    mocks.mapCreate.mockReturnValue({ description: '<img src="/api/admin/files/9/content">' })
    mocks.boundImages.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('binding read unavailable'))
    await expect(createGeminiRecruitment(createDefaultGeminiRecruitmentAddFormSnapshot()))
      .rejects.toThrow('모집 공고(42)는 이미 등록되었으나 본문 이미지 연결을 확인하지 못했습니다.')
    expect(mocks.create).toHaveBeenCalledTimes(1)
    expect(mocks.remove).not.toHaveBeenCalled()
    expect(mocks.thumbnail).not.toHaveBeenCalled()
    expect(mocks.boundImages).toHaveBeenCalledTimes(2)
    expect(mocks.putImages).not.toHaveBeenCalled()
    expect(mocks.inlineImages).not.toHaveBeenCalled()
    expect(mocks.legacyPatch).not.toHaveBeenCalled()
  })

  it('JA-45 does not accept a persistently incomplete binding or overwrite it', async () => {
    mocks.mapCreate.mockReturnValue({ description: '<img src="/api/admin/files/9/content">' })
    mocks.boundImages.mockResolvedValue([])
    await expect(createGeminiRecruitment(createDefaultGeminiRecruitmentAddFormSnapshot()))
      .rejects.toThrow('중복 등록하지 말고')
    expect(mocks.boundImages).toHaveBeenCalledTimes(2)
    expect(mocks.putImages).not.toHaveBeenCalled()
    expect(mocks.inlineImages).not.toHaveBeenCalled()
    expect(mocks.create).toHaveBeenCalledTimes(1)
    expect(mocks.remove).not.toHaveBeenCalled()
    expect(mocks.legacyPatch).not.toHaveBeenCalled()
  })
})
