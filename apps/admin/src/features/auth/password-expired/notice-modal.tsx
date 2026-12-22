/**
 * 비밀번호 90일 경과 안내 — 내 정보의 「비밀번호 변경」 모달을 그대로 띄운다. (CMS 동일)
 * [취소]·X·변경 완료 모두 이번 로그인 동안 다시 띄우지 않는다.
 */

import { usePasswordExpiredNoticeStore } from '@/features/auth/password-expired/notice-store'
import { ProfilePasswordChangeModal } from '@/features/auth/ui/profile-password-change-modal'

export function PasswordExpiredNoticeModal() {
  const pending = usePasswordExpiredNoticeStore(state => state.pending)
  const dismiss = usePasswordExpiredNoticeStore(state => state.dismiss)

  return <ProfilePasswordChangeModal open={pending} onCancel={dismiss} onSuccess={dismiss} />
}
