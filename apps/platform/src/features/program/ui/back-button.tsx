import { Link } from 'react-router-dom'
import { PFChevronButton, PFText } from '@/shared/ui'
import type { PFChevronButtonSize } from '@/shared/ui'
import styles from './back-button.module.css'

type ProgramBackButtonProps = {
  label: string
  onClick?: () => void
  /** 있으면 버튼 대신 라우터 링크로 이동한다 */
  to?: string
  /** 양식 페이지 등 — small 셰브론 + 14/600 라벨 */
  size?: PFChevronButtonSize
}

export function ProgramBackButton({ label, onClick, to, size = 'large' }: ProgramBackButtonProps) {
  const content = (
    <>
      <PFChevronButton size={size} direction="left" decorative className={styles.chevron} />
      <PFText as="span" typo="bd-lg-sb" color="neutral-cool-500" className={styles.label}>
        {label}
      </PFText>
    </>
  )

  if (to) {
    return (
      <Link className={styles.button} to={to} onClick={onClick}>
        {content}
      </Link>
    )
  }

  return (
    <button type="button" className={styles.button} onClick={onClick}>
      {content}
    </button>
  )
}
