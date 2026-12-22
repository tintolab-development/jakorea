/**
 * 방문 확인에 쓸 계정 상태 (JAQA-BUG-163).
 * 계정 구분은 서버가 Bearer 토큰으로 한다. 여기서는 계정이 바뀌었는지와 지금 확인해도 되는지만 본다.
 */
import {
  readJwtAccountIdClaim,
  readJwtExpiresAtMs,
  readJwtSidClaim,
} from '@jakorea/domain/session'
import { bootstrapPortalAccessToken } from '@/shared/api/axios-instance'
import { getAccessToken, hasRefreshCredential } from '@/shared/lib/auth-token'
import { getServerCorrectedNowMs } from '@/shared/lib/server-clock'

/** 요청이 도착하기 전에 만료될 수 있는 토큰도 만료로 본다 */
const EXPIRY_SKEW_MS = 5_000

/** 비로그인은 null. 같은 계정의 토큰 갱신에서는 바뀌지 않는다. */
export function getAnalyticsAccountKey(): string | null {
  const token = getAccessToken()
  if (!token) return null
  const accountId = readJwtAccountIdClaim(token)
  if (accountId) return `account:${accountId}`
  return `sid:${readJwtSidClaim(token) ?? 'unknown'}`
}

/**
 * 서버가 계정을 바르게 판단할 수 있는 상태인지.
 * - 만료된 토큰: 계정 쿠키가 없으면 서버가 비로그인 방문으로 센다.
 * - 로그인 수단은 있는데 토큰이 없음(복원 실패): 토큰 없이 보내면 다른 탭과 공유하는 계정 쿠키가 지워진다.
 */
export function isAnalyticsAccountReady(): boolean {
  const token = getAccessToken()
  if (!token) return !hasRefreshCredential()
  const expiresAt = readJwtExpiresAtMs(token)
  return expiresAt === null || expiresAt > getServerCorrectedNowMs() + EXPIRY_SKEW_MS
}

/** 새로고침 직후 토큰 복원이 끝나길 기다린다. 기다릴 것이 없으면 null. */
export function pendingAnalyticsAccountRestore(): Promise<unknown> | null {
  if (getAccessToken() || !hasRefreshCredential()) return null
  return bootstrapPortalAccessToken().catch(() => null)
}
