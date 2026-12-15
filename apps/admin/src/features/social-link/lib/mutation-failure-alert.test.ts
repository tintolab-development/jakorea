/** @vitest-environment node */
import { AxiosError, type AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'
import { ADMIN_ACCESS_DENIED_ALERT } from '@/shared/lib/admin-access-denied'
import { socialLinkMutationFailureAlert } from './mutation-failure-alert'

function axiosError(data: unknown, status = 400) {
  const error = new AxiosError('request failed')
  error.response = {
    data,
    status,
    statusText: 'Error',
    headers: {},
    config: {} as AxiosResponse['config'],
  }
  return error
}

describe('socialLinkMutationFailureAlert', () => {
  it('소셜 전용 최소 활성 오류를 사용 제한 안내로 매핑하지 않는다', () => {
    const named = new Error('소셜 링크는 최소 1개 이상 사용해야 합니다.')
    named.name = 'SocialLinkMinActiveError'
    expect(socialLinkMutationFailureAlert(named, '사용 여부 변경에 실패했습니다.')).toEqual({
      title: '저장 실패',
      content: '사용 여부 변경에 실패했습니다.',
    })
  })

  it('403과 버전 충돌은 공통 안내를 유지한다', () => {
    expect(
      socialLinkMutationFailureAlert(
        axiosError({ error: { code: 'FORBIDDEN', message: 'FORBIDDEN' } }, 403),
        'fallback',
      ),
    ).toEqual({ ...ADMIN_ACCESS_DENIED_ALERT })

    expect(
      socialLinkMutationFailureAlert(
        axiosError({ error: { code: 'OPTIMISTIC_LOCK_CONFLICT', message: 'changed by another administrator' } }),
        'fallback',
      ),
    ).toEqual({
      title: '저장 실패',
      content: '다른 관리자가 내용을 수정했습니다.\n새로고침 후 다시 시도해 주세요.',
    })
  })

  it('잘못된 URL 형식 응답은 연결 링크 형식 오류로 안내한다', () => {
    expect(
      socialLinkMutationFailureAlert(
        axiosError({ error: { message: 'externalUrl is invalid' } }),
        'fallback',
      ),
    ).toEqual({
      title: '연결 링크 형식 오류',
      content: '연결 링크는 http:// 또는 https://로 시작하는 주소를 입력해 주세요.',
    })
  })
})
