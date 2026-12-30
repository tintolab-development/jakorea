import { useState } from 'react'
import {
  PFButton,
  PFCircleAddButton,
  PFFloatingAction,
  PFItemDeleteButton,
  PFOptionList,
  PFText,
  PFTimeInput,
  SchoolTeacherEmploymentStatusBadge,
} from '@/shared/ui'
import styles from './page.module.css'

const optionListOptions = [
  { value: 'edit', label: '수정하기' },
  { value: 'delete', label: '삭제하기' },
  { value: 'report', label: '신고하기', disabled: true },
]

const employmentStatuses = ['ACTIVE', 'ON_LEAVE', 'TRANSFERRED', 'WITHDRAWN'] as const

/** 항목 추가·삭제 버튼 · 고정 행동 버튼 */
export function ActionButtonSections() {
  const [isFloatingActionVisible, setIsFloatingActionVisible] = useState(false)

  return (
    <>
      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFCircleAddButton · PFItemDeleteButton
        </PFText>
        <div className={styles.buttonStack}>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              add
            </PFText>
            <div className={styles.buttonList}>
              <PFCircleAddButton />
              <PFCircleAddButton disabled />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              delete
            </PFText>
            <div className={styles.buttonList}>
              <PFItemDeleteButton aria-label="항목 삭제" />
              <PFItemDeleteButton aria-label="항목 삭제" disabled />
            </div>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFFloatingAction
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          화면 하단에 고정되는 주요 행동 버튼. 모바일은 하단 전체 폭, PC는 우측 하단입니다. 화면을
          가리므로 버튼으로 켜고 끕니다.
        </PFText>
        <div className={styles.buttonList}>
          <PFButton
            variant="secondary"
            onClick={() => setIsFloatingActionVisible(visible => !visible)}
          >
            {isFloatingActionVisible ? '숨기기' : '표시하기'}
          </PFButton>
        </div>
        {isFloatingActionVisible ? (
          <PFFloatingAction onClick={() => setIsFloatingActionVisible(false)}>
            신청하기
          </PFFloatingAction>
        ) : null}
      </div>
    </>
  )
}

/** 교사 재직 현황 배지 */
export function EmploymentBadgeSection() {
  return (
    <div className={styles.section}>
      <PFText as="div" typo="hl-sm" color="black">
        SchoolTeacherEmploymentStatusBadge
      </PFText>
      <div className={styles.buttonList}>
        {employmentStatuses.map(status => (
          <SchoolTeacherEmploymentStatusBadge key={status} status={status} />
        ))}
      </div>
    </div>
  )
}

/** 시간 입력 · 옵션 목록 */
export function PickerSections() {
  const [timeValue, setTimeValue] = useState('')
  const [steppedTimeValue, setSteppedTimeValue] = useState('09:30')
  const [selectedOption, setSelectedOption] = useState('edit')

  return (
    <>
      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFTimeInput
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          값은 <code>HH:mm</code>. <code>hourMin</code> · <code>hourMax</code> ·{' '}
          <code>minuteStep</code>으로 선택 범위를 줄입니다.
        </PFText>
        <div className={styles.buttonStack}>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              default
            </PFText>
            <div className={styles.buttonList}>
              <PFTimeInput value={timeValue} onValueChange={setTimeValue} aria-label="시간" />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              9~18시 · 30분
            </PFText>
            <div className={styles.buttonList}>
              <PFTimeInput
                value={steppedTimeValue}
                onValueChange={setSteppedTimeValue}
                hourMin={9}
                hourMax={18}
                minuteStep={30}
                aria-label="시간 (30분 단위)"
              />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              state
            </PFText>
            <div className={styles.buttonList}>
              <PFTimeInput value="10:00" disabled aria-label="시간 (비활성)" />
              <PFTimeInput value="10:00" error aria-label="시간 (오류)" />
            </div>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFOptionList
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          셀렉트·더보기 메뉴가 함께 쓰는 옵션 목록. 위치는 호출부가 정합니다.
        </PFText>
        <div className={styles.buttonStack}>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              listbox
            </PFText>
            <div className={styles.buttonList}>
              <PFOptionList
                aria-label="옵션 목록"
                options={optionListOptions}
                selectedValue={selectedOption}
                onSelect={setSelectedOption}
              />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              menu
            </PFText>
            <div className={styles.buttonList}>
              <PFOptionList
                role="menu"
                aria-label="더보기 메뉴"
                options={optionListOptions}
                onSelect={setSelectedOption}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
