/**
 * POST /api/admin/auth/password/expiry-notice/defer — 비밀번호 90일 안내 「나중에 하기」.
 * 본문 없음. 안내일 뿐이라 실패해도 화면에 알리지 않는다(다음 로그인 때 다시 안내).
 */

import { adminAuthPaths } from '@/shared/config/api-paths'
import { axiosInstance } from '@/shared/instance/axios-instance'

export async function deferPasswordExpiryNotice(): Promise<void> {
  try {
    await axiosInstance.post(adminAuthPaths.passwordExpiryNoticeDefer())
  } catch {
    // 조용히 넘어간다
  }
}
