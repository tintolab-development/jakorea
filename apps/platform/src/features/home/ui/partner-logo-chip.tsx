import { useState } from 'react'
import jaLogoGrayCompactUrl from '@/shared/assets/brand/ja-logo-gray-compact.svg'
import type { HomePartnerLogo } from '../lib/home-fallback-content'
import styles from './partner-marquee-section.module.css'

/**
 * 홈·기업후원 후원사 로고 칩.
 * 로고가 없거나 불러오지 못하면 프로그램 썸네일 없음과 같은 결로
 * 회색 바탕 + 테두리 + JA 회색 로고(기본 로고 카드)를 보여 준다.
 */
export function PartnerLogoChip({ logo }: { logo: HomePartnerLogo }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const logoUrl = logo.logoUrl && logo.logoUrl !== failedUrl ? logo.logoUrl : undefined

  if (!logoUrl) {
    return (
      <li className={`${styles.logoChip} ${styles['logo-chip-placeholder']}`}>
        <img
          className={styles['logo-placeholder-image']}
          src={jaLogoGrayCompactUrl}
          alt={logo.name}
        />
      </li>
    )
  }

  return (
    <li className={styles.logoChip}>
      <img
        className={styles.logoImage}
        src={logoUrl}
        alt={logo.name}
        onError={() => setFailedUrl(logoUrl)}
      />
    </li>
  )
}
