import { beforeEach, describe, expect, it, vi } from 'vitest'

const { bulkDelete2Mock, deleteInquiryMock } = vi.hoisted(() => ({
  bulkDelete2Mock: vi.fn(),
  deleteInquiryMock: vi.fn(),
}))

vi.mock('@/shared/api/generated/posts/posts-api', () => ({
  getJAKoreaCMSBackendAPIPostsSubset: () => ({
    bulkDelete2: bulkDelete2Mock,
    deleteInquiry: deleteInquiryMock,
  }),
}))

import {
  INQUIRY_BULK_DELETE_LIMIT_MESSAGE,
  bulkDeleteInquiriesRemote,
} from './inquiries-api-client'

const ids = (count: number): string[] => Array.from({ length: count }, (_, i) => String(i + 1))

describe('bulkDeleteInquiriesRemote', () => {
  beforeEach(() => {
    bulkDelete2Mock.mockReset()
    deleteInquiryMock.mockReset()
    bulkDelete2Mock.mockResolvedValue({
      success: true,
      data: { successCount: 0, failureCount: 0, failures: [] },
    })
  })

  it('100건은 bulk-delete 한 요청으로 모두 보낸다', async () => {
    await bulkDeleteInquiriesRemote(ids(100))

    expect(bulkDelete2Mock).toHaveBeenCalledTimes(1)
    const body = bulkDelete2Mock.mock.calls[0]?.[0] as { ids: number[] }
    expect(body.ids).toHaveLength(100)
    expect(body.ids[0]).toBe(1)
    expect(body.ids[99]).toBe(100)
    expect(deleteInquiryMock).not.toHaveBeenCalled()
  })

  it('101건은 요청을 보내지 않고 100건 제한 안내로 거부한다', async () => {
    await expect(bulkDeleteInquiriesRemote(ids(101))).rejects.toThrow(
      INQUIRY_BULK_DELETE_LIMIT_MESSAGE
    )
    expect(bulkDelete2Mock).not.toHaveBeenCalled()
    expect(deleteInquiryMock).not.toHaveBeenCalled()
  })

  it('중복 ID는 한 번만 보내고, 숫자가 아닌 ID는 개별 삭제로 돌리지 않는다', async () => {
    await bulkDeleteInquiriesRemote(['3', '3', ' 7 '])
    expect(bulkDelete2Mock).toHaveBeenCalledExactlyOnceWith({ ids: [3, 7] })

    await expect(bulkDeleteInquiriesRemote(['3', 'inq-x'])).rejects.toThrow(
      '삭제할 수 없는 문의가 포함되어 있습니다.'
    )
    expect(deleteInquiryMock).not.toHaveBeenCalled()
  })

  it('서버가 일부 실패를 알리면 실패 메시지로 거부한다', async () => {
    bulkDelete2Mock.mockResolvedValue({
      success: true,
      data: { successCount: 0, failureCount: 1, failures: [{ id: 3, message: '권한 없음' }] },
    })
    await expect(bulkDeleteInquiriesRemote(['3'])).rejects.toThrow('권한 없음')
  })
})
