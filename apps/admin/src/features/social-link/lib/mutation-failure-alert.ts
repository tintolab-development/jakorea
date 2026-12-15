/**
 * 소셜 링크 mutation 실패 알림 매핑
 */

import { type AdminMutationAlert, readApiErrorMessage } from '@/shared/lib/api-error-message'
import { mapAdminMutationAlert } from '@/shared/ui'

export function socialLinkMutationFailureAlert(
  error: unknown,
  fallbackContent: string,
  title = '저장 실패',
): AdminMutationAlert {
  const common = mapAdminMutationAlert(error)
  if (common) return common

  const message = readApiErrorMessage(error) ?? ''
  if (/externalUrl|external url|https?:\/\//i.test(message) && /invalid|형식|url/i.test(message)) {
    return {
      title: '연결 링크 형식 오류',
      content: '연결 링크는 http:// 또는 https://로 시작하는 주소를 입력해 주세요.',
    }
  }

  return { title, content: fallbackContent }
}
