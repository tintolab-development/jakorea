/**
 * 사업분야 관리 저장 실패 알림 매핑
 *
 * BE `PUT /business-catalog`: 사업분야명(displayName)은 필수·앞뒤 공백 제거 후 최대 100자.
 * 어긋나면 400 `VALIDATION_ERROR`(메시지에 displayName 포함). 설명 텍스트·안내사항 길이 초과도
 * 같은 코드로 오므로 메시지에 displayName이 있을 때만 사업분야명 안내로 바꾼다.
 */

import {
  type AdminMutationAlert,
  mapCommonRemoteMutationFailure,
  readApiErrorCode,
  readApiErrorField,
  readApiErrorMessage,
} from '@/shared/lib/api-error-message'
import { REQUIRED_FIELDS_INCOMPLETE_ALERT } from '@/shared/ui'

/** BE `education_business_field.display_name` length 100 */
export const BUSINESS_FIELD_NAME_MAX_LENGTH = 100

export const BUSINESS_FIELD_NAME_TOO_LONG_ALERT: AdminMutationAlert = {
  title: '글자 수 초과',
  content: `사업분야명은 최대 ${BUSINESS_FIELD_NAME_MAX_LENGTH}자까지 입력할 수 있습니다.`,
}

const SAVE_FAILURE_ALERT: AdminMutationAlert = {
  title: '저장 실패',
  content: '사업분야 저장에 실패했습니다. 다시 시도해 주세요.',
}

function isDisplayNameValidationError(error: unknown): boolean {
  if (readApiErrorCode(error) !== 'VALIDATION_ERROR') return false
  const field = readApiErrorField(error) ?? ''
  const message = readApiErrorMessage(error) ?? ''
  return /displayName/i.test(field) || /displayName/i.test(message)
}

export function businessFieldSaveFailureAlert(error: unknown): AdminMutationAlert {
  const common = mapCommonRemoteMutationFailure(error)
  if (common) return common
  if (isDisplayNameValidationError(error)) {
    const message = readApiErrorMessage(error) ?? ''
    if (/at most|size must be|max(imum)?/i.test(message)) return BUSINESS_FIELD_NAME_TOO_LONG_ALERT
    return REQUIRED_FIELDS_INCOMPLETE_ALERT
  }
  return SAVE_FAILURE_ALERT
}
