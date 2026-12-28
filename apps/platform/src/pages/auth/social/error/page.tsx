import type { ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { SocialProvider } from '@jakorea/social-auth'
import { SocialAuthApiError } from '@jakorea/social-auth'
import {
  isPortalSocialAuthLoginRemoteEnabled,
  platformSocialAuthClient,
} from '@/features/auth/social-auth'
import {
  GoogleSocialLoginIcon,
  KakaoSocialLoginIcon,
  NaverSocialLoginIcon,
  PFButton,
  PFText,
} from '@/shared/ui'
import illustSearchUrl from '@/shared/assets/illustration/graphic-84-08.png'
import styles from './page.module.css'
import { authPageCopyClass } from '@/widgets/layout/auth-page-shell'
import { buildSignInPathWithRedirect, sanitizeLoginRedirectPath } from '@/shared/lib/login-redirect'

const socialLoginItems: Array<{
  provider: SocialProvider
  label: string
  icon: ReactNode
}> = [
  { provider: 'google', label: 'Google 로그인', icon: <GoogleSocialLoginIcon /> },
  { provider: 'naver', label: '네이버 로그인', icon: <NaverSocialLoginIcon /> },
  { provider: 'kakao', label: '카카오 로그인', icon: <KakaoSocialLoginIcon /> },
]

function resolveErrorCopy(reason: string | null): { title: string; description: string } {
  if (reason === 'already-linked') {
    return {
      title: '이미 연결된 소셜 계정이에요.',
      description: '이 소셜 계정은 다른 JA Korea 계정에 연결되어 있어요.',
    }
  }
  return {
    title: '연결된 소셜 계정이 없어요.',
    description: '이 소셜 계정과 연결된 JA Korea 계정을 찾을 수 없어요.',
  }
}

export function SocialErrorPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const reason = searchParams.get('reason')
  const copy = resolveErrorCopy(reason)
  // 소셜 로그인 시작 시 보관한 원래 화면 — 재시도·로그인 화면 이동에도 유지
  const loginReturnUrl =
    platformSocialAuthClient.state.getOAuthIntent() === 'login'
      ? (sanitizeLoginRedirectPath(platformSocialAuthClient.state.getReturnUrl()) ?? undefined)
      : undefined

  const handleSignIn = () => {
    navigate(buildSignInPathWithRedirect(loginReturnUrl))
  }

  const handleSignUp = () => {
    navigate('/auth/sign-up')
  }

  const handleSocialRetry = (provider: SocialProvider) => {
    if (!isPortalSocialAuthLoginRemoteEnabled()) {
      navigate('/auth/sign-in?socialError=' + encodeURIComponent('API 서버가 설정되지 않았어요.'))
      return
    }

    void platformSocialAuthClient
      .startLogin({ provider, intent: 'login', returnUrl: loginReturnUrl })
      .then(url => {
        if (!url?.trim()) {
          throw new SocialAuthApiError('INVALID_RESPONSE', '소셜 로그인 URL을 받지 못했습니다.')
        }
        window.location.assign(url)
      })
      .catch(() => {
        navigate(
          '/auth/sign-in?socialError=' + encodeURIComponent('소셜 로그인을 시작하지 못했어요.')
        )
      })
  }

  return (
    <section>
      <div className={styles.intro}>
        <img className={styles.illustration} src={illustSearchUrl} alt="" aria-hidden="true" />
        <PFText as="div" typo="hd-md" color="black" className={authPageCopyClass('title')}>
          {copy.title}
        </PFText>
        <PFText
          as="p"
          typo="bd-lg-rg"
          color="primary-800"
          className={authPageCopyClass('description')}
        >
          {copy.description}
        </PFText>
      </div>

      <div className={styles.guide}>
        <PFText as="p" typo="bd-sm-rg" color="black">
          먼저 이메일로 로그인해서 [회원 정보 수정]에서 소셜 계정을 연결해 주세요.
          <br />
          회원가입이 처음이라면 이메일로 가입한 후에 소셜 계정을 연결할 수 있어요.
        </PFText>
      </div>

      <div className={styles.actions}>
        <PFButton size="xlarge" className={styles.actionButton} onClick={handleSignIn}>
          이메일로 로그인
        </PFButton>
        <PFButton
          size="xlarge"
          variant="secondary"
          className={styles.actionButton}
          onClick={handleSignUp}
        >
          회원가입하기
        </PFButton>
      </div>

      <div className={styles.socialSection}>
        <div className={styles.socialDivider}>
          <span className={styles.socialDividerLine} />
          <PFText typo="caption-rg" color="neutral-cool-500">
            다른 소셜 계정으로 로그인
          </PFText>
          <span className={styles.socialDividerLine} />
        </div>

        <div className={styles.socialIcons}>
          {socialLoginItems.map(({ provider, label, icon }) => (
            <button
              className={styles.socialButton}
              type="button"
              aria-label={label}
              key={provider}
              onClick={() => handleSocialRetry(provider)}
            >
              {icon}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
