import { Link } from 'react-router-dom'
import { PFChevronButton } from '../pf-chevron-button'
import { PFText } from '../pf-text'
import styles from './pf-adjacent-nav.module.css'

export type PFAdjacentNavItem = {
  title: string
  to: string
}

export type PFAdjacentNavProps = {
  previous: PFAdjacentNavItem | null
  next: PFAdjacentNavItem | null
  /** 상세 → 목록 복귀 경로 등 이동 시 함께 넘길 location state */
  linkState?: unknown
}

type AdjacentLinkProps = {
  item: PFAdjacentNavItem
  direction: 'previous' | 'next'
  linkState?: unknown
}

function AdjacentLink({ item, direction, linkState }: AdjacentLinkProps) {
  const isNext = direction === 'next'

  return (
    <Link
      className={[styles.link, isNext ? styles.linkNext : ''].filter(Boolean).join(' ')}
      to={item.to}
      state={linkState}
      replace
      data-pf-chevron-hover=""
    >
      {isNext ? null : <PFChevronButton direction="left" decorative className={styles.chevron} />}
      <span className={[styles.copy, isNext ? styles.copyNext : ''].filter(Boolean).join(' ')}>
        <PFText as="span" typo="bd-lg-sb" color="black" className={styles.label}>
          {isNext ? '다음글' : '이전글'}
        </PFText>
        <PFText
          as="span"
          typo="bd-md-md"
          color="neutral-cool-700"
          className={styles.title}
          title={item.title}
        >
          {item.title}
        </PFText>
      </span>
      {isNext ? <PFChevronButton direction="right" decorative className={styles.chevron} /> : null}
    </Link>
  )
}

/**
 * 상세 화면 하단 이전글·다음글 (Figma `page_btn`) — 공지사항·채용공고·임팩트 스토리·성과 공용.
 * 방문 기록을 바꿔치기(replace)해서, 상단 「이전으로」(뒤로 가기)가 거쳐 온 글이 아니라 상세에 들어오기 전 화면(목록)으로 간다.
 */
export function PFAdjacentNav({ previous, next, linkState }: PFAdjacentNavProps) {
  if (!previous && !next) return null

  return (
    <nav className={styles.nav} aria-label="이전글 다음글">
      {previous ? (
        <AdjacentLink item={previous} direction="previous" linkState={linkState} />
      ) : (
        <span className={styles.placeholder} aria-hidden="true" />
      )}
      {next ? (
        <AdjacentLink item={next} direction="next" linkState={linkState} />
      ) : (
        <span className={styles.placeholder} aria-hidden="true" />
      )}
    </nav>
  )
}
