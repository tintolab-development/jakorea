import { portalAuthPaths } from '@/features/auth/sign-in'
import { axiosClient } from '@/shared/api/axios-instance'

/**
 * POST /api/portal/auth/password/expiry-notice/defer — 비밀번호 90일 안내 「나중에 하기」.
 * 안내일 뿐이라 실패해도 화면에 알리지 않는다(다음 로그인 때 다시 안내).
 */
export async function deferPasswordExpiryNotice(): Promise<void> {
  try {
    await axiosClient.post(portalAuthPaths.passwordExpiryNoticeDefer())
  } catch {
    // 조용히 넘어간다
  }
}
