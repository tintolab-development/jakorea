import { useEffect, useSyncExternalStore } from 'react'
import {
  dismissPasswordExpiredNotice,
  getPasswordExpiredNoticePending,
  subscribePasswordExpiredNotice,
} from '@/features/auth/password-expired/notice'
import { DEV_AUTH_CHANGE_EVENT, getDevAuthLoggedIn } from '@/shared/lib'
import { SettingsChangePasswordModal } from './change-password-modal'

const getServerSnapshot = () => false

/**
 * 비밀번호 변경 90일 경과 — 이메일 로그인 직후 1회 띄우는 「비밀번호 변경」 팝업.
 * 마이페이지 설정의 비밀번호 변경 모달을 그대로 쓰고, 시안대로 오른쪽 위 X를 켠다.
 * X·[취소]·변경 완료로 닫고, 로그아웃(토큰 정리)되면 닫는다.
 */
export function PasswordExpiredNoticeModal() {
  const pending = useSyncExternalStore(
    subscribePasswordExpiredNotice,
    getPasswordExpiredNoticePending,
    getServerSnapshot,
  )

  useEffect(() => {
    const handleAuthChange = () => {
      if (!getDevAuthLoggedIn()) dismissPasswordExpiredNotice()
    }
    window.addEventListener(DEV_AUTH_CHANGE_EVENT, handleAuthChange)
    return () => window.removeEventListener(DEV_AUTH_CHANGE_EVENT, handleAuthChange)
  }, [])

  return (
    <SettingsChangePasswordModal
      open={pending}
      showCloseButton
      onClose={dismissPasswordExpiredNotice}
    />
  )
}
