import { AxiosError } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cmsAlertModal } from './cms-alert-modal-api'
import { showNotificationResendRequestFailedAlert } from './show-notification-resend-request-failed-alert'

describe('showNotificationResendRequestFailedAlert', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('응답이 없는 오류는 네트워크 오류 안내를 띄운다', () => {
    const show = vi.spyOn(cmsAlertModal, 'show').mockImplementation(() => undefined)

    showNotificationResendRequestFailedAlert(new AxiosError('Network Error', 'ERR_NETWORK'), '문구')

    expect(show).toHaveBeenCalledWith({
      title: '네트워크 오류 안내',
      content: '일시적인 네트워크 오류가 발생하였습니다.\n잠시 후 다시 시도해 주세요.',
      confirmLabel: '확인',
    })
  })

  it('서버가 거절한 오류는 전달받은 문구를 띄운다', () => {
    const show = vi.spyOn(cmsAlertModal, 'show').mockImplementation(() => undefined)

    showNotificationResendRequestFailedAlert({ response: { status: 409 } }, '재발송할 수 없습니다.')

    expect(show).toHaveBeenCalledWith({
      title: '알림 재발송 실패',
      content: '재발송할 수 없습니다.',
      confirmLabel: '확인',
    })
  })
})
