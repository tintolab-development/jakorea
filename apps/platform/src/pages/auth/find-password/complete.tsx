import { clearAdminRegisteredPasswordChangeRequired } from '@/features/auth/admin-registered'
import { clearFindPasswordRecoveryState } from '@/features/auth/find-password'
import illustCheckUrl from '@/shared/assets/illustration/graphic-check-84.png'
import { PFButton, PFText } from '@/shared/ui'
import styles from './complete.module.css'
import { authPageCopyClass } from '@/widgets/layout/auth-page-shell'
import { useNavigate } from 'react-router-dom'

export function FindPasswordCompletePage() {
  const navigate = useNavigate()
  const handleGoLogin = () => {
    clearFindPasswordRecoveryState()
    clearAdminRegisteredPasswordChangeRequired()
    navigate('/auth/sign-in')
  }

  return (
    <section>
      <div className={styles.intro}>
        <img className={styles.illustration} src={illustCheckUrl} alt="" aria-hidden="true" />
        <PFText as="h1" typo="hd-md" color="black" className={authPageCopyClass('title')}>
          비밀번호 변경이 완료되었어요.
        </PFText>
        <PFText
          as="p"
          typo="bd-lg-rg"
          color="primary-800"
          className={authPageCopyClass('description')}
        >
          변경된 비밀번호로 다시 로그인해 주세요.
        </PFText>
      </div>

      <div className={styles.actions}>
        <PFButton size="xlarge" width="100%" onClick={handleGoLogin}>
          로그인하기
        </PFButton>
      </div>
    </section>
  )
}
