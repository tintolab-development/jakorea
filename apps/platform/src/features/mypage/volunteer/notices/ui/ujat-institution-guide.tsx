import { useEffect, useId, useRef, useState } from 'react'
import chevronDownUrl from '@/shared/assets/icons/chevron-down-black.svg'
import chevronDownGrayUrl from '@/shared/assets/icons/r-chevron-down-gray-22.svg'
import { PFOptionList, PFText } from '@/shared/ui'
import { UjatInstitutionGuideTable } from '@/features/mypage/education/applications/ui/ujat-institution-guide-table'
import type { UjatVolunteerInstitutionGuide as UjatVolunteerInstitutionGuideItem } from '../api/ujat-institution-guides'
import styles from './institution-guide.module.css'

type UjatVolunteerInstitutionGuideProps = {
  /** 패널이 조회한 배정 기관 목록 — 조회 실패면 null(필드를 그리지 않음) */
  guides: readonly UjatVolunteerInstitutionGuideItem[] | null
}

/**
 * UJAT 봉사자 상세 안내사항 — 배정 기관 선택 + 기관이 작성한 안내 표.
 * Figma 07-1 / UJAT 봉사 상세 / 03. 안내사항_진행중 (14019:99022 선택 · 14019:99060 표).
 * 표 항목은 UJAT 기관 안내 양식 라벨(검색 기기·대기 장소·잔여교재 배출 장소·기타·간식)을 쓴다.
 */
export function UjatVolunteerInstitutionGuide({ guides: guidesProp }: UjatVolunteerInstitutionGuideProps) {
  const guides = guidesProp ?? []
  const [selectedKey, setSelectedKey] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!isOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (wrapRef.current?.contains(target)) return
      setIsOpen(false)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }

    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  if (guides.length === 0) {
    // 조회 실패면 필드를 그리지 않는다. 성공했는데 0곳이면 비활성 필드(Figma 14791:50226)
    if (guidesProp === null) return null
    return (
      <section className={styles.root} aria-label="기관 안내사항">
        <button type="button" className={styles.trigger} aria-label="배정된 기관 선택" disabled>
          <span className={styles.triggerCopy}>
            <PFText as="span" typo="bd-md-rg" color="neutral-warm-500" className={styles.emptyText}>
              배정된 기관이 없습니다.
            </PFText>
          </span>
          <img className={styles.chevron} src={chevronDownGrayUrl} alt="" aria-hidden="true" />
        </button>
      </section>
    )
  }

  // 고른 기관이 목록에 없으면(최초·재조회 후) 첫 기관을 보여 준다
  const selected = guides.find(guide => guide.key === selectedKey) ?? guides[0]
  const options = guides.map(guide => ({ value: guide.key, label: guide.institutionName }))

  return (
    <section className={styles.root} aria-label="기관 안내사항">
      <div className={styles.selectWrap} ref={wrapRef}>
        <button
          type="button"
          className={styles.trigger}
          aria-label="배정된 기관 선택"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? menuId : undefined}
          onClick={() => setIsOpen(open => !open)}
        >
          <span className={styles.triggerCopy}>
            <PFText as="span" typo="hl-lg" color="black" className={styles.schoolName}>
              {selected.institutionName}
            </PFText>
            <PFText as="span" typo="bd-md-rg" color="neutral-cool-500" className={styles.hint}>
              배정된 기관을 선택해 이용안내를 확인해 주세요.
            </PFText>
          </span>
          <img className={styles.chevron} src={chevronDownUrl} alt="" aria-hidden="true" />
        </button>
        {isOpen ? (
          <PFOptionList
            id={menuId}
            className={styles.menu}
            options={options}
            selectedValue={selected.key}
            onSelect={value => {
              setSelectedKey(value)
              setIsOpen(false)
            }}
          />
        ) : null}
      </div>

      <UjatInstitutionGuideTable values={selected.values} />
    </section>
  )
}
