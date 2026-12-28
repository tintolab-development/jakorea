import { axiosClient } from '@/shared/api'
import type {
  AccountEmailCheckRequest,
  AccountEmailCheckResponse,
} from '@/shared/api/generated/members/schemas'
import { adminAuthPaths } from '@/shared/config/api-paths'
import { isRealApiModuleEnabled } from '@/shared/config/real-api-modules'
import {
  AdminRegisterApiError,
  parseAdminRegisterApiError,
} from '@/features/auth/model/admin-register-api.types'

export type AdminAuthEmailCheckPurpose = 'SIGNUP' | 'PASSWORD_RESET'

function unwrapEmailCheckResponse(payload: unknown): AccountEmailCheckResponse {
  if (!payload || typeof payload !== 'object') {
    throw parseAdminRegisterApiError(payload)
  }

  const o = payload as Record<string, unknown>
  if (o.success === false) {
    throw parseAdminRegisterApiError(payload)
  }
  if (o.data && typeof o.data === 'object') {
    return o.data as AccountEmailCheckResponse
  }
  return o as AccountEmailCheckResponse
}

export function isAdminAuthEmailCheckRemoteEnabled(): boolean {
  return isRealApiModuleEnabled('adminAuth') || isRealApiModuleEnabled('findPassword')
}

export async function checkAdminAuthEmail(
  email: string,
  purpose: AdminAuthEmailCheckPurpose
): Promise<AccountEmailCheckResponse> {
  const body: AccountEmailCheckRequest = {
    email: email.trim(),
    purpose,
  }

  try {
    const { data: payload } = await axiosClient.post<unknown>(
      adminAuthPaths.emailCheck(),
      body,
      // 회원가입 중복확인은 입력칸 아래에 안내하므로 공통 알럿을 함께 띄우지 않는다
      { skipGlobalErrorAlert: purpose === 'SIGNUP' } as Parameters<typeof axiosClient.post>[2]
    )
    return unwrapEmailCheckResponse(payload)
  } catch (error) {
    if (error instanceof AdminRegisterApiError) {
      throw error
    }
    const axiosErr = error as { response?: { data?: unknown; status?: number } }
    if (axiosErr.response?.data) {
      throw parseAdminRegisterApiError(axiosErr.response.data, axiosErr.response.status)
    }
    throw error instanceof Error
      ? new AdminRegisterApiError('NETWORK', error.message)
      : new AdminRegisterApiError('NETWORK', '이메일 확인에 실패했습니다.')
  }
}

export function isEmailAvailableForSignup(result: AccountEmailCheckResponse): boolean {
  if (typeof result.available === 'boolean') {
    return result.available
  }
  if (typeof result.exists === 'boolean') {
    return !result.exists
  }
  return false
}

export function isEmailRegisteredForPasswordReset(result: AccountEmailCheckResponse): boolean {
  // PASSWORD_RESET는 계정 enumeration 방지로 exists:false를 내려도
  // nextAction=START_IDENTITY_VERIFICATION이면 본인인증으로 진행한다.
  if (result.nextAction === 'START_IDENTITY_VERIFICATION') {
    return true
  }
  if (result.nextAction === 'SHOW_EMAIL_NOT_FOUND') {
    return false
  }
  if (typeof result.exists === 'boolean') {
    return result.exists
  }
  if (typeof result.available === 'boolean') {
    return !result.available
  }
  return false
}
