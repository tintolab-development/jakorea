/**
 * Public analytics only. The server owns identity and daily deduplication.
 * No cookie value or persistent visitor identifier is stored by JavaScript.
 */
import { isHomepageApiConfigured } from '@/shared/lib/api-remote-env'
import { postMetricEvent, postVisitorSession } from '../api/client'
import type { VisitorSessionResponse } from '../api/types'
import {
  getAnalyticsAccountKey,
  isAnalyticsAccountReady,
  pendingAnalyticsAccountRestore,
} from './account'

const LEGACY_TTL_SECONDS = 30 * 60
const DAY_MS = 24 * 60 * 60 * 1000
const KST_OFFSET_MS = 9 * 60 * 60 * 1000
const LOCK_NAME = 'ja-homepage-analytics-confirmation'
const LOCK_WAIT_MS = 4_000
/** 확인 도중 계정이 바뀌면 다시 확인하는 횟수 상한 */
const MAX_ACCOUNT_CONFIRMATIONS = 3
const POST_METRICS = new Set([
  'JA_RECRUIT_POST_VIEW',
  'JA_KOREA_NOTICE_DETAIL_VIEW',
  'IMPACT_STORY_DETAIL_VIEW',
  'PARTICIPATION_APPLY_DETAIL_VIEW',
])
const REPORT_METRICS = new Set([
  'JA_TRANSPARENCY_ANNUAL_REPORT_DOWNLOAD',
  'JA_TRANSPARENCY_AUDIT_REPORT_DOWNLOAD',
])
const MAX_LONG = '9223372036854775807'

export type ConfirmedAnalyticsSession = {
  mode: 'legacy' | 'daily'
  expiresAt: number
  /** 확인할 때의 계정. 비로그인은 null */
  accountKey: string | null
}

type ServerSession = Omit<ConfirmedAnalyticsSession, 'accountKey'>

let current: ConfirmedAnalyticsSession | null = null
let inflight: Promise<ConfirmedAnalyticsSession | null> | null = null
let blockedDay: number | null = null

export function kstDay(now = Date.now()): number {
  return Math.floor((now + KST_OFFSET_MS) / DAY_MS)
}

export function nextKstMidnight(now = Date.now()): number {
  return (kstDay(now) + 1) * DAY_MS - KST_OFFSET_MS
}

export function isPostMetric(code: string): boolean {
  return POST_METRICS.has(code)
}

/** Never round an unsafe JSON number into a different resource identity. */
export function canonicalPostTargetId(raw: unknown): string | undefined {
  const id = typeof raw === 'number' && Number.isSafeInteger(raw) ? String(raw) : raw
  if (typeof id !== 'string' || !/^[1-9][0-9]{0,18}$/.test(id)) return undefined
  if (id.length === 19 && id > MAX_LONG) return undefined
  return id
}

function browserEnabled(): boolean {
  return typeof window !== 'undefined' && isHomepageApiConfigured()
}

function sessionFromResponse(
  response: VisitorSessionResponse,
  requestedAt: number,
): ServerSession | null {
  if (!response || typeof response.counted !== 'boolean') return null
  if (response.confirmationRequired !== undefined && response.confirmationRequired !== false) {
    return null
  }
  const daily = response.confirmationRequired === false
  const ttl = response.ttlSeconds
  const seconds = typeof ttl === 'number' && Number.isInteger(ttl) && ttl > 0
    ? ttl
    : !daily && ttl === undefined ? LEGACY_TTL_SECONDS : 0
  if (!seconds) return null
  // Use the request start rather than the response arrival to avoid overestimating cookie age.
  const expiresAt = daily
    ? Math.min(requestedAt + seconds * 1000, nextKstMidnight(requestedAt))
    // A legacy cookie can survive the approved midnight OFF -> ON cutover.
    // Re-negotiate at the boundary even when its 30-minute TTL has not elapsed.
    : Math.min(requestedAt + Math.min(seconds, LEGACY_TTL_SECONDS) * 1000, nextKstMidnight(requestedAt))
  if (expiresAt <= Date.now()) return null
  return { mode: daily ? 'daily' : 'legacy', expiresAt }
}

async function confirm(): Promise<ServerSession | null> {
  let requestedAt = Date.now()
  let response = await postVisitorSession()
  if (response?.confirmationRequired === true) {
    requestedAt = Date.now()
    response = await postVisitorSession()
    // Repeated issuance means the cookie was not returned. Stop for this document/day.
    if (response?.confirmationRequired === true) {
      blockedDay = kstDay()
      return null
    }
    // Do not treat a mixed-mode second response as a successful daily confirmation.
    if (response?.confirmationRequired !== false) return null
  }
  return sessionFromResponse(response, requestedAt)
}

async function confirmWithBrowserLock(): Promise<ServerSession | null> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  if (!locks || typeof locks.request !== 'function') {
    // No cross-tab identity guarantee on the very first cookieless requests.
    return confirm()
  }
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), LOCK_WAIT_MS)
  try {
    return await locks.request(LOCK_NAME, { signal: controller.signal }, async () => {
      window.clearTimeout(timer)
      // Always contact the server inside the cross-tab lock.
      return confirm()
    })
  } finally {
    window.clearTimeout(timer)
  }
}

/**
 * 확인 도중 계정이 바뀌면 그 결과를 버리고 새 계정으로 이어서 다시 확인한다.
 * 기다리던 이벤트가 사라지지 않고, 이전 계정의 늦은 응답이 새 계정 쿠키를 덮지도 않는다.
 */
async function confirmForCurrentAccount(): Promise<ConfirmedAnalyticsSession | null> {
  for (let attempt = 0; attempt < MAX_ACCOUNT_CONFIRMATIONS; attempt += 1) {
    const restore = pendingAnalyticsAccountRestore()
    if (restore) await restore
    if (!isAnalyticsAccountReady()) return null
    const accountKey = getAnalyticsAccountKey()
    const session = await confirmWithBrowserLock().catch(() => null)
    if (accountKey === getAnalyticsAccountKey()) return session && { ...session, accountKey }
    if (blockedDay === kstDay()) return null
  }
  return null
}

/** Single flight per document. Failures affect analytics only, never navigation. */
export function ensureVisitorSession(forceDaily = false): Promise<ConfirmedAnalyticsSession | null> {
  if (!browserEnabled()) return Promise.resolve(null)
  if (inflight) return inflight
  if (blockedDay === kstDay()) return Promise.resolve(null)
  if (
    current
    && current.accountKey === getAnalyticsAccountKey()
    && current.expiresAt > Date.now()
    // 지금 다시 확인할 수 없으면 아직 유효한 같은 계정의 확인을 그대로 쓴다.
    && (!forceDaily || current.mode === 'legacy' || !isAnalyticsAccountReady())
  ) {
    return Promise.resolve(current)
  }
  current = null
  inflight = confirmForCurrentAccount()
    .then(session => {
      current = session
      return session
    })
    .catch(() => null)
    .finally(() => { inflight = null })
  return inflight
}

function isConflict(error: unknown): boolean {
  return typeof error === 'object' && error !== null
    && (error as { response?: { status?: number } }).response?.status === 409
}

/** The server decides whether a 204 represented a new count or a duplicate. */
export async function sendMetric(metricCode: string, rawTargetId?: unknown): Promise<boolean> {
  const code = metricCode.trim()
  if (!code || !browserEnabled() || REPORT_METRICS.has(code)) return false
  const targetId = isPostMetric(code) ? canonicalPostTargetId(rawTargetId) : undefined
  if (isPostMetric(code) ? !targetId : rawTargetId !== undefined) return false

  const session = await ensureVisitorSession()
  if (!session) return false
  try {
    await postMetricEvent(code, session.mode === 'daily' ? targetId : undefined)
    return true
  } catch (error) {
    if (!isConflict(error)) return false
    // Do not invalidate a newer confirmation produced by a concurrent request.
    if (current === session) current = null
    const confirmed = await ensureVisitorSession()
    if (!confirmed) return false
    try {
      await postMetricEvent(code, confirmed.mode === 'daily' ? targetId : undefined)
      return true
    } catch {
      return false
    }
  }
}

/** Preserve synchronous click/navigation handlers; analytics is best effort. */
export function recordMetric(metricCode: string, targetId?: unknown): void {
  void sendMetric(metricCode, targetId)
}
