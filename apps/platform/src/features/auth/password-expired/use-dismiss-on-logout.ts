import { useEffect } from 'react'
import { DEV_AUTH_CHANGE_EVENT, getDevAuthLoggedIn } from '@/shared/lib'
import { dismissPasswordExpiredNotice } from './notice'

/** 로그아웃(토큰 정리)되면 비밀번호 90일 안내 상태를 지운다 */
export function useDismissPasswordExpiredNoticeOnLogout() {
  useEffect(() => {
    const handleAuthChange = () => {
      if (!getDevAuthLoggedIn()) dismissPasswordExpiredNotice()
    }
    window.addEventListener(DEV_AUTH_CHANGE_EVENT, handleAuthChange)
    return () => window.removeEventListener(DEV_AUTH_CHANGE_EVENT, handleAuthChange)
  }, [])
}
