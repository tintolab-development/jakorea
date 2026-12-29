import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { PFTabs, type PFTabItem } from '@/shared/ui'
import styles from './program-sticky-tabs.module.css'

type ProgramStickyTabsProps = {
  items: PFTabItem[]
  value: string
  onChange: (key: string) => void
  ariaLabel?: string
}

/**
 * 교육 소개 프로그램 탭 — 스크롤하면 화면 위에 고정된다.
 * 고정된 동안에만 본문과 겹치지 않도록 반투명 배경을 깐다 (Figma 15071:7191).
 */
export function ProgramStickyTabs({
  items,
  value,
  onChange,
  ariaLabel = '프로그램 유형',
}: ProgramStickyTabsProps) {
  const sentinelRef = useRef<HTMLDivElement>(null)
  const [isStuck, setIsStuck] = useState(false)

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return

    // 탭 바로 위의 기준선이 화면 위로 넘어가면 탭이 고정된 상태다.
    const observer = new IntersectionObserver(([entry]) => {
      setIsStuck(!entry.isIntersecting && entry.boundingClientRect.top < 0)
    })

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [])

  const rootStyle = { '--program-tab-count': items.length } as CSSProperties
  const rootClassName = [styles.root, isStuck ? styles.stuck : undefined].filter(Boolean).join(' ')

  return (
    <>
      <div ref={sentinelRef} className={styles.sentinel} aria-hidden="true" />
      <div className={rootClassName} style={rootStyle}>
        <div className={styles.scroller}>
          <PFTabs
            items={items}
            value={value}
            onChange={onChange}
            variant="category"
            equalWidth
            className={styles['program-tabs']}
            ariaLabel={ariaLabel}
          />
        </div>
      </div>
    </>
  )
}
