import type { FormEvent, ReactNode } from 'react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { SocialProvider } from '@jakorea/social-auth'
import { SocialAuthApiError } from '@jakorea/social-auth'
import {
  clearAdminRegisteredPasswordChangeRequired,
  requiresAdminRegisteredOnboarding,
  resolveAdminProvisionedOnboardingEntryPath,
  syncAdminRegisteredOnboardingSession,
  ADMIN_REGISTERED_NOTICE_PATH,
} from '@/features/auth/admin-registered'
import {
  beginAgeTransitionLoginScope,
  resolvePostLoginPath,
} from '@/features/auth/age-transition'
import {
  expiresAtFromExpiresInSeconds,
  isLoginInvalidCredentialsApiError,
  isLoginNetworkError,
  LOGIN_INVALID_CREDENTIALS_ALERT_COPY,
  readLoginApiServerMessage,
  resolveLoginApiFailureAlert,
  usePortalLoginMutation,
} from '@/features/auth/sign-in'
import { applyAuthTokenAgeGroupToMeCache } from '@/features/auth/sign-in/lib/apply-auth-token-age-group'
import { markPasswordExpiredNoticeFromLogin } from '@/features/auth/password-expired/notice'
import {
  isPortalSocialAuthLoginRemoteEnabled,
  platformSocialAuthClient,
  readRecentSocialLoginProvider,
  RecentSocialLoginTooltip,
  resolveBackendApiOrigin,
} from '@/features/auth/social-auth'
import { portalSocialAuthPaths } from '@/features/auth/social-auth/paths'
import { platformQueryKeys } from '@/shared/api/query-keys'
import { useMediaQuery } from '@/shared/hooks'
import {
  clearAuthTokens,
  isRemoteApiConfigured,
  platformMediaQueries,
  queryClient,
  setAuthTokens,
  setDevAuthLoggedIn,
  setDevMemberProfile,
  validateEmailId,
} from '@/shared/lib'
import {
  GoogleSocialLoginIcon,
  KakaoSocialLoginIcon,
  NaverSocialLoginIcon,
  PFAlertModal,
  PFButton,
  PFText,
  PFTextInput,
} from '@/shared/ui'
import illustPeopleUrl from '@/shared/assets/illustration/graphic-84-01.png'
import { authPageCopy, authPageCopyClass } from '@/widgets/layout/auth-page-shell'
import styles from './page.module.css'
import { resolveLoginRedirectTarget, sanitizeLoginRedirectPath } from '@/shared/lib/login-redirect'
import { PLATFORM_ALERT_COPY, type PlatformAlertCopy } from '@/shared/lib/platform-alert-copy'
import { isPlatformRateLimitedError } from '@/shared/lib/platform-error-alert'

const accountLinkItems: Array<{ label: string; href?: string }> = [
  { label: '이메일 찾기', href: '/auth/find-email' },
  { label: '비밀번호 찾기', href: '/auth/find-password' },
  { label: '회원가입 하기', href: '/auth/sign-up' },
]

const socialLoginItems: Array<{
  provider: SocialProvider
  label: string
  icon: ReactNode
}> = [
  { provider: 'google', label: 'Google 로그인', icon: <GoogleSocialLoginIcon /> },
  { provider: 'naver', label: '네이버 로그인', icon: <NaverSocialLoginIcon /> },
  { provider: 'kakao', label: '카카오 로그인', icon: <KakaoSocialLoginIcon /> },
]

export function SignInPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  /** 이메일·비밀번호 불일치 — 두 칸 오류 테두리만(문구 없음), 안내는 팝업 */
  const [isCredentialsMismatch, setIsCredentialsMismatch] = useState(false)
  const [formError, setFormError] = useState<string | null>(() => {
    const socialError = searchParams.get('socialError')
    if (!socialError) return null
    if (socialError === 'mfa' || socialError === 'unexpected') {
      return '소셜 로그인에 실패했어요. 다시 시도해 주세요.'
    }
    return socialError
  })
  const [loadingProvider, setLoadingProvider] = useState<SocialProvider | null>(null)
  /** 시안 「네트워크 오류 안내」·「처리 제한」 팝업 */
  const [errorAlert, setErrorAlert] = useState<PlatformAlertCopy | null>(null)
  // 이 브라우저에서 최근 소셜 로그인에 성공한 수단 — 읽지 못하면 null(툴팁 없음)
  const [recentSocialProvider] = useState(readRecentSocialLoginProvider)
  const isBelowPc = useMediaQuery(platformMediaQueries.belowPc)
  const remoteApi = isRemoteApiConfigured()
  const loginMutation = usePortalLoginMutation()

  // 외부 URL·로그인 화면 등 안전하지 않은 redirect는 홈으로 대체
  const resolveRedirectPath = () => resolveLoginRedirectTarget(searchParams.get('redirect'))

  const handleEmailChange = (value: string) => {
    setEmail(value)
    if (emailError) {
      setEmailError(null)
    }
    // 불일치 테두리는 두 칸 한 쌍 — 한쪽을 고치면 함께 지운다
    if (isCredentialsMismatch) {
      setIsCredentialsMismatch(false)
    }
    if (formError) {
      setFormError(null)
    }
  }

  const completeLoginSession = (input: {
    accessToken: string
    /** QA-0137: 없으면 HttpOnly 쿠키 세션 */
    refreshToken?: string
    expiresInSeconds?: number
    ageGroup?: string | null
  }) => {
    queryClient.removeQueries({ queryKey: platformQueryKeys.auth.me() })
    queryClient.removeQueries({ queryKey: platformQueryKeys.auth.memberProfile() })
    queryClient.removeQueries({ queryKey: platformQueryKeys.auth.ageTransition() })
    beginAgeTransitionLoginScope()
    setAuthTokens({
      accessToken: input.accessToken,
      refreshToken: input.refreshToken,
      expiresAt: expiresAtFromExpiresInSeconds(input.expiresInSeconds),
    })
    applyAuthTokenAgeGroupToMeCache(input.ageGroup)
    setDevMemberProfile('individual')
    setDevAuthLoggedIn(false)
  }

  const handleSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)

    const validation = validateEmailId(email)
    if (!validation.ok) {
      setEmailError(validation.message)
      return
    }

    if (!password.trim()) {
      setPasswordError('비밀번호를 입력해 주세요.')
      return
    }

    if (!remoteApi) {
      setFormError('API 서버가 설정되지 않아 로그인할 수 없어요.')
      return
    }

    try {
      const tokens = await loginMutation.mutateAsync({
        email: validation.normalized,
        password,
      })

      if (requiresAdminRegisteredOnboarding(tokens)) {
        syncAdminRegisteredOnboardingSession(validation.normalized, tokens, 'first-login')
        completeLoginSession({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresInSeconds: tokens.expiresInSeconds,
          ageGroup: tokens.ageGroup,
        })
        const target =
          resolveAdminProvisionedOnboardingEntryPath(tokens) ?? ADMIN_REGISTERED_NOTICE_PATH
        navigate(target)
        return
      }

      clearAdminRegisteredPasswordChangeRequired()
      completeLoginSession({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresInSeconds: tokens.expiresInSeconds,
        ageGroup: tokens.ageGroup,
      })
      markPasswordExpiredNoticeFromLogin(tokens)
      const nextPath = await resolvePostLoginPath(resolveRedirectPath())
      navigate(nextPath)
    } catch (error) {
      clearAuthTokens()
      setDevAuthLoggedIn(false)
      if (isLoginNetworkError(error)) {
        setErrorAlert(PLATFORM_ALERT_COPY.networkError)
        return
      }
      if (isPlatformRateLimitedError(error)) {
        setErrorAlert(PLATFORM_ALERT_COPY.rateLimited)
        return
      }
      // 불일치는 두 칸 오류 테두리 + 팝업 (BE가 어느 칸인지 구분하지 않음)
      if (isLoginInvalidCredentialsApiError(error)) {
        setIsCredentialsMismatch(true)
        setErrorAlert(LOGIN_INVALID_CREDENTIALS_ALERT_COPY)
        return
      }
      // 서버 업무 메시지(승인 대기 등)는 하단 문구, 그 밖의 실패는 시안 「처리 실패」 팝업
      const failureAlert = resolveLoginApiFailureAlert(error)
      if (failureAlert) {
        setErrorAlert(failureAlert)
        return
      }
      setFormError(readLoginApiServerMessage(error))
    }
  }

  const handleSocialLogin = (provider: SocialProvider) => {
    if (!isPortalSocialAuthLoginRemoteEnabled()) {
      setFormError('API 서버가 설정되지 않아 소셜 로그인을 시작할 수 없어요.')
      return
    }

    setFormError(null)
    setLoadingProvider(provider)

    // 외부 IdP 왕복 후에도 원래 화면으로 돌아오도록 redirect를 sessionStorage(returnUrl)에 보관
    const returnUrl = sanitizeLoginRedirectPath(searchParams.get('redirect')) ?? undefined
    void platformSocialAuthClient
      .startLogin({ provider, intent: 'login', returnUrl })
      .then(url => {
        if (!url?.trim()) {
          throw new SocialAuthApiError('INVALID_RESPONSE', '소셜 로그인 URL을 받지 못했습니다.')
        }
        window.location.assign(url)
      })
      .catch((error: unknown) => {
        if (import.meta.env.DEV) {
          try {
            const backendBase = resolveBackendApiOrigin()
            console.info(
              `[social-auth] IdP Redirect URI(BE callback): ${backendBase}${portalSocialAuthPaths.ssoProviderCallback(provider)}`
            )
          } catch {
            console.info(
              '[social-auth] VITE_OAUTH_BACKEND_ORIGIN 또는 VITE_API_SERVER를 설정하세요.'
            )
          }
        }
        const failureAlert = resolveLoginApiFailureAlert(error)
        if (failureAlert) {
          setErrorAlert(failureAlert)
        } else {
          setFormError(readLoginApiServerMessage(error))
        }
        setLoadingProvider(null)
      })
  }

  const isSubmitting = loginMutation.isPending || loadingProvider !== null

  return (
    <section>
      <div className={styles.intro}>
        <img className={styles.illustration} src={illustPeopleUrl} alt="" aria-hidden="true" />
        <PFText
          as="div"
          typo="hd-lg"
          color="gradient-primary-01"
          className={authPageCopyClass('title', authPageCopy.titleAfterMedia)}
        >
          다시 만나서 반가워요
        </PFText>
        <PFText
          as="p"
          typo="bd-lg-rg"
          color="primary-800"
          className={authPageCopyClass('description', authPageCopy.descriptionTight)}
        >
          이메일과 비밀번호로 로그인해 주세요.
        </PFText>
      </div>

      <form className={styles.form} noValidate onSubmit={event => void handleSignIn(event)}>
        <div className={styles.inputGroup}>
          <PFTextInput
            size="xlarge"
            label="이메일"
            type="email"
            placeholder="이메일 주소를 입력해 주세요"
            autoComplete="email"
            required
            value={email}
            onValueChange={handleEmailChange}
            error={Boolean(emailError) || isCredentialsMismatch}
            message={emailError ?? undefined}
            messageStatus="error"
            disabled={isSubmitting}
          />
          <PFTextInput
            size="xlarge"
            label="비밀번호"
            type="password"
            placeholder="비밀번호를 입력해 주세요"
            autoComplete="current-password"
            required
            value={password}
            onValueChange={next => {
              setPassword(next)
              if (passwordError) setPasswordError(null)
              if (isCredentialsMismatch) setIsCredentialsMismatch(false)
              if (formError) setFormError(null)
            }}
            error={Boolean(passwordError) || isCredentialsMismatch}
            message={passwordError ?? undefined}
            messageStatus="error"
            disabled={isSubmitting}
          />
        </div>
        {formError ? (
          <PFText as="p" typo="bd-sm-md" color="error" className={styles.formError}>
            {formError}
          </PFText>
        ) : null}
        <PFButton
          type="submit"
          size="xlarge"
          className={styles.submitButton}
          disabled={isSubmitting}
        >
          {loginMutation.isPending ? '로그인 중…' : '로그인하기'}
        </PFButton>
      </form>

      <div className={styles.accountLinks}>
        {accountLinkItems.map((item, index) => (
          <div className={styles.accountLinkItem} key={item.label}>
            <PFButton
              variant="text"
              size={isBelowPc ? 'small' : 'medium'}
              className={styles.accountLinkButton}
              onClick={
                item.href
                  ? () => {
                      navigate(item.href!)
                    }
                  : undefined
              }
            >
              {item.label}
            </PFButton>
            {index < accountLinkItems.length - 1 ? (
              <span className={styles.accountLinkSeparator} aria-hidden="true" />
            ) : null}
          </div>
        ))}
      </div>

      <div className={styles.socialSection}>
        <div className={styles.socialDivider}>
          <span className={styles.socialDividerLine} />
          <PFText typo="caption-rg" color="neutral-cool-500" className={styles.socialDividerLabel}>
            또는 소셜 로그인
          </PFText>
          <span className={styles.socialDividerLine} />
        </div>

        <div className={styles.socialIcons}>
          {socialLoginItems.map(({ provider, label, icon }) => (
            <span className={styles.socialButtonItem} key={provider}>
              <button
                className={styles.socialButton}
                type="button"
                aria-label={label}
                disabled={isSubmitting}
                onClick={() => handleSocialLogin(provider)}
              >
                {icon}
              </button>
              {recentSocialProvider === provider ? <RecentSocialLoginTooltip /> : null}
            </span>
          ))}
        </div>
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
