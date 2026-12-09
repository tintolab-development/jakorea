import { beforeEach, describe, expect, it, vi } from 'vitest'

const { deleteRemoteMock, bulkDeleteRemoteMock, shouldUseRemoteMock } = vi.hoisted(() => ({
  deleteRemoteMock: vi.fn(),
  bulkDeleteRemoteMock: vi.fn(),
  shouldUseRemoteMock: vi.fn(() => true),
}))

vi.mock('./capabilities', () => ({
  shouldUseGeminiVisitingTrainingRemoteApi: shouldUseRemoteMock,
}))

vi.mock('./client', async () => {
  const actual = await vi.importActual<typeof import('./client')>('./client')
  return {
    ...actual,
    deleteGeminiRecruitmentRemote: deleteRemoteMock,
    bulkDeleteGeminiRecruitmentsRemote: bulkDeleteRemoteMock,
  }
})

import { isProgramHardDeleteBlockedError } from '@/features/program/shared/lib/program-delete-guide'
import { deleteGeminiRecruitments } from './service'

describe('deleteGeminiRecruitments — 일괄 삭제 부분 실패', () => {
  beforeEach(() => {
    deleteRemoteMock.mockReset()
    bulkDeleteRemoteMock.mockReset()
  })

  it('실패 건이 없으면 그대로 끝난다', async () => {
    bulkDeleteRemoteMock.mockResolvedValue({
      requestedCount: 2,
      successCount: 2,
      failureCount: 0,
      successIds: [1, 2],
      failures: [],
    })

    await expect(deleteGeminiRecruitments(['1', '2'])).resolves.toBeUndefined()
    expect(bulkDeleteRemoteMock).toHaveBeenCalledWith([1, 2])
  })

  it('PROGRAM_HARD_DELETE_BLOCKED 실패가 있으면 삭제 불가 오류와 성공 건수를 던진다', async () => {
    bulkDeleteRemoteMock.mockResolvedValue({
      requestedCount: 2,
      successCount: 1,
      failureCount: 1,
      successIds: [1],
      failures: [{ id: 2, code: 'PROGRAM_HARD_DELETE_BLOCKED', message: '삭제할 수 없습니다.' }],
    })

    const error = await deleteGeminiRecruitments(['1', '2']).catch(e => e)
    expect(isProgramHardDeleteBlockedError(error)).toBe(true)
    expect(error.successCount).toBe(1)
  })

  it('그 밖의 실패는 서버 메시지로 일반 오류를 던진다', async () => {
    bulkDeleteRemoteMock.mockResolvedValue({
      requestedCount: 2,
      successCount: 1,
      failureCount: 1,
      successIds: [1],
      failures: [{ id: 2, code: 'NOT_FOUND', message: '공고를 찾을 수 없습니다.' }],
    })

    const error = await deleteGeminiRecruitments(['1', '2']).catch(e => e)
    expect(isProgramHardDeleteBlockedError(error)).toBe(false)
    expect(error.message).toBe('공고를 찾을 수 없습니다.')
  })

  it('단건 삭제는 단건 API를 쓴다', async () => {
    deleteRemoteMock.mockResolvedValue(undefined)

    await deleteGeminiRecruitments(['7'])
    expect(deleteRemoteMock).toHaveBeenCalledWith('7')
    expect(bulkDeleteRemoteMock).not.toHaveBeenCalled()
  })

  it('단건 409 PROGRAM_HARD_DELETE_BLOCKED는 삭제 불가 오류로 바꾼다', async () => {
    deleteRemoteMock.mockRejectedValue({
      response: {
        status: 409,
        data: {
          success: false,
          error: { code: 'PROGRAM_HARD_DELETE_BLOCKED', details: { blockers: 'VALID_APPLICATION_EXISTS' } },
        },
      },
    })

    const error = await deleteGeminiRecruitments(['7']).catch(e => e)
    expect(isProgramHardDeleteBlockedError(error)).toBe(true)
    expect(error.successCount).toBe(0)
  })

  it('단건의 다른 오류는 그대로 던진다', async () => {
    const original = { response: { status: 500, data: { success: false, error: { code: 'INTERNAL' } } } }
    deleteRemoteMock.mockRejectedValue(original)

    const error = await deleteGeminiRecruitments(['7']).catch(e => e)
    expect(error).toBe(original)
  })
})
