/**
 * 비밀번호 90일 경과 안내 — 로그인(MFA 완료) 직후 1회만 띄운다. (CMS 동일)
 * 메모리에만 두며, 「나중에 하기」를 누르거나 변경하면 이번 로그인 동안 다시 띄우지 않는다. 로그아웃하면 지운다.
 */

import { create } from 'zustand'

type PasswordExpiredNoticeState = {
  pending: boolean
  /** 로그인 응답 기준. 임시 비밀번호 강제 변경이 필요한 응답이면 띄우지 않는다. */
  markFromLogin: (tokens: { passwordExpired?: boolean | null; passwordChangeRequired?: boolean }) => void
  dismiss: () => void
}

export const usePasswordExpiredNoticeStore = create<PasswordExpiredNoticeState>()(set => ({
  pending: false,
  markFromLogin: tokens => {
    set({ pending: tokens.passwordExpired === true && tokens.passwordChangeRequired !== true })
  },
  dismiss: () => {
    set({ pending: false })
  },
}))
