/**
 * 비밀번호 90일 경과 안내 — 로그인(MFA 완료) 직후 본 화면 대신 띄우는 전체 화면 (Figma CMS 17794:2407). (CMS 동일)
 * - [비밀번호 변경하기]: 내 정보의 「비밀번호 변경」 모달. 취소하면 이 화면으로 돌아오고, 성공하면 본 화면으로 간다.
 * - [나중에 하기]: 바로 본 화면으로 가고 연기는 뒤에서 기록한다. 실패하면 다음 로그인 때 다시 안내된다.
 */

import { useState } from 'react'
import { deferPasswordExpiryNotice } from '@/features/auth/password-expired/defer-notice'
import { usePasswordExpiredNoticeStore } from '@/features/auth/password-expired/notice-store'
import { ProfilePasswordChangeModal } from '@/features/auth/ui/profile-password-change-modal'
import illustExclamationUrl from '@/shared/assets/illustration/illust-exclamation.svg'
import { CmsButton } from '@/shared/ui'
import './notice-screen.css'

export function PasswordExpiredNoticeScreen() {
  const dismiss = usePasswordExpiredNoticeStore(state => state.dismiss)
  const [changeOpen, setChangeOpen] = useState(false)

  const handleLater = () => {
    void deferPasswordExpiryNotice()
    dismiss()
  }

  return (
    <div className="password-expired-notice">
      <div className="password-expired-notice__card">
        <div className="password-expired-notice__header">
          <span className="password-expired-notice__icon">
            <img src={illustExclamationUrl} alt="" width={70} height={70} />
          </span>
          <div className="password-expired-notice__copy">
            <h1 className="password-expired-notice__title">
              비밀번호를 변경한 지
              <br />
              90일이 지났습니다.
            </h1>
            <p className="password-expired-notice__description">
              개인정보 보호를 위해 비밀번호를 주기적으로 변경해 주세요.
            </p>
          </div>
        </div>
        <div className="password-expired-notice__actions">
          <CmsButton variant="primary" size="h52" onClick={() => setChangeOpen(true)}>
            비밀번호 변경하기
          </CmsButton>
          <CmsButton variant="default" size="h52" onClick={handleLater}>
            나중에 하기
          </CmsButton>
        </div>
      </div>
      <ProfilePasswordChangeModal
        open={changeOpen}
        onCancel={() => setChangeOpen(false)}
        onSuccess={dismiss}
      />
    </div>
  )
}
