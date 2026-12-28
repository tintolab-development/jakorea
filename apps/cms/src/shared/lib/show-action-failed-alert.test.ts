import { AxiosError } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getMemberApiErrorMessage } from '@/features/user/api/get-member-api-error'
import { cmsAlertModal } from '@/shared/ui/cms-alert-modal-api'
import { showActionFailedAlertUnlessShown } from './show-action-failed-alert'
import { showGlobalApiErrorAlert } from './show-global-api-error-alert'

const networkError = () => new AxiosError('Network Error', 'ERR_NETWORK')
const wrap = (cause: unknown) => new Error('감싼 문구', { cause })

describe('showActionFailedAlertUnlessShown', () => {
  let show: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.restoreAllMocks()
    show = vi.spyOn(cmsAlertModal, 'show').mockImplementation(() => undefined)
  })

  it('200 응답의 일괄 처리 실패는 서버 사유를 안내한다', () => {
    showActionFailedAlertUnlessShown(new Error('이미 처리된 신청입니다.'), '이미 처리된 신청입니다.')
    expect(show).toHaveBeenCalledWith({
      title: '처리 실패 안내',
      content: '이미 처리된 신청입니다.',
    })
  })

  it('전역 알럿이 떴으면 띄우지 않고, 중복 방지로 생략됐으면 네트워크 안내를 띄운다', () => {
    const first = networkError()
    showGlobalApiErrorAlert(first)
    showActionFailedAlertUnlessShown(wrap(wrap(first)))
    expect(show).toHaveBeenCalledTimes(1)

    const retry = networkError()
    showGlobalApiErrorAlert(retry)
    expect(show).toHaveBeenCalledTimes(1)
    showActionFailedAlertUnlessShown(wrap(retry), '감싼 문구')
    expect(show).toHaveBeenCalledTimes(2)
    expect(show).toHaveBeenLastCalledWith({
      title: '네트워크 오류 안내',
      content: '일시적인 네트워크 오류가 발생하였습니다.\n잠시 후 다시 시도해 주세요.',
    })
  })

  it('취소된 요청은 안내하지 않는다', () => {
    showActionFailedAlertUnlessShown(new AxiosError('canceled', 'ERR_CANCELED'))
    expect(show).not.toHaveBeenCalled()
  })
})

describe('getMemberApiErrorMessage', () => {
  it('응답 없는 오류에 영문 개발 문구를 쓰지 않는다', () => {
    expect(getMemberApiErrorMessage(networkError(), '기본')).toBe(
      '일시적인 네트워크 오류가 발생하였습니다.\n잠시 후 다시 시도해 주세요.'
    )
  })
})
