import { useState } from 'react'
import {
  INSTRUCTOR_CALENDAR_LEGEND_ITEMS,
  MediaListRow,
  PFAccordionList,
  PFAdjacentNav,
  PFAttachedFileList,
  PFButton,
  PFCalendar,
  PFDescriptionList,
  PFStateBadge,
  PFText,
  type PFAccordionListItem,
  type PFAttachedFileListItem,
  type PFCalendarEvent,
} from '@/shared/ui'
import styles from './page.module.css'

const DESIGN_SYSTEM_PATH = '/design-system'

const accordionItems: PFAccordionListItem[] = [
  {
    id: 'faq-1',
    categoryLabel: '회원',
    title: '회원가입은 어떻게 하나요?',
    question: '회원가입은 어떻게 하나요?',
    answer: '상단의 회원가입 버튼을 눌러 본인인증 후 가입할 수 있습니다.',
  },
  {
    id: 'faq-2',
    categoryLabel: '프로그램',
    title: '프로그램 신청은 어디에서 확인하나요?',
    question: '프로그램 신청은 어디에서 확인하나요?',
    answer: '마이페이지의 신청 내역에서 확인할 수 있습니다.',
  },
]

const initialAttachedFiles: PFAttachedFileListItem[] = [
  { id: 'file-1', name: '활동 계획서.pdf' },
  { id: 'file-2', name: '참가자 명단.xlsx' },
  { id: 'file-3', name: '현장 사진_아주_긴_파일명_말줄임_테스트.jpg' },
]

/** 이번 달 기준 예시 일정 — 언제 열어도 달력에 보이게 한다. */
function buildCalendarEvents(): PFCalendarEvent[] {
  const today = new Date()
  const dayOfMonth = (day: number) => new Date(today.getFullYear(), today.getMonth(), day)

  return [
    {
      id: 'event-1',
      programName: '경제교육 프로그램',
      title: '1회차 교육',
      time: '09:00~12:00',
      type: 'education',
      startDate: dayOfMonth(5),
      endDate: dayOfMonth(7),
    },
    {
      id: 'event-2',
      programName: '경제교육 프로그램',
      title: '과제 제출 마감',
      time: '종일',
      type: 'assignment',
      startDate: dayOfMonth(12),
      endDate: dayOfMonth(12),
    },
    {
      id: 'event-3',
      programName: '진로교육 프로그램',
      title: '만족도조사',
      time: '종일',
      type: 'satisfaction',
      startDate: dayOfMonth(12),
      endDate: dayOfMonth(14),
    },
    {
      id: 'event-4',
      programName: '진로교육 프로그램',
      title: '설문조사',
      time: '종일',
      type: 'survey',
      startDate: dayOfMonth(20),
      endDate: dayOfMonth(20),
    },
    {
      id: 'event-5',
      programName: '진로교육 프로그램',
      title: '영수증 신청 마감',
      time: '종일',
      type: 'receipt',
      startDate: dayOfMonth(25),
      endDate: dayOfMonth(25),
    },
  ]
}

/** 이전·다음 글 · 아코디언 목록 */
export function ContentNavigationSections() {
  const [expandedId, setExpandedId] = useState<string | null>('faq-1')

  return (
    <>
      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFAdjacentNav
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          상세 화면 하단 이전·다음 글 이동. 없는 쪽은 <code>null</code>을 넘깁니다.
        </PFText>
        <div className={styles.stack}>
          <PFAdjacentNav
            previous={{ title: '이전 글 제목입니다', to: DESIGN_SYSTEM_PATH }}
            next={{ title: '다음 글 제목입니다', to: DESIGN_SYSTEM_PATH }}
          />
          <PFAdjacentNav
            previous={null}
            next={{ title: '이전 글이 없는 경우', to: DESIGN_SYSTEM_PATH }}
          />
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFAccordionList
        </PFText>
        <div className={styles.stack}>
          <PFAccordionList
            items={accordionItems}
            expandedId={expandedId}
            onExpandedChange={setExpandedId}
          />
          <div className={styles.usageCard}>
            <PFText as="div" typo="bd-sm-sb" color="black">
              hideCategoryBadge
            </PFText>
            <PFAccordionList items={accordionItems} hideCategoryBadge />
          </div>
          <div className={styles.usageCard}>
            <PFText as="div" typo="bd-sm-sb" color="black">
              빈 목록
            </PFText>
            <PFAccordionList items={[]} />
          </div>
        </div>
      </div>
    </>
  )
}

/** 미디어 행 · 안내 목록 · 첨부 파일 목록 · 캘린더 */
export function ContentListSections() {
  const [attachedFiles, setAttachedFiles] = useState(initialAttachedFiles)
  const [calendarEvents] = useState(buildCalendarEvents)
  const [selectedDate, setSelectedDate] = useState(() => new Date())

  return (
    <>
      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          MediaListRow
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          썸네일 + 본문 + 우측 영역으로 된 목록 행. 썸네일이 없으면 로고 자리표시가 나옵니다.
        </PFText>
        <div className={styles.stack}>
          <MediaListRow
            interactive
            onClick={() => undefined}
            content={
              <>
                <PFText as="div" typo="bd-lg-sb" color="black">
                  프로그램명
                </PFText>
                <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
                  2026.03.02 ~ 2026.06.30
                </PFText>
              </>
            }
            aside={<PFStateBadge tone="progress">진행중</PFStateBadge>}
          />
          <MediaListRow
            muted
            content={
              <>
                <PFText as="div" typo="bd-lg-sb" color="black">
                  종료된 프로그램 (muted)
                </PFText>
                <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
                  2025.09.01 ~ 2025.12.31
                </PFText>
              </>
            }
            aside={<PFStateBadge tone="disabled">종료</PFStateBadge>}
          />
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFDescriptionList
        </PFText>
        <PFDescriptionList
          aria-label="첨부 안내"
          items={[
            '파일은 최대 5개까지 첨부할 수 있습니다.',
            '첨부파일명에 특수문자 포함된 경우, 등록 시 오류가 발생할 수 있습니다.',
          ]}
        />
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFAttachedFileList
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          <code>onRemove</code>가 있으면 행마다 삭제 버튼이 붙습니다. 파일이 없으면 아무것도 그리지
          않습니다.
        </PFText>
        <div className={styles.stack}>
          <div className={styles.usageCard}>
            <PFText as="div" typo="bd-sm-sb" color="black">
              삭제 가능
            </PFText>
            <PFAttachedFileList
              files={attachedFiles}
              onRemove={id => setAttachedFiles(files => files.filter(file => file.id !== id))}
            />
            <div className={styles.buttonList}>
              <PFButton
                size="small"
                variant="tertiary"
                onClick={() => setAttachedFiles(initialAttachedFiles)}
              >
                목록 되돌리기
              </PFButton>
            </div>
          </div>
          <div className={styles.usageCard}>
            <PFText as="div" typo="bd-sm-sb" color="black">
              읽기 전용
            </PFText>
            <PFAttachedFileList files={initialAttachedFiles} />
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFCalendar
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          나의 홈 일정 달력. 범례 기본값은 일반 회원용이고, 강사 홈은{' '}
          <code>INSTRUCTOR_CALENDAR_LEGEND_ITEMS</code>를 넘깁니다.
        </PFText>
        <div className={styles.stack}>
          <div className={styles.usageCard}>
            <PFText as="div" typo="bd-sm-sb" color="black">
              일반 회원 범례 (기본)
            </PFText>
            <PFCalendar value={selectedDate} onChange={setSelectedDate} events={calendarEvents} />
          </div>
          <div className={styles.usageCard}>
            <PFText as="div" typo="bd-sm-sb" color="black">
              강사 범례
            </PFText>
            <PFCalendar events={calendarEvents} legendItems={INSTRUCTOR_CALENDAR_LEGEND_ITEMS} />
          </div>
          <div className={styles.usageCard}>
            <PFText as="div" typo="bd-sm-sb" color="black">
              showLegend=false
            </PFText>
            <PFCalendar showLegend={false} />
          </div>
        </div>
      </div>
    </>
  )
}
