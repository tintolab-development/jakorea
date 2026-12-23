import { useState, useSyncExternalStore } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { deferPasswordExpiryNotice } from '@/features/auth/password-expired/defer-notice'
import {
  dismissPasswordExpiredNotice,
  getPasswordExpiredNoticePending,
  subscribePasswordExpiredNotice,
} from '@/features/auth/password-expired/notice'
import { SettingsChangePasswordModal } from '@/features/mypage/settings/ui/change-password-modal'
import illustExclamationUrl from '@/shared/assets/illustration/illust-exclamation.svg'
import { getDevAuthLoggedIn } from '@/shared/lib'
import { resolveLoginRedirectTarget } from '@/shared/lib/login-redirect'
import { PFButton, PFText } from '@/shared/ui'
import { authPageCopy, authPageCopyClass } from '@/widgets/layout/auth-page-shell'
import styles from './page.module.css'

const getServerSnapshot = () => false

/**
 * 비밀번호 변경 90일 경과 안내 (Figma 15092:21356) — 이메일 로그인 직후 1회 거치는 화면.
 * - [비밀번호 변경하기]: 비밀번호 변경 모달. 취소하면 이 화면으로 돌아오고, 완료 안내를 확인하면 원래 경로로 간다.
 * - [나중에 하기]: 바로 원래 경로로 가고 연기는 뒤에서 기록한다.
 * 안내 대상이 아니면(새로고침·주소로 직접 진입) 원래 경로로 보낸다.
 */
export function PasswordExpiryNoticePage() {
  const [searchParams] = useSearchParams()
  const [isChangeOpen, setIsChangeOpen] = useState(false)
  const pending = useSyncExternalStore(
    subscribePasswordExpiredNotice,
    getPasswordExpiredNoticePending,
    getServerSnapshot,
  )

  const handleLater = () => {
    void deferPasswordExpiryNotice()
    dismissPasswordExpiredNotice()
  }

  if (!pending) {
    // 이 화면에서 로그아웃했으면 원래 경로(로그인이 필요한 화면일 수 있음) 대신 홈으로 간다
    const nextPath = getDevAuthLoggedIn()
      ? resolveLoginRedirectTarget(searchParams.get('redirect'))
      : '/'
    return <Navigate to={nextPath} replace />
  }

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <div className={styles.illustration}>
          <img src={illustExclamationUrl} alt="" width={70} height={70} />
        </div>
        <PFText
          as="h1"
          typo="hd-md"
          color="black"
          className={authPageCopyClass('title', authPageCopy.titleAfterMedia)}
        >
          비밀번호를 변경한 지
          <br />
          90일이 지났어요.
        </PFText>
        <PFText
          as="p"
          typo="bd-lg-rg"
          color="primary-800"
          className={authPageCopyClass('description', authPageCopy.descriptionTight)}
        >
          개인정보 보호를 위해 비밀번호를 주기적으로 변경해 주세요.
        </PFText>
      </div>

      <div className={styles.actions}>
        <PFButton size="xlarge" width="100%" onClick={() => setIsChangeOpen(true)}>
          비밀번호 변경하기
        </PFButton>
        <PFButton size="xlarge" variant="tertiary" width="100%" onClick={handleLater}>
          나중에 하기
        </PFButton>
      </div>

      <SettingsChangePasswordModal
        open={isChangeOpen}
        onClose={() => setIsChangeOpen(false)}
        onSuccess={dismissPasswordExpiredNotice}
      />
    </section>
  )
}
