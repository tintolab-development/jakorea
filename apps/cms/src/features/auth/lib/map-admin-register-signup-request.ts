import { formatKoreanPhoneNumber } from '@jakorea/domain/shared/korean-phone'

import {
  AdminRegisterApiError,
  type AdminSelfSignupRequest,
} from '@/features/auth/model/admin-register-api.types'
import type { AdminRegisterWizardData } from '@/types/admin-register'

function resolveSignupName(formData: AdminRegisterWizardData): string {
  if (formData.verifiedName?.trim()) {
    return formData.verifiedName.trim()
  }
  if (formData.emailLocalPart?.trim()) {
    return formData.emailLocalPart.trim()
  }
  return '관리자'
}

function resolveIdentitySessionUuid(formData: AdminRegisterWizardData): string {
  if (formData.identityVerificationSessionUuid?.trim()) {
    return formData.identityVerificationSessionUuid.trim()
  }
  if (formData.identityVerificationSessionId != null) {
    return String(formData.identityVerificationSessionId)
  }
  throw identityRequiredError()
}

/** 서버의 본인인증 필요 오류와 같은 코드로 던져 화면이 1단계(본인인증)로 보내게 한다 */
function identityRequiredError(): AdminRegisterApiError {
  return new AdminRegisterApiError(
    'IDENTITY_VERIFICATION_REQUIRED',
    '본인인증 정보가 없습니다. 본인인증을 다시 진행해 주세요.'
  )
}

function resolveProfileToken(formData: AdminRegisterWizardData): string {
  const profileToken = formData.identityVerificationProfileToken?.trim()
  if (!profileToken) throw identityRequiredError()
  return profileToken
}

export function buildAdminSelfSignupRequest(
  formData: AdminRegisterWizardData,
  termsVersion: string
): AdminSelfSignupRequest {
  if (
    !formData.email ||
    !formData.password ||
    formData.termsOfService !== true ||
    formData.privacyPolicy !== true ||
    formData.mfaSetupAgreed !== true
  ) {
    throw new Error('가입 정보가 올바르지 않습니다.')
  }

  const resolvedTermsVersion = termsVersion.trim()
  if (!resolvedTermsVersion) {
    throw new Error('약관 버전이 없습니다. 잠시 후 다시 시도해 주세요.')
  }

  return {
    email: formData.email,
    password: formData.password,
    name: resolveSignupName(formData),
    phone: formData.verifiedPhone
      ? formatKoreanPhoneNumber(formData.verifiedPhone) || formData.verifiedPhone
      : undefined,
    identityVerificationSessionUuid: resolveIdentitySessionUuid(formData),
    profileToken: resolveProfileToken(formData),
    termsVersion: resolvedTermsVersion,
    termsAgreed: formData.termsOfService,
    privacyAgreed: formData.privacyPolicy,
    mfaSetupAgreed: formData.mfaSetupAgreed,
    marketingAgreed: formData.marketingConsent === true,
  }
}
