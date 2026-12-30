import { useEffect, useState } from 'react'
import {
  buildRequiredMissingAlertCopy,
  type RequiredMissingAlertCopy,
} from '@/shared/lib/required-missing-alert'
import {
  PFAlertModal,
  PFButton,
  PFEmptyState,
  PFLoadingSpinner,
  PFRequiredFieldsIncompleteDescription,
  PFRequiredMissingAlert,
  PFText,
  PublicContentPageLoading,
  PublicContentPageStatus,
  SkeletonBlock,
} from '@/shared/ui'
import styles from './page.module.css'

/** 화면 전체를 덮는 데모는 잠깐만 보여 주고 스스로 닫는다. */
const TIMED_DEMO_MS = 2000

type TimedDemo = 'blocking' | 'page-loading' | 'page-status'

/** 로딩 · 스켈레톤 · 빈 상태 · 공개 콘텐츠 상태 · 필수 누락 안내 */
export function FeedbackSections() {
  const [timedDemo, setTimedDemo] = useState<TimedDemo | null>(null)
  const [requiredMissingCopy, setRequiredMissingCopy] = useState<RequiredMissingAlertCopy | null>(
    null
  )
  const [isRequiredIncompleteOpen, setIsRequiredIncompleteOpen] = useState(false)

  useEffect(() => {
    if (timedDemo == null) return undefined
    const timer = window.setTimeout(() => setTimedDemo(null), TIMED_DEMO_MS)
    return () => window.clearTimeout(timer)
  }, [timedDemo])

  return (
    <>
      <div className={styles.section} id="feedback">
        <PFText as="div" typo="hl-sm" color="black">
          PFLoadingSpinner
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          기본은 제자리 표시. <code>centered</code>는 본문(<code>data-pf-main</code>) 중앙,{' '}
          <code>blocking</code>은 화면 전체를 덮고 클릭을 막습니다.
        </PFText>
        <div className={styles.buttonStack}>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              default
            </PFText>
            <div className={styles.buttonList}>
              <PFLoadingSpinner />
            </div>
          </div>
          <div className={styles.buttonRow}>
            <PFText as="span" typo="label-md" color="neutral-cool-500">
              blocking
            </PFText>
            <div className={styles.buttonList}>
              <PFButton
                variant="secondary"
                disabled={timedDemo != null}
                onClick={() => setTimedDemo('blocking')}
              >
                2초간 표시
              </PFButton>
            </div>
          </div>
        </div>
        {timedDemo === 'blocking' ? <PFLoadingSpinner blocking label="처리 중" /> : null}
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          SkeletonBlock
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          크기·모서리는 호출부 <code>className</code>으로 정합니다.
        </PFText>
        <div className={styles.skeletonDemo}>
          <SkeletonBlock className={styles.skeletonThumb} />
          <div className={styles.skeletonLines}>
            <SkeletonBlock className={styles.skeletonLineShort} />
            <SkeletonBlock className={styles.skeletonLine} />
            <SkeletonBlock className={styles.skeletonLine} />
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFEmptyState
        </PFText>
        <div className={styles.stack}>
          <div className={styles.usageCard}>
            <PFText as="div" typo="bd-sm-sb" color="black">
              variant=&quot;page&quot; (기본)
            </PFText>
            <PFEmptyState
              title="신청한 프로그램이 없어요."
              description="프로그램을 신청하면 이곳에서 확인할 수 있어요."
            />
          </div>
          <div className={styles.usageCard}>
            <PFText as="div" typo="bd-sm-sb" color="black">
              variant=&quot;inline&quot;
            </PFText>
            <PFEmptyState
              variant="inline"
              title="예정된 일정이 없어요."
              description="일정이 생기면 이곳에 표시돼요."
            />
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PublicContentPageLoading · PublicContentPageStatus
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          공개 콘텐츠 화면의 로딩·빈 결과·오류 자리. <code>viewport</code>(기본)와 로딩은 첫 화면
          높이를 채우므로 버튼으로 잠깐만 보여 줍니다.
        </PFText>
        <div className={styles.stack}>
          <div className={styles.usageCard}>
            <PFText as="div" typo="bd-sm-sb" color="black">
              layout=&quot;inline&quot;
            </PFText>
            <PublicContentPageStatus layout="inline">
              <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
                등록된 콘텐츠가 없습니다.
              </PFText>
            </PublicContentPageStatus>
          </div>
          <div className={styles.usageCard}>
            <PFText as="div" typo="bd-sm-sb" color="black">
              layout=&quot;list&quot;
            </PFText>
            <PublicContentPageStatus layout="list">
              <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
                검색 결과가 없습니다.
              </PFText>
            </PublicContentPageStatus>
          </div>
          <div className={styles.buttonList}>
            <PFButton
              variant="secondary"
              disabled={timedDemo != null}
              onClick={() => setTimedDemo('page-loading')}
            >
              PublicContentPageLoading 2초간 표시
            </PFButton>
            <PFButton
              variant="secondary"
              disabled={timedDemo != null}
              onClick={() => setTimedDemo('page-status')}
            >
              layout=&quot;viewport&quot; 2초간 표시
            </PFButton>
          </div>
          {timedDemo === 'page-loading' ? (
            <PublicContentPageLoading label="콘텐츠를 불러오는 중" />
          ) : null}
          {timedDemo === 'page-status' ? (
            <PublicContentPageStatus>
              <PFText as="p" typo="bd-md-rg" color="neutral-cool-600">
                콘텐츠를 불러오지 못했습니다.
              </PFText>
            </PublicContentPageStatus>
          ) : null}
        </div>
      </div>

      <div className={styles.section}>
        <PFText as="div" typo="hl-sm" color="black">
          PFRequiredMissingAlert · PFRequiredFieldsIncompleteDescription
        </PFText>
        <PFText as="p" typo="bd-sm-rg" color="neutral-cool-600">
          필수 입력 누락 안내. 문구는 <code>buildRequiredMissingAlertCopy</code>가 만들며, 누락 1개는
          설명 한 줄, 여러 개는 목록 상자로 보여 줍니다.
        </PFText>
        <div className={styles.modalStack}>
          <PFButton
            variant="secondary"
            onClick={() =>
              setRequiredMissingCopy(
                buildRequiredMissingAlertCopy({ kind: 'field', labels: ['휴대폰 번호'] })
              )
            }
          >
            입력 항목 1개
          </PFButton>
          <PFButton
            variant="secondary"
            onClick={() =>
              setRequiredMissingCopy(
                buildRequiredMissingAlertCopy({
                  kind: 'field',
                  labels: ['휴대폰 번호', '이메일', '자택 주소지'],
                })
              )
            }
          >
            입력 항목 여러 개
          </PFButton>
          <PFButton
            variant="secondary"
            onClick={() =>
              setRequiredMissingCopy(
                buildRequiredMissingAlertCopy({
                  kind: 'question',
                  labels: ['교육 내용은 만족스러웠나요?', '강사의 설명은 이해하기 쉬웠나요?'],
                })
              )
            }
          >
            설문 문항 여러 개
          </PFButton>
          <PFButton variant="tertiary" onClick={() => setIsRequiredIncompleteOpen(true)}>
            별표 안내 설명
          </PFButton>
        </div>
      </div>

      <PFRequiredMissingAlert
        copy={requiredMissingCopy}
        onConfirm={() => setRequiredMissingCopy(null)}
      />

      <PFAlertModal
        open={isRequiredIncompleteOpen}
        title="입력하지 않은 필수 항목이 있어요."
        description={<PFRequiredFieldsIncompleteDescription />}
        onConfirm={() => setIsRequiredIncompleteOpen(false)}
      />
    </>
  )
}
