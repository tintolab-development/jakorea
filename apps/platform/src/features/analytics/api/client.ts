import type { InternalAxiosRequestConfig } from 'axios'
import { axiosClient } from '@/shared/api/axios-instance'
import type { VisitorSessionResponse } from './types'

type SkipAuthConfig = InternalAxiosRequestConfig & {
  skipAuth?: boolean
  skipRefresh?: boolean
}

function unwrapEnvelope<T>(payload: unknown): T {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>
    if (record.success === true && 'data' in record) {
      return unwrapEnvelope<T>(record.data)
    }
  }
  return payload as T
}

const SKIP_AUTH: SkipAuthConfig = {
  timeout: 8_000,
  withCredentials: true,
  skipAuth: true,
  skipRefresh: true,
} as SkipAuthConfig

/** 방문 확인만 로그인 상태면 Bearer를 보낸다. 401이어도 refresh하지 않는다. */
const SESSION_CONFIG: SkipAuthConfig = {
  timeout: 8_000,
  withCredentials: true,
  skipRefresh: true,
} as SkipAuthConfig

/** POST /api/public/analytics/sessions — 쿠키 `ja_homepage_session`·`ja_homepage_principal`(계정 구분) */
export async function postVisitorSession(): Promise<VisitorSessionResponse> {
  const { data } = await axiosClient.post<unknown>(
    '/api/public/analytics/sessions',
    undefined,
    SESSION_CONFIG,
  )
  return unwrapEnvelope<VisitorSessionResponse>(data)
}

/** POST /api/public/analytics/events */
export async function postMetricEvent(metricCode: string, targetId?: string): Promise<void> {
  await axiosClient.post(
    '/api/public/analytics/events',
    targetId === undefined ? { metricCode } : { metricCode, targetId },
    SKIP_AUTH,
  )
}
