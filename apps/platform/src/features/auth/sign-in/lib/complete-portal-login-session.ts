import { beginAgeTransitionLoginScope } from '@/features/auth/age-transition/lib/notice-session'
import { platformQueryKeys } from '@/shared/api/query-keys'
import { queryClient, setAuthTokens, setDevAuthLoggedIn, setDevMemberProfile } from '@/shared/lib'
import { expiresAtFromExpiresInSeconds } from '../api/parse-auth-token'
import { applyAuthTokenAgeGroupToMeCache } from './apply-auth-token-age-group'

export type PortalLoginSessionTokens = {
  accessToken: string
  /** QA-0137: 없으면 HttpOnly 쿠키(`JA_MEMBER_RT`) 세션 */
  refreshToken?: string
  expiresInSeconds?: number
  ageGroup?: string | null
}

/**
 * 로그인 성공 공통 처리 — 이메일 로그인·소셜 로그인·회원가입 직후 세션(JAQA-BUG-14)이 같은 경로로 토큰을 저장한다.
 * 이전 회원의 캐시를 지우고, 나이 전환 안내 범위를 새로 시작한 뒤 access token과 만료 시각을 저장한다.
 */
export function completePortalLoginSession(tokens: PortalLoginSessionTokens) {
  queryClient.removeQueries({ queryKey: platformQueryKeys.auth.me() })
  queryClient.removeQueries({ queryKey: platformQueryKeys.auth.memberProfile() })
  queryClient.removeQueries({ queryKey: platformQueryKeys.auth.ageTransition() })
  beginAgeTransitionLoginScope()
  setAuthTokens({
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt: expiresAtFromExpiresInSeconds(tokens.expiresInSeconds),
  })
  applyAuthTokenAgeGroupToMeCache(tokens.ageGroup)
  setDevMemberProfile('individual')
  setDevAuthLoggedIn(false)
}
