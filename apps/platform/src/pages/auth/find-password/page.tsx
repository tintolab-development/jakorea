import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  FIND_PASSWORD_VERIFICATION_TTL_MS,
  MOCK_FIND_PASSWORD_NOT_FOUND_EMAIL,
  isEmailRegisteredForPasswordReset,
  readFindPasswordReturnState,
  resolvePasswordResetApiError,
  setFindPasswordRecoveryState,
  usePortalEmailCheckMutation,
  usePortalPasswordResetEligibilityMutation,
} from '@/features/auth/find-password'
import {
  useFindPasswordIdentityVerification,
  type IdentityChallengeCompleteResult,
} from '@/features/auth/identity-verification'
import {
  getLoginApiErrorMessage,
  readLoginApiServerMessage,
  resolveLoginApiFailureAlert,
} from '@/features/auth/sign-in'
import { normalizeEmailId, validateEmailId } from '@/shared/lib/email-id'
import { isRemoteApiConfigured } from '@/shared/lib'
import type { PlatformAlertCopy } from '@/shared/lib/platform-alert-copy'
import {
  isPlatformNetworkError,
  isPlatformRateLimitedError,
  resolvePlatformErrorAlert,
} from '@/shared/lib/platform-error-alert'
import { PFAlertModal, PFButton, PFText, PFTextInput } from '@/shared/ui'
import styles from './page.module.css'
import { authPageCopy, authPageCopyClass } from '@/widgets/layout/auth-page-shell'

const EMAIL_NOT_FOUND_MESSAGE = '가입한 이메일을 찾지 못했어요. 입력한 정보를 다시 확인해 주세요.'
const IDENTITY_MISMATCH_MESSAGE = '본인인증 정보가 회원 정보와 일치하지 않습니다.'

/** 응답 없음·429는 입력란 문구 대신 시안 공통 팝업 */
function resolveTransportFailureAlert(error: unknown): PlatformAlertCopy | null {
  if (isPlatformNetworkError(error) || isPlatformRateLimitedError(error)) {
    return resolvePlatformErrorAlert(error)
  }
  return null
}

export function FindPasswordPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const remoteApi = isRemoteApiConfigured()
  /** 새 비밀번호 단계에서 돌아온 경우(계정 불일치·본인인증 세션 없음)의 서버 message */
  const [returnError] = useState(() => readFindPasswordReturnState(location.state))

  useEffect(() => {
    // 안내는 한 번만 — 새로고침 시 같은 오류가 다시 보이지 않게 라우터 state를 비운다
    if (readFindPasswordReturnState(location.state)) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.pathname, location.state, navigate])
  const emailCheckMutation = usePortalEmailCheckMutation()
  const eligibilityMutation = usePortalPasswordResetEligibilityMutation()
  const eligibilityMutateAsync = eligibilityMutation.mutateAsync
  const pendingEmailRef = useRef('')
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | null>(
    returnError?.field === 'email' ? returnError.message : null,
  )
  const [identityError, setIdentityError] = useState<string | null>(
    returnError?.field === 'identity' ? returnError.message : null,
  )
  /** 요청 실패 — 시안 「처리 실패 / 처리 제한 / 네트워크 오류」 팝업 */
  const [errorAlert, setErrorAlert] = useState<PlatformAlertCopy | null>(null)

  const handleIdentitySuccess = useCallback(
    async (result: IdentityChallengeCompleteResult) => {
      const verifiedEmail = pendingEmailRef.current
      if (!verifiedEmail) {
        setIdentityError('이메일 정보가 없습니다. 처음부터 다시 진행해 주세요.')
        return
      }

      const profileToken = result.profileToken?.trim() ?? ''
      if (remoteApi && !profileToken) {
        setIdentityError('본인인증 정보가 부족합니다. 다시 시도해 주세요.')
        return
      }

      // 본인인증 직후 계정 확인 — eligible=true일 때만 새 비밀번호 단계로 간다
      if (remoteApi) {
        try {
          const eligibility = await eligibilityMutateAsync({
            email: verifiedEmail,
            identityVerificationSessionId: result.sessionId,
            profileToken,
          })
          if (!eligibility.eligible) {
            navigate('/auth/find-password/not-found')
            return
          }
        } catch (error) {
          const transportAlert = resolveTransportFailureAlert(error)
          if (transportAlert) {
            setErrorAlert(transportAlert)
            return
          }
          const resolved = resolvePasswordResetApiError(error)
          if (resolved?.kind === 'email') {
            setEmailError(resolved.message)
            return
          }
          // IDENTITY_VERIFICATION_SESSION_REQUIRED 등 — 이 단계에서 본인인증부터 다시 진행한다
          setIdentityError(resolved?.message ?? getLoginApiErrorMessage(error, IDENTITY_MISMATCH_MESSAGE))
          return
        }
      }

      setFindPasswordRecoveryState({
        email: verifiedEmail,
        identityVerificationSessionId: result.sessionId,
        profileToken,
        expiresAt: Date.now() + FIND_PASSWORD_VERIFICATION_TTL_MS,
      })
      navigate('/auth/find-password/reset')
    },
    [eligibilityMutateAsync, navigate, remoteApi]
  )

  const { verify, isVerifying, errorMessage, resetError } = useFindPasswordIdentityVerification({
    onSuccess: handleIdentitySuccess,
  })

  const handleEmailChange = (value: string) => {
    setEmail(value)
    if (emailError) {
      setEmailError(null)
    }
    if (identityError) {
      setIdentityError(null)
    }
    resetError()
  }

  const handleVerify = async () => {
    if (isVerifying || emailCheckMutation.isPending) {
      return
    }

    setIdentityError(null)
    resetError()

    const validation = validateEmailId(email)
    if (!validation.ok) {
      setEmailError(validation.message)
      return
    }

    const normalizedEmail = validation.normalized

    try {
      if (remoteApi) {
        const result = await emailCheckMutation.mutateAsync({
          email: normalizedEmail,
          purpose: 'PASSWORD_RESET',
        })
        if (!isEmailRegisteredForPasswordReset(result)) {
          setEmailError(result.message?.trim() || EMAIL_NOT_FOUND_MESSAGE)
          return
        }
      } else if (normalizedEmail === normalizeEmailId(MOCK_FIND_PASSWORD_NOT_FOUND_EMAIL)) {
        setEmailError(EMAIL_NOT_FOUND_MESSAGE)
        return
      }
    } catch (error) {
      // 서버 업무 메시지는 입력란 아래, 그 밖의 실패는 시안 공통 팝업
      const failureAlert = resolveLoginApiFailureAlert(error)
      if (failureAlert) {
        setErrorAlert(failureAlert)
      } else {
        setEmailError(readLoginApiServerMessage(error))
      }
      return
    }

    pendingEmailRef.current = normalizedEmail
    try {
      await verify()
    } catch (error) {
      const transportAlert = resolveTransportFailureAlert(error)
      if (transportAlert) {
        setErrorAlert(transportAlert)
        return
      }
      setIdentityError(getLoginApiErrorMessage(error, IDENTITY_MISMATCH_MESSAGE))
    }
  }

  const displayError = emailError ?? identityError ?? errorMessage
  const busy = isVerifying || emailCheckMutation.isPending || eligibilityMutation.isPending

  return (
    <section>
      <div className={styles.header}>
        <PFText as="h1" typo="hd-sm" color="black" className={authPageCopyClass('title', authPageCopy.titleStep)}>
          비밀번호를 찾아드릴게요.
        </PFText>
        <PFText
          as="p"
          typo="bd-lg-rg"
          color="primary-800"
          className={authPageCopyClass('description')}
        >
          가입한 이메일과 본인 인증이 필요해요.
        </PFText>
      </div>

      <div className={styles.content}>
        <PFTextInput
          size="xlarge"
          label="이메일"
          type="email"
          placeholder="이메일을 입력해 주세요"
          autoComplete="email"
          required
          value={email}
          onValueChange={handleEmailChange}
          error={Boolean(displayError)}
          message={displayError ?? undefined}
          messageStatus="error"
        />

        <PFButton size="xlarge" width="100%" disabled={busy} onClick={() => void handleVerify()}>
          {busy ? '본인인증 진행 중…' : '본인인증 후 비밀번호 찾기'}
        </PFButton>
      </div>

      <PFAlertModal
        open={errorAlert != null}
        title={errorAlert?.title ?? ''}
        description={errorAlert?.description}
        onConfirm={() => setErrorAlert(null)}
      />
    </section>
  )
}
