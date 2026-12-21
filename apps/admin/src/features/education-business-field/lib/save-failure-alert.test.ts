/** @vitest-environment node */
import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { REQUIRED_FIELDS_INCOMPLETE_ALERT } from '@/shared/ui'
import { BUSINESS_FIELD_NAME_TOO_LONG_ALERT, businessFieldSaveFailureAlert } from './save-failure-alert'

function apiError(status: number, data: unknown) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('fail', 'ERR', config, null, { status, statusText: '', headers: {}, config, data })
}

describe('businessFieldSaveFailureAlert', () => {
  it('사업분야명 공백 400은 필수 입력 안내', () => {
    const err = apiError(400, { code: 'VALIDATION_ERROR', message: 'fields[0].displayName: must not be blank' })
    expect(businessFieldSaveFailureAlert(err)).toBe(REQUIRED_FIELDS_INCOMPLETE_ALERT)
  })

  it('사업분야명 길이 초과 400은 글자 수 안내', () => {
    const err = apiError(400, {
      code: 'VALIDATION_ERROR',
      message: 'Education business-field displayName must be at most 100 characters.',
    })
    expect(businessFieldSaveFailureAlert(err)).toBe(BUSINESS_FIELD_NAME_TOO_LONG_ALERT)
  })

  it('사업분야명과 무관한 400은 사업분야명 안내로 바꾸지 않는다', () => {
    const err = apiError(400, { code: 'VALIDATION_ERROR', message: 'fields[0].description: size must be between 0 and 5000' })
    const alert = businessFieldSaveFailureAlert(err)
    expect(alert).not.toBe(REQUIRED_FIELDS_INCOMPLETE_ALERT)
    expect(alert.title).toBe('저장 실패')
  })
})
