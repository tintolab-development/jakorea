/**
 * 관리자 회원가입 페이지
 */

import { useCallback, useState } from 'react'
import { isAxiosError } from 'axios'
import { useNavigate } from 'react-router-dom'

import {
  registerIdentityVerificationClient,
  useIdentityVerification,
  type IdentityChallengeCompleteResult,
  type VerifiedIdentityProfileResponse,
} from '@/features/auth/identity-verification'
import {
  precheckAdminSignupIdentity,
  type AdminSignupIdentityPrecheckResult,
} from '@/features/auth/api/admin-register-service'
import { isAdminRegisterRemoteEnabled } from '@/features/auth/api/admin-register-remote-capabilities'
import {
  showIdentityReverifyRequiredAlert,
  showSignupIdentityRegisteredAlert,
} from '@/features/auth/lib/admin-signup-alerts'
import { classifyAdminSignupError } from '@/features/auth/lib/admin-signup-error'
import { useAdminRegisterWizard } from '@/features/auth/hooks/use-admin-register-wizard'
import { FindEmailResultView } from '@/features/auth/ui/find-email/find-email-result-view'
import { RegisteredByAdminNotice } from '@/features/auth/ui/admin-register/registered-by-admin-notice'
import { showIdentityVerificationFailedAlert } from '@/features/auth/ui/admin-register/show-identity-failed-alert'
import { showActionFailedAlertUnlessShown } from '@/shared/lib/show-action-failed-alert'
import { showGlobalApiErrorAlert } from '@/shared/lib/show-global-api-error-alert'
import { showRateLimitedAlert } from '@/shared/ui/show-rate-limited-alert'
import {
  AdminRegisterStepEmail,
  type EmailStepNextResult,
} from '@/features/auth/ui/admin-register/admin-register-step-email'
import { AdminRegisterStepIdentity } from '@/features/auth/ui/admin-register/admin-register-step-identity'
import { AdminRegisterStepReview } from '@/features/auth/ui/admin-register/admin-register-step-review'
import { AdminRegisterStepPassword } from '@/features/auth/ui/admin-register/admin-register-step-password'
import { AdminRegisterStepTerms } from '@/features/auth/ui/admin-register/admin-register-step-terms'
import { RegisterStepProgress } from '@/features/auth/ui/admin-register/register-step-progress'
import { AuthPageShell } from '@/features/auth/ui/auth-page-shell'
import { useQueryParams } from '@/shared/hooks/use-query-params'
import type {
  AdminRegisterStep3Data,
  AdminRegisterStep4Data,
  AdminRegisterStep5Data,
} from '@/types/admin-register'

import './register-page.css'
// 사전 검사 안내 화면(가입한 이메일 / 관리자 등록 회원) — 이메일 찾기 결과 화면과 같은 스타일
import './find-email-page.css'

type RegisteredAccountNotice = Extract<
  AdminSignupIdentityPrecheckResult,
  { kind: 'registered_by_admin' } | { kind: 'already_registered' }
>

const IDENTITY_STEP = 1
const EMAIL_STEP = 3

/** 사전 검사가 화면 이동 없이 실패했을 때 — 안내는 한 번만 띄운다 */
function showPrecheckFailedAlert(error: unknown): void {
  if (classifyAdminSignupError(error).kind === 'rate_limited') {
    showRateLimitedAlert()
    return
  }
  if (isAxiosError(error) && showGlobalApiErrorAlert(error)) return
  showActionFailedAlertUnlessShown(error)
}

export function RegisterPage() {
  const navigate = useNavigate()
  const { params } = useQueryParams<{ redirect?: string }>()
  const {
    currentStep,
    formData,
    updateStepData,
    goNext,
    goPrev,
    goToStep,
    buildCompletePath,
    totalSteps,
  } = useAdminRegisterWizard({ redirectPath: params.redirect })
  const [isPrechecking, setIsPrechecking] = useState(false)
  const [registeredNotice, setRegisteredNotice] = useState<RegisteredAccountNotice | null>(null)
  /** 가입 제출이 409로 거절한 이메일 */
  const [rejectedEmail, setRejectedEmail] = useState<string | null>(null)

  /** 인증 결과를 모두 지우고 본인인증부터 다시 한다. 약관 동의와 이메일 입력값은 유지한다 */
  const restartIdentity = useCallback(
    (reason: 'expired' | 'mismatch') => {
      updateStepData({
        identityVerificationSessionId: undefined,
        identityVerificationSessionUuid: undefined,
        identityVerificationProfileToken: undefined,
        identityVerificationStatus: undefined,
        identityVerifiedAt: undefined,
        verifiedName: undefined,
        verifiedPhone: undefined,
        verifiedBirthDate: undefined,
        verifiedGender: undefined,
      })
      goToStep(IDENTITY_STEP)
      if (reason === 'mismatch') showIdentityVerificationFailedAlert()
      else showIdentityReverifyRequiredAlert()
    },
    [goToStep, updateStepData]
  )

  /** 본인인증 직후 같은 본인정보 관리자 계정이 있는지 확인한다(BE R2). true면 다음 단계로 진행 */
  const precheckBeforeTerms = useCallback(
    async (result: IdentityChallengeCompleteResult): Promise<boolean> => {
      if (!result.profileToken) {
        // 토큰이 없으면 가입을 제출할 수 없다. 목업 모드만 토큰 없이 진행한다
        if (!isAdminRegisterRemoteEnabled()) return true
        restartIdentity('mismatch')
        return false
      }
      setIsPrechecking(true)
      try {
        const precheck = await precheckAdminSignupIdentity({
          identityVerificationSessionId: result.sessionId,
          profileToken: result.profileToken,
        })
        if (precheck.kind === 'continue') return true
        // 본인인증부터 다시 — 1단계에 머문다
        if (precheck.kind === 'reverify') restartIdentity('expired')
        else if (precheck.kind !== 'email_taken') setRegisteredNotice(precheck)
        return false
      } catch (error) {
        showPrecheckFailedAlert(error)
        return false
      } finally {
        setIsPrechecking(false)
      }
    },
    [restartIdentity]
  )

  const handleIdentitySuccess = useCallback(
    async (result: IdentityChallengeCompleteResult) => {
      if (!(await precheckBeforeTerms(result))) return

      let profile: VerifiedIdentityProfileResponse | undefined
      if (result.profileToken) {
        try {
          profile = await registerIdentityVerificationClient.fetchVerifiedProfile(
            result.sessionId,
            result.profileToken
          )
        } catch {
          profile = undefined
        }
      }

      updateStepData({
        identityVerificationSessionId: result.sessionId,
        identityVerificationSessionUuid: result.sessionUuid ?? String(result.sessionId),
        identityVerificationProfileToken: result.profileToken,
        identityVerificationStatus: 'verified',
        identityVerifiedAt: result.verifiedAt,
        verifiedName: result.verifiedName,
        verifiedPhone: result.verifiedPhone,
        verifiedBirthDate: result.verifiedBirthDate ?? profile?.birthDate,
        verifiedGender: profile?.gender ?? profile?.genderLabel,
      })
      goNext()
    },
    [goNext, precheckBeforeTerms, updateStepData]
  )

  const { verify, status, isVerifying, errorMessage } = useIdentityVerification({
    onSuccess: handleIdentitySuccess,
  })

  const handleTermsNext = (values: AdminRegisterStep3Data) => {
    updateStepData(values)
    goNext()
  }

  /** `email/check`는 신청자를 모르므로, 이메일을 포함해 한 번 더 확인한 뒤 다음 단계로 간다 */
  const handleEmailNext = async (values: AdminRegisterStep4Data): Promise<EmailStepNextResult> => {
    if (isAdminRegisterRemoteEnabled()) {
      const sessionId = formData.identityVerificationSessionId
      const profileToken = formData.identityVerificationProfileToken
      if (sessionId == null || !profileToken) {
        restartIdentity('expired')
        return
      }
      try {
        const precheck = await precheckAdminSignupIdentity({
          identityVerificationSessionId: sessionId,
          profileToken,
          email: values.email,
        })
        if (precheck.kind === 'email_taken') return 'email_taken'
        if (precheck.kind === 'reverify') {
          updateStepData(values)
          restartIdentity('expired')
          return
        }
        if (precheck.kind === 'registered_by_admin') {
          setRegisteredNotice(precheck)
          return
        }
        if (precheck.kind !== 'continue') {
          // 다른 이메일로 승인 대기 중일 수 있어 「가입한 이메일 안내」 화면으로 보내지 않는다
          showSignupIdentityRegisteredAlert()
          return
        }
      } catch (error) {
        showPrecheckFailedAlert(error)
        return
      }
    }
    setRejectedEmail(null)
    updateStepData(values)
    goNext()
  }

  const handleSubmitEmailTaken = () => {
    setRejectedEmail(formData.email ?? null)
    goToStep(EMAIL_STEP)
  }

  const handlePasswordNext = (values: AdminRegisterStep5Data) => {
    updateStepData(values)
    goNext()
  }

  const handleBack = () => {
    goPrev()
  }

  const renderStep = () => {
    if (currentStep === 1) {
      return (
        <AdminRegisterStepIdentity
          onStartVerify={verify}
          status={status}
          isVerifying={isVerifying || isPrechecking}
          errorMessage={errorMessage}
          verifiedName={formData.verifiedName}
          verifiedPhone={formData.verifiedPhone}
        />
      )
    }

    if (currentStep === 2) {
      return (
        <AdminRegisterStepTerms
          initialValues={{
            termsOfService: formData.termsOfService,
            privacyPolicy: formData.privacyPolicy,
            marketingConsent: formData.marketingConsent,
            mfaSetupAgreed: formData.mfaSetupAgreed,
          }}
          onNext={handleTermsNext}
          onBack={handleBack}
        />
      )
    }

    if (currentStep === 3) {
      return (
        <AdminRegisterStepEmail
          initialValues={{
            emailLocalPart: formData.emailLocalPart,
            email: formData.email,
          }}
          rejectedEmail={rejectedEmail}
          onNext={handleEmailNext}
          onBack={handleBack}
        />
      )
    }

    if (currentStep === 4) {
      return (
        <AdminRegisterStepPassword
          initialValues={{ password: formData.password }}
          onNext={handlePasswordNext}
          onBack={handleBack}
        />
      )
    }

    if (currentStep === 5) {
      return (
        <AdminRegisterStepReview
          formData={formData}
          onBack={handleBack}
          completePath={buildCompletePath()}
          onReverify={restartIdentity}
          onEmailTaken={handleSubmitEmailTaken}
        />
      )
    }

    return null
  }

  const registerCardClassName =
    currentStep === 1
      ? 'auth-card--register auth-card--register-step-1'
      : currentStep === 2
        ? 'auth-card--register auth-card--register-step-2'
        : currentStep === 4
          ? 'auth-card--register auth-card--register-step-4'
          : currentStep === 5
            ? 'auth-card--register auth-card--register-step-5'
            : 'auth-card--register'

  if (registeredNotice) {
    return (
      <AuthPageShell showLogo={false} cardClassName="auth-card--find-email-result">
        <div className="register-page-content">
          {registeredNotice.kind === 'already_registered' ? (
            // 시안 4945-78880 — 마스킹 이메일만 표시
            <FindEmailResultView
              email={registeredNotice.maskedEmail ?? ''}
              onGoLogin={() => navigate('/login', { replace: true })}
              onResetPassword={() => navigate('/find-password', { replace: true })}
            />
          ) : (
            // 시안 5568-43677
            <RegisteredByAdminNotice
              onChangePassword={() => navigate('/login', { replace: true })}
              onFindEmail={() => navigate('/find-email', { replace: true })}
            />
          )}
        </div>
      </AuthPageShell>
    )
  }

  return (
    <AuthPageShell showLogo={false} cardClassName={registerCardClassName}>
      <div className="register-page-content">
        <RegisterStepProgress currentStep={currentStep} totalSteps={totalSteps} />
        {renderStep()}
      </div>
    </AuthPageShell>
  )
}
