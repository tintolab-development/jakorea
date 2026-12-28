import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { isAxiosError } from 'axios'
import { resolveConsentStatusDisplayLabel } from '@jakorea/domain/shared/required-consent-alert'
import { useQueryClient } from '@tanstack/react-query'
import { TermsViewModal } from '@/features/auth'
import { platformQueryKeys } from '@/shared/api/query-keys'
import { PLATFORM_ALERT_COPY, type PlatformAlertCopy } from '@/shared/lib/platform-alert-copy'
import {
  buildRequestFailedAlertCopy,
  resolvePlatformErrorAlert,
} from '@/shared/lib/platform-error-alert'
import {
  PFAlertModal,
  PFButton,
  PFLoadingSpinner,
  PFStateBadge,
  PFText,
  PFToggle,
} from '@/shared/ui'
import {
  fetchPortalConsent,
  fetchPortalConsents,
  putPortalMarketingConsent,
  withdrawPortalConsentByType,
  withdrawPortalConsentDocument,
  type PortalConsentMutationResponse,
} from '../api/consents'
import { useSettingsConsents } from '../hooks/use-settings-consents'
import { useSettingsView } from '../hooks/use-settings-view'
import type { SettingsConsentItem, SettingsConsentItemId } from '../lib/consent-catalog'
import {
  APPLY_GATE_REQUIRED_CONSENTS_PARAM,
  ensureApplyGateRequiredDocumentConsentItems,
  filterListedDocumentConsentItems,
  parseApplyGateRequiredConsentItemIds,
  sortDocumentConsentItemsForDisplay,
  settingsConsentWritePathWithRequired,
} from '../lib/consent-visibility'
import {
  canWithdrawConsent,
  CONSENT_WITHDRAW_ACTIVE_PROGRAM_COPY,
  CONSENT_WITHDRAW_CONFLICT_MESSAGE,
  CONSENT_WITHDRAW_FAILED_MESSAGE,
  logConsentWithdrawBackendRegression,
  parseConsentWithdrawError,
  resolveConsentWithdrawTarget,
} from '../lib/consent-withdraw'
import {
  buildConsentItemsFromSummaries,
  formatConsentAgreedAt,
  SETTINGS_CONSENT_TYPE_BY_ID,
} from '../lib/map-consents'
import {
  isSettingsDocumentConsentItemId,
  settingsConsentItemIdToWriteKey,
} from '../lib/settings-consent-key'
import {
  CrimeConsentDownloadError,
  downloadAdminRegisteredCrimeConsent,
  downloadSubmittedCrimeConsent,
} from '../lib/download-submitted-crime-consent'
import { resolveConsentDocumentSource } from '../lib/consent-document-source'
import { CRIME_CONSENT_MESSAGES } from '../../instructor-apply/consent/crime-consent-original'
import { toCrimeConsentFailureAlert } from '../../instructor-apply/consent/crime-consent-alert'
import { EMPTY_SETTINGS_VALUE } from '../lib/constants'
import {
  PortraitGuardianVerificationCancelledError,
  PORTRAIT_GUARDIAN_VERIFICATION_UNAVAILABLE_MESSAGE,
  startPortraitGuardianVerification,
} from '../lib/portrait-guardian-verification'
import {
  formatPortraitGuardianVerifiedDate,
  PORTRAIT_GUARDIAN_CARD_COPY,
  PORTRAIT_GUARDIAN_CONFIRM_COPY,
  PORTRAIT_GUARDIAN_MISSING_MESSAGE,
  PORTRAIT_GUARDIAN_VERIFIED_COPY,
  validatePortraitGuardianRelation,
} from '../lib/portrait-guardian-verification-copy'
import { ConsentWithdrawComplete, ConsentWithdrawConfirm } from './consent-withdraw-confirm'
import { PortraitGuardianInfoModal } from './portrait-guardian-info-modal'
import { ConsentDocumentPreviewOverlay } from './consent-document-preview-overlay'
import styles from './consents-view.module.css'

const WITHDRAW_REASON = '회원 마이페이지에서 직접 철회'
const MARKETING_CONFLICT_MESSAGE = CONSENT_WITHDRAW_CONFLICT_MESSAGE

/** 원본 동의서 다운로드 실패 → 시안 「오류 제한 팝업」 문구 */
function crimeDownloadFailureAlert(error: unknown): PlatformAlertCopy {
  if (error instanceof CrimeConsentDownloadError) return toCrimeConsentFailureAlert(error.message)
  return resolvePlatformErrorAlert(error)
}

/** 보호자 본인인증 실패 — 인증 서비스 기본 문구는 시안 「처리 실패」, 인증 결과 안내는 설명으로 둔다 */
function portraitGuardianFailureAlert(error: unknown): PlatformAlertCopy {
  const message = error instanceof Error ? error.message.trim() : ''
  return resolvePlatformErrorAlert(error, {
    serverMessage: () =>
      message && message !== PORTRAIT_GUARDIAN_VERIFICATION_UNAVAILABLE_MESSAGE ? message : '',
  })
}
const CRIME_ORIGINAL_MISSING_COPY = {
  title: '원본 동의서 제출이 필요해요',
  description: CRIME_CONSENT_MESSAGES.signedFileNotReady,
  submitLabel: '원본 동의서 제출',
  closeLabel: '닫기',
}

const MARKETING_AGREE_COPY = {
  title: '마케팅 정보 수신에 동의할까요?',
  description: [
    '동의 시 JA Korea의 프로그램·행사 등 홍보 안내를 받을 수 있습니다.',
    '동의는 언제든지 철회할 수 있습니다.',
  ].join('\n'),
  completeTitle: '마케팅 정보 수신에 동의했어요.',
  completeGuide: '수신을 원하지 않으시면 언제든지 동의를 철회할 수 있어요.',
}

function isConflictError(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 409
}

function applyLocalWithdrawn(
  items: SettingsConsentItem[],
  withdrawnIds: ReadonlySet<SettingsConsentItemId>,
): SettingsConsentItem[] {
  return items.map(item =>
    withdrawnIds.has(item.id)
      ? {
          ...item,
          agreed: false,
          agreedAt: undefined,
          withdrawable: false,
          status: 'WITHDRAWN',
          withdrawn: true,
        }
      : item,
  )
}

/** documentId 있으면 문서 철회, 없으면 유형 철회. DRAFT 오류 시 유형 API로 우회하지 않는다. */
function withdrawConsentItem(
  item: SettingsConsentItem,
  idempotencyKey: string,
): Promise<PortalConsentMutationResponse> {
  const consentType = SETTINGS_CONSENT_TYPE_BY_ID[item.id]
  const target = resolveConsentWithdrawTarget({
    documentId: item.documentId,
    consentType,
  })
  if (target == null) {
    return Promise.reject(new Error(`withdraw not supported: ${consentType}`))
  }
  const options = { reason: WITHDRAW_REASON, idempotencyKey }
  if (target.kind === 'document') {
    return withdrawPortalConsentDocument(target.documentId, options)
  }
  return withdrawPortalConsentByType(target.consentType, options)
}

type WithdrawCopy = {
  title: string
  description: string
  completeTitle: string
  completeGuide: string
  /** 완료 팝업 일시 라벨 — 기본값: `동의 철회일시` (시안: 콜론 없음) */
  completeDateLabel?: string
}

const DEFAULT_WITHDRAW_COMPLETE_DATE_LABEL = '동의 철회일시'

const DOCUMENT_WITHDRAW_COPY: Partial<Record<SettingsConsentItemId, WithdrawCopy>> = {
  paymentStatement: {
    title: '지급조서 사전 동의를 철회할까요?',
    description: [
      '철회 시 정산 금액 지급을 위한 정보를 더 이상 수집하거나 활용하지 않아요.',
      '단, 이미 지급된 내역은 세법에 따라 일정 기간 보관돼요.',
      '동의하지 않은 상태에서는 정산 신청 및 지급이 제한돼요.',
    ].join('\n'),
    completeTitle: '지급조서 사전 동의가 철회되었어요.',
    completeGuide: '정산 신청을 원하시면 [약관 및 정책 동의 관리]에서 다시 동의해 주세요.',
  },
  educatorPledge: {
    title: '교육진행자 서약을 철회할까요?',
    description: [
      '철회 시 제출하신 교육진행자 서약서를 더 이상 확인하거나 활용하지 않아요.',
      '서약하지 않은 상태에서는 교육진행자 활동이 제한돼요.',
    ].join('\n'),
    completeTitle: '교육진행자 서약이 철회되었어요.',
    completeDateLabel: '서약 철회일시',
    completeGuide: '교육진행자 활동을 원하시면 [약관 및 정책 동의 관리]에서 다시 서약해 주세요.',
  },
  administrativeJoint: {
    title: '행정정보 공동이용 사전동의를 철회할까요?',
    description: [
      '철회 시 제출하신 행정정보 공동이용 동의서를 더 이상 확인하지 않아요.',
      '동의하지 않은 상태에서는 교육진행자 활동이 제한돼요.',
    ].join('\n'),
    completeTitle: '행정정보 공동이용 사전동의가 철회되었어요.',
    completeGuide: '다시 참여하려면 [약관 및 정책 동의 관리]에서 동의서를 작성해 주세요.',
  },
  sexOffenseCheck: {
    title: '성범죄경력 조회 동의를 철회할까요?',
    description: [
      '철회 시 제출하신 성범죄경력 조회서를 더 이상 확인하거나 활용하지 않아요.',
      '동의하지 않은 상태에서는 교육진행자 활동이 제한돼요.',
    ].join('\n'),
    completeTitle: '성범죄 경력 조회 동의가 철회되었어요.',
    completeGuide: '다시 참여하려면 [약관 및 정책 동의 관리]에서 동의서를 작성해 주세요.',
  },
}

/** 기본 동의항목 철회 확인·완료 문구 */
const BASIC_WITHDRAW_COPY: Partial<Record<SettingsConsentItemId, WithdrawCopy>> = {
  portrait: {
    title: '초상권 수집·이용 동의를 철회할까요?',
    description: [
      '철회 시 회원님의 사진·영상을 활용하거나 새롭게 수집하지 않아요.',
      '단, 이미 배포된 자료는 회수가 어려울 수 있어요.',
      '동의하지 않은 상태에서는 JA Korea의 프로그램 신청 및 참여가 제한돼요.',
    ].join('\n'),
    completeTitle: '초상권 수집·이용 동의가 철회되었어요.',
    completeGuide:
      '프로그램 참여를 원하시면 [약관 및 정책 동의 관리]에서 동의서를 다시 작성해 주세요.',
  },
  childPrivacy: {
    title: '만 14세 미만 아동 개인정보 수집·이용 동의를 철회할까요?',
    description: '철회 시 선택 항목으로 수집된 아동 개인정보를 더 이상 이용하지 않습니다.',
    completeTitle: '만 14세 미만 아동 개인정보 수집·이용 동의가 철회되었어요.',
    completeGuide: '다시 동의를 원하시면 [약관 및 정책 동의 관리]에서 동의해 주세요.',
  },
  marketing: {
    title: '마케팅 정보 수신 동의를 철회할까요?',
    description: [
      '철회 시 JA Korea의 홍보 안내를 더 이상 받지 않아요.',
      '신청 내역, 계정 보안 등 서비스 이용에 필요한 안내는 계속 받을 수 있어요.',
    ].join('\n'),
    completeTitle: '마케팅 정보 수신 동의가 철회되었어요.',
    completeGuide: '홍보 안내를 받으시려면 [약관 및 정책 동의 관리]에서 다시 동의해 주세요.',
  },
}

function formatWithdrawnDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${y}.${m}.${d} ${hh}:${mm}`
}

function ConsentRequirementLabel({ required }: { required: boolean }) {
  return (
    <PFText
      typo="bd-md-sb"
      color={required ? 'primary-500' : 'neutral-cool-500'}
      className={styles.requirementLabel}
    >
      {required ? '필수' : '선택'}
    </PFText>
  )
}

const WITHDRAWN_CONSENT_STATUS_LABEL = '동의 철회'

function ConsentStatusBadge({
  agreed,
  consentStatus,
  consentType,
  allItemsAgreed,
  expired = false,
  withdrawn = false,
}: {
  agreed: boolean
  consentStatus?: string
  consentType?: string
  allItemsAgreed?: boolean | null
  expired?: boolean
  /** 철회한 동의 — 「미동의」 대신 「동의 철회」 */
  withdrawn?: boolean
}) {
  const label =
    withdrawn && !agreed && !expired
      ? WITHDRAWN_CONSENT_STATUS_LABEL
      : resolveConsentStatusDisplayLabel({
          agreed,
          consentStatus,
          consentType,
          allItemsAgreed,
          expired,
          agreedLabel: '동의',
        })
  return (
    <PFStateBadge
      size="small"
      /** 「동의 만료」·「동의 철회」 색은 디자인 미정 — 미동의와 같은 비활성 톤 유지 */
      tone={
        label === '미동의' || label === WITHDRAWN_CONSENT_STATUS_LABEL || expired
          ? 'disabled'
          : 'progress'
      }
      className={styles.statusBadge}
    >
      {label}
    </PFStateBadge>
  )
}

function ConsentCard({
  item,
  marketingAgreed,
  showRequirementLabel = true,
  withdrawPending = false,
  onMarketingChange,
  onViewTerms,
  onViewDocument,
  onWriteDocument,
  onDownloadDocument,
  onWithdraw,
  notAgreedWriteLabel = '동의서 작성',
  notAgreedHint,
}: {
  item: SettingsConsentItem
  marketingAgreed: boolean
  showRequirementLabel?: boolean
  withdrawPending?: boolean
  onMarketingChange: (next: boolean) => void
  onViewTerms: (item: SettingsConsentItem) => void
  onViewDocument?: (item: SettingsConsentItem) => void
  onWriteDocument?: (item: SettingsConsentItem) => void
  onDownloadDocument?: (item: SettingsConsentItem) => void
  onWithdraw?: (item: SettingsConsentItem) => void
  /** 미동의 동의서 버튼 문구 — 기본값: `동의서 작성` */
  notAgreedWriteLabel?: string
  /** 미동의 안내 문구 — 지정 시 `item.hint`(만료 안내 포함) 대신 노출 */
  notAgreedHint?: string
}) {
  const agreed = item.kind === 'toggle' ? marketingAgreed : item.agreed
  const hint = notAgreedHint ?? item.hint
  /** 지정 안내 문구(미성년 초상권) — 두 줄이어도 칩 오른쪽 시작선에 맞춤 */
  const alignHintBesideBadge = !agreed && notAgreedHint != null
  const canWithdraw =
    onWithdraw != null &&
    canWithdrawConsent({
      withdrawable: item.withdrawable,
      status: item.status,
      pending: withdrawPending,
    })
  const isCrimeDocument = item.id === 'sexOffenseCheck'
  const cardClassName = [
    styles.card,
    item.required ? styles.cardRequired : styles.cardOptional,
  ].join(' ')

  return (
    <article className={cardClassName}>
      <div className={styles.cardHeader}>
        <div className={styles.titleGroup}>
          {showRequirementLabel ? <ConsentRequirementLabel required={item.required} /> : null}
          <PFText typo="bd-md-sb" color="black" className={styles.cardTitle}>
            {item.title}
          </PFText>
        </div>
        <div className={styles.headerActions}>
          {item.termsViewType ? (
            <PFButton
              size="small"
              variant="text"
              className={styles.termsViewButton}
              onClick={() => onViewTerms(item)}
            >
              약관 보기
            </PFButton>
          ) : null}
        </div>
      </div>

      <div className={styles.statusRow}>
        <div
          className={
            alignHintBesideBadge
              ? `${styles.statusInfo} ${styles.statusInfoHintBesideBadge}`
              : styles.statusInfo
          }
        >
          <ConsentStatusBadge
            agreed={agreed}
            consentStatus={item.consentStatus}
            consentType={item.consentType}
            allItemsAgreed={item.allItemsAgreed}
            expired={item.expired === true}
            withdrawn={item.withdrawn === true}
          />
          {!agreed && item.withdrawn === true && item.expired !== true && item.withdrawnAt ? (
            <PFText typo="bd-sm-rg" color="neutral-cool-500">
              {DEFAULT_WITHDRAW_COMPLETE_DATE_LABEL} {item.withdrawnAt}
            </PFText>
          ) : null}
          {item.kind === 'document' && agreed && (item.agreedAt || item.validityLabel) ? (
            <PFText typo="bd-sm-rg" color="neutral-cool-500">
              {[
                item.agreedAt ? `동의일시 ${item.agreedAt}` : null,
                item.validityLabel ? `유효기간 ${item.validityLabel}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </PFText>
          ) : null}
          {item.kind !== 'document' && agreed && item.agreedAt ? (
            <PFText typo="bd-sm-rg" color="black">
              동의일시 {item.agreedAt}
            </PFText>
          ) : null}
          {!agreed && hint ? (
            <PFText
              typo="bd-sm-rg"
              color="neutral-cool-500"
              className={alignHintBesideBadge ? styles.statusHintBesideBadge : undefined}
            >
              {hint}
            </PFText>
          ) : null}
        </div>
        {item.kind === 'toggle' ? (
          <PFToggle
            variant="switch"
            checked={marketingAgreed}
            onChange={onMarketingChange}
            aria-label={`${item.title} ${marketingAgreed ? '동의' : '미동의'}`}
            className={styles.statusToggle}
          />
        ) : null}
      </div>

      {item.kind === 'terms' && canWithdraw ? (
        <div className={styles.actions}>
          <PFButton
            size="medium"
            variant="tertiary"
            width="100%"
            disabled={withdrawPending}
            onClick={() => onWithdraw?.(item)}
          >
            동의 철회
          </PFButton>
        </div>
      ) : null}

      {item.kind === 'document' && agreed ? (
        <div className={styles.actions}>
          {canWithdraw ? (
            <PFButton
              size="medium"
              variant="tertiary"
              className={styles.actionButton}
              disabled={withdrawPending}
              onClick={() => onWithdraw?.(item)}
            >
              동의 철회
            </PFButton>
          ) : null}
          {isCrimeDocument ? (
            <PFButton
              size="medium"
              variant="tertiary"
              className={styles.actionButton}
              onClick={() => onDownloadDocument?.(item)}
            >
              동의서 다운로드
            </PFButton>
          ) : (
            <PFButton
              size="medium"
              variant="tertiary"
              className={styles.actionButton}
              onClick={() => onViewDocument?.(item)}
            >
              동의서 확인
            </PFButton>
          )}
          <PFButton
            size="medium"
            variant="primary"
            className={styles.actionButton}
            onClick={() => onWriteDocument?.(item)}
          >
            {isCrimeDocument ? '동의서 제출' : '동의서 재작성'}
          </PFButton>
        </div>
      ) : null}

      {item.kind === 'document' && !agreed ? (
        <div className={styles.actions}>
          <PFButton
            size="medium"
            variant="primary"
            width="100%"
            onClick={() => onWriteDocument?.(item)}
          >
            {notAgreedWriteLabel}
          </PFButton>
        </div>
      ) : null}
    </article>
  )
}

export function SettingsConsentsView() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  /** 프로그램 신청 필수 동의 게이트에서 넘어온 빠진 동의서·서약서 — 작성 전이어도 카드 노출 */
  const applyGateRequiredRaw = searchParams.get(APPLY_GATE_REQUIRED_CONSENTS_PARAM)
  const [viewedTermsItem, setViewedTermsItem] = useState<SettingsConsentItem | null>(null)
  const queryClient = useQueryClient()
  const consents = useSettingsConsents()
  const { guardian } = useSettingsView()
  const marketingItem = consents.basicItems.find(item => item.id === 'marketing')
  const [marketingOverride, setMarketingOverride] = useState<boolean | null>(null)
  const marketingAgreed = marketingOverride ?? marketingItem?.agreed ?? false
  const [withdrawTarget, setWithdrawTarget] = useState<SettingsConsentItem | null>(null)
  const [withdrawIdempotencyKey, setWithdrawIdempotencyKey] = useState<string | null>(null)
  const [withdrawnIds, setWithdrawnIds] = useState<ReadonlySet<SettingsConsentItemId>>(
    () => new Set()
  )
  const [isWithdrawing, setIsWithdrawing] = useState(false)
  const withdrawingRef = useRef(false)
  /**
   * 동의·철회 성공 후 화면(목록·버튼·토글) 반영 — 완료 안내 팝업을 닫을 때 실행한다.
   * 요청 중·완료 팝업이 떠 있는 동안 뒤 화면이 먼저 바뀌어 보이지 않게 한다.
   */
  const pendingCompleteCommitRef = useRef<(() => void) | null>(null)
  const [isMarketingSaving, setIsMarketingSaving] = useState(false)
  const [marketingAgreeOpen, setMarketingAgreeOpen] = useState(false)
  const [marketingAgreedAt, setMarketingAgreedAt] = useState<string | null>(null)
  const [notice, setNotice] = useState<PlatformAlertCopy | null>(null)
  const [withdrawComplete, setWithdrawComplete] = useState<{
    id: SettingsConsentItemId
    withdrawnAt: string
  } | null>(null)
  const [documentPreviewItem, setDocumentPreviewItem] = useState<SettingsConsentItem | null>(null)
  const [crimeOriginalMissingOpen, setCrimeOriginalMissingOpen] = useState(false)
  const crimeDownloadingRef = useRef(false)
  /** 미성년 초상권 — 보호자 본인인증 단계 (1: confirm, 2: info, 4: verifiedAt) */
  const [portraitGuardianStep, setPortraitGuardianStep] = useState<'confirm' | 'info' | null>(null)
  const [portraitGuardianRelation, setPortraitGuardianRelation] = useState('')
  const [portraitGuardianRelationError, setPortraitGuardianRelationError] = useState<string | null>(
    null
  )
  const [isPortraitGuardianVerifying, setIsPortraitGuardianVerifying] = useState(false)
  const [portraitGuardianVerifiedAt, setPortraitGuardianVerifiedAt] = useState<string | null>(null)
  const portraitGuardianTokenRef = useRef<string | undefined>(undefined)
  const resolveWithdrawCopy = (id: SettingsConsentItemId) =>
    BASIC_WITHDRAW_COPY[id] ?? DOCUMENT_WITHDRAW_COPY[id]

  const withdrawCopy = withdrawTarget ? resolveWithdrawCopy(withdrawTarget.id) : undefined
  const completeCopy = withdrawComplete ? resolveWithdrawCopy(withdrawComplete.id) : undefined

  /** 미성년 초상권 카드 — 미동의 문구 (성인·다른 카드는 기본값) */
  const resolvePortraitGuardianCardProps = (item: SettingsConsentItem) =>
    item.id === 'portrait' && consents.isMinor
      ? {
          notAgreedWriteLabel: PORTRAIT_GUARDIAN_CARD_COPY.writeLabel,
          notAgreedHint: PORTRAIT_GUARDIAN_CARD_COPY.notAgreedHint,
        }
      : undefined

  const navigateToWriteDocument = (
    id: SettingsConsentItemId,
    extraState?: { guardianVerificationToken?: string },
  ) => {
    if (!isSettingsDocumentConsentItemId(id)) return
    const consentKey = settingsConsentItemIdToWriteKey(id)
    if (!consentKey) return
    navigate(
      settingsConsentWritePathWithRequired(consentKey, applyGateRequiredRaw),
      extraState ? { state: extraState } : undefined,
    )
  }

  const handleWriteDocument = (item: SettingsConsentItem) => {
    if (item.id === 'portrait' && consents.isMinor) {
      setPortraitGuardianRelation('')
      setPortraitGuardianRelationError(null)
      setPortraitGuardianStep('confirm')
      return
    }
    navigateToWriteDocument(item.id)
  }

  const handlePortraitGuardianConfirm = () => {
    if (!guardian) {
      setPortraitGuardianStep(null)
      setNotice(buildRequestFailedAlertCopy(PORTRAIT_GUARDIAN_MISSING_MESSAGE))
      return
    }
    setPortraitGuardianStep('info')
  }

  const handlePortraitGuardianInfoConfirm = async () => {
    if (isPortraitGuardianVerifying) return
    const relationError = validatePortraitGuardianRelation(portraitGuardianRelation)
    setPortraitGuardianRelationError(relationError)
    if (relationError) return
    setIsPortraitGuardianVerifying(true)
    try {
      const result = await startPortraitGuardianVerification({
        relation: portraitGuardianRelation.trim(),
        purpose: 'PORTRAIT_RIGHTS',
      })
      portraitGuardianTokenRef.current = result.verificationToken
      setPortraitGuardianStep(null)
      setPortraitGuardianVerifiedAt(
        formatPortraitGuardianVerifiedDate(result.verifiedAt) ?? formatWithdrawnDate(new Date())
      )
    } catch (error) {
      if (error instanceof PortraitGuardianVerificationCancelledError) {
        return
      }
      setPortraitGuardianStep(null)
      setNotice(portraitGuardianFailureAlert(error))
    } finally {
      setIsPortraitGuardianVerifying(false)
    }
  }

  /** 원본 재제출로 문서가 바뀔 수 있어, 다운로드 직전 GET /me/consents의 값만 쓴다. */
  const resolveLatestCrimeConsentItem = async (): Promise<SettingsConsentItem | undefined> => {
    const summaries = await queryClient.fetchQuery({
      queryKey: platformQueryKeys.mypage.consents(),
      queryFn: ({ signal }) => fetchPortalConsents(signal),
      staleTime: 0,
    })
    return buildConsentItemsFromSummaries(summaries).documentItems.find(
      next => next.id === 'sexOffenseCheck',
    )
  }

  const downloadCrimeConsent = async (item: SettingsConsentItem) => {
    let latest: SettingsConsentItem | undefined = item
    if (consents.isRemoteSession) {
      try {
        latest = await resolveLatestCrimeConsentItem()
      } catch (error) {
        setNotice(resolvePlatformErrorAlert(error))
        return
      }
    }
    const source = resolveConsentDocumentSource(latest)
    if (source.kind === 'none') {
      setNotice(PLATFORM_ALERT_COPY.requestFailed)
      return
    }
    try {
      if (source.kind === 'adminRegistered') {
        await downloadAdminRegisteredCrimeConsent()
      } else {
        await downloadSubmittedCrimeConsent(source.documentId)
      }
    } catch (error) {
      // 관리자 등록 동의서가 그사이 바뀌면 조회가 거절된다. 동의 현황을 다시 받는다.
      if (source.kind === 'adminRegistered') {
        void queryClient.invalidateQueries({ queryKey: platformQueryKeys.mypage.consents() })
      }
      if (
        error instanceof CrimeConsentDownloadError &&
        error.code === 'PORTAL_CONSENT_SIGNED_FILE_NOT_READY'
      ) {
        setCrimeOriginalMissingOpen(true)
        return
      }
      setNotice(crimeDownloadFailureAlert(error))
    }
  }

  const handleDownloadDocument = (item: SettingsConsentItem) => {
    if (item.id !== 'sexOffenseCheck') {
      setNotice(PLATFORM_ALERT_COPY.requestFailed)
      return
    }
    if (crimeDownloadingRef.current) return
    crimeDownloadingRef.current = true
    void downloadCrimeConsent(item).finally(() => {
      crimeDownloadingRef.current = false
    })
  }

  const showWithdrawComplete = (
    id: SettingsConsentItemId,
    changedAt: string | null | undefined,
    commit: () => void,
  ) => {
    pendingCompleteCommitRef.current = commit
    setWithdrawComplete({
      id,
      withdrawnAt: formatConsentAgreedAt(changedAt) ?? formatWithdrawnDate(new Date()),
    })
  }

  const refetchConsents = async (consentType?: string) => {
    await queryClient.invalidateQueries({ queryKey: platformQueryKeys.mypage.consents() })
    if (!consentType) return
    try {
      await queryClient.fetchQuery({
        queryKey: platformQueryKeys.mypage.consent(consentType),
        queryFn: ({ signal }) => fetchPortalConsent(consentType, signal),
      })
    } catch {
      // 목록 GET이 화면 SSOT. 상세 readback 실패는 철회 성공 UX를 막지 않는다.
    }
  }

  const flushPendingCompleteCommit = () => {
    const commit = pendingCompleteCommitRef.current
    pendingCompleteCommitRef.current = null
    commit?.()
  }

  const closeWithdrawComplete = () => {
    flushPendingCompleteCommit()
    setWithdrawComplete(null)
  }

  const closeMarketingAgreeComplete = () => {
    flushPendingCompleteCommit()
    setMarketingAgreedAt(null)
  }

  const openWithdrawConfirm = (item: SettingsConsentItem) => {
    if (withdrawingRef.current) return
    setWithdrawTarget(item)
    setWithdrawIdempotencyKey(crypto.randomUUID())
  }

  const closeWithdrawConfirm = () => {
    setWithdrawTarget(null)
    setWithdrawIdempotencyKey(null)
  }

  const basicItems = applyLocalWithdrawn(consents.basicItems, withdrawnIds)
  const applyGateRequiredIds = parseApplyGateRequiredConsentItemIds(applyGateRequiredRaw)
  const documentItems = sortDocumentConsentItemsForDisplay(
    filterListedDocumentConsentItems(
      applyLocalWithdrawn(
        ensureApplyGateRequiredDocumentConsentItems(consents.documentItems, applyGateRequiredIds),
        withdrawnIds,
      ),
      {
        isRemoteSession: consents.isRemoteSession,
        isInstructor: consents.isInstructor,
        requiredIds: applyGateRequiredIds,
      },
    ),
  )

  /**
   * 원격 세션: PUT 성공 시 동의·철회 일시와 `commit`(목록 재조회)을 반환한다.
   * 토글·목록은 `commit()`을 부를 때(완료 팝업을 닫을 때) 바뀐다. 409는 안내 후 즉시 동기화.
   */
  const saveMarketingConsent = async (
    agreed: boolean
  ): Promise<
    | { ok: true; agreedAt?: string | null; withdrawnAt?: string | null; commit: () => void }
    | { ok: false }
  > => {
    if (!consents.isRemoteSession) {
      return { ok: true, commit: () => setMarketingOverride(agreed) }
    }
    setIsMarketingSaving(true)
    try {
      const res = await putPortalMarketingConsent({ agreed })
      return {
        ok: true,
        agreedAt: res.agreedAt,
        withdrawnAt: res.withdrawnAt,
        commit: () => {
          void refetchConsents()
        },
      }
    } catch (error) {
      if (isConflictError(error)) {
        await refetchConsents()
        setNotice(buildRequestFailedAlertCopy(MARKETING_CONFLICT_MESSAGE))
      } else {
        setNotice(resolvePlatformErrorAlert(error))
      }
      return { ok: false }
    } finally {
      setIsMarketingSaving(false)
    }
  }

  const handleMarketingChange = (next: boolean) => {
    if (isMarketingSaving) return
    if (next) {
      setMarketingAgreeOpen(true)
      return
    }
    if (marketingItem) openWithdrawConfirm(marketingItem)
  }

  const handleMarketingAgreeConfirm = async () => {
    const result = await saveMarketingConsent(true)
    setMarketingAgreeOpen(false)
    if (result.ok) {
      pendingCompleteCommitRef.current = result.commit
      setMarketingAgreedAt(formatConsentAgreedAt(result.agreedAt) ?? formatWithdrawnDate(new Date()))
    }
  }

  const handleWithdrawConfirm = async () => {
    const target = withdrawTarget
    if (!target || withdrawingRef.current) return
    withdrawingRef.current = true

    if (target.kind === 'toggle') {
      setIsWithdrawing(true)
      const result = await saveMarketingConsent(false)
      setIsWithdrawing(false)
      withdrawingRef.current = false
      closeWithdrawConfirm()
      if (result.ok) showWithdrawComplete(target.id, result.withdrawnAt, result.commit)
      return
    }

    if (!consents.isRemoteSession) {
      withdrawingRef.current = false
      closeWithdrawConfirm()
      showWithdrawComplete(target.id, undefined, () => {
        setWithdrawnIds(prev => new Set(prev).add(target.id))
      })
      return
    }

    const consentType = SETTINGS_CONSENT_TYPE_BY_ID[target.id]
    const idempotencyKey = withdrawIdempotencyKey ?? crypto.randomUUID()
    setIsWithdrawing(true)
    try {
      const res = await withdrawConsentItem(target, idempotencyKey)
      closeWithdrawConfirm()
      // 목록 재조회는 완료 팝업을 닫은 뒤 — 뒤 화면의 버튼·상태가 먼저 바뀌지 않게
      showWithdrawComplete(target.id, res.changedAt, () => {
        void refetchConsents(consentType)
      })
    } catch (error) {
      const parsed = parseConsentWithdrawError(error, consentType)
      if (parsed.activeProgramBlocked) {
        closeWithdrawConfirm()
        setNotice({ ...CONSENT_WITHDRAW_ACTIVE_PROGRAM_COPY })
        return
      }
      if (parsed.backendRegression) {
        logConsentWithdrawBackendRegression(parsed.code, consentType)
      }
      if (parsed.refetch) {
        await refetchConsents(consentType)
      }
      closeWithdrawConfirm()
      // 서버 기본 거절 문구가 없으면 시안 「처리 실패」, 코드별 안내는 설명으로 둔다
      setNotice(
        resolvePlatformErrorAlert(error, {
          serverMessage: () =>
            parsed.message === CONSENT_WITHDRAW_FAILED_MESSAGE ? '' : parsed.message,
        }),
      )
    } finally {
      withdrawingRef.current = false
      setIsWithdrawing(false)
    }
  }

  if (consents.isLoading) {
    return (
      <div className={styles.page} role="status" aria-busy="true">
        <PFLoadingSpinner centered label="동의 현황을 불러오는 중" />
      </div>
    )
  }

  if (consents.isError) {
    return (
      <PFText as="p" typo="bd-md-rg" color="error">
        동의 현황을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.
      </PFText>
    )
  }

  return (
    <div className={styles.page}>
      <PFText as="p" typo="bd-lg-rg" color="primary-800" className={styles.pageLead}>
        초상권 수집·이용 항목 미동의 시 프로그램 신청·참여가 제한돼요.
        <br />
        마케팅 정보 수신 동의 여부는 서비스 이용과 무관해요.
      </PFText>
      <section className={styles.section}>
        <PFText as="h2" typo="hl-lg" color="black" className={styles.sectionTitle}>
          기본 동의항목
        </PFText>
        {basicItems.map(item => (
          <ConsentCard
            key={item.id}
            item={item}
            marketingAgreed={marketingAgreed}
            onMarketingChange={handleMarketingChange}
            onViewTerms={setViewedTermsItem}
            onViewDocument={item.kind === 'document' ? setDocumentPreviewItem : undefined}
            onWriteDocument={item.kind === 'document' ? handleWriteDocument : undefined}
            onWithdraw={BASIC_WITHDRAW_COPY[item.id] ? openWithdrawConfirm : undefined}
            {...resolvePortraitGuardianCardProps(item)}
          />
        ))}
      </section>

      {documentItems.length > 0 ? (
      <section className={styles.section}>
        <PFText as="h2" typo="hl-lg" color="black" className={styles.sectionTitle}>
          동의서·서약서
        </PFText>
        {documentItems.map(item => (
          <ConsentCard
            key={item.id}
            item={item}
            marketingAgreed={marketingAgreed}
            showRequirementLabel={false}
            onMarketingChange={handleMarketingChange}
            onViewTerms={setViewedTermsItem}
            onViewDocument={setDocumentPreviewItem}
            onWriteDocument={handleWriteDocument}
            onDownloadDocument={handleDownloadDocument}
            onWithdraw={resolveWithdrawCopy(item.id) ? openWithdrawConfirm : undefined}
            {...resolvePortraitGuardianCardProps(item)}
          />
        ))}
      </section>
      ) : null}

      <ConsentDocumentPreviewOverlay
        open={documentPreviewItem != null}
        item={documentPreviewItem}
        isRemoteSession={consents.isRemoteSession}
        onClose={() => setDocumentPreviewItem(null)}
      />

      {viewedTermsItem?.termsViewType ? (
        <TermsViewModal
          open
          type={viewedTermsItem.termsViewType}
          agreed={viewedTermsItem.kind === 'toggle' ? marketingAgreed : viewedTermsItem.agreed}
          onClose={() => setViewedTermsItem(null)}
        />
      ) : null}

      <ConsentWithdrawConfirm
        open={withdrawCopy != null}
        title={withdrawCopy?.title}
        description={withdrawCopy?.description}
        confirmLoading={isWithdrawing}
        onCancel={closeWithdrawConfirm}
        onConfirm={() => {
          void handleWithdrawConfirm()
        }}
      />

      <ConsentWithdrawComplete
        open={completeCopy != null}
        title={completeCopy?.completeTitle}
        description={
          completeCopy && withdrawComplete
            ? `${completeCopy.completeDateLabel ?? DEFAULT_WITHDRAW_COMPLETE_DATE_LABEL} ${withdrawComplete.withdrawnAt}\n${completeCopy.completeGuide}`
            : null
        }
        onClose={closeWithdrawComplete}
      />

      <ConsentWithdrawConfirm
        open={marketingAgreeOpen}
        mode="agree"
        title={MARKETING_AGREE_COPY.title}
        description={MARKETING_AGREE_COPY.description}
        confirmLoading={isMarketingSaving}
        onCancel={() => setMarketingAgreeOpen(false)}
        onConfirm={() => {
          void handleMarketingAgreeConfirm()
        }}
      />

      <ConsentWithdrawComplete
        open={marketingAgreedAt != null}
        title={MARKETING_AGREE_COPY.completeTitle}
        description={
          marketingAgreedAt
            ? `동의일시: ${marketingAgreedAt}\n${MARKETING_AGREE_COPY.completeGuide}`
            : null
        }
        onClose={closeMarketingAgreeComplete}
      />

      <ConsentWithdrawConfirm
        open={portraitGuardianStep === 'confirm'}
        mode="agree"
        title={PORTRAIT_GUARDIAN_CONFIRM_COPY.title}
        description={PORTRAIT_GUARDIAN_CONFIRM_COPY.description}
        confirmLabel={PORTRAIT_GUARDIAN_CONFIRM_COPY.confirmLabel}
        mobileFullPage
        onCancel={() => setPortraitGuardianStep(null)}
        onConfirm={handlePortraitGuardianConfirm}
      />

      <PortraitGuardianInfoModal
        open={portraitGuardianStep === 'info'}
        guardianName={guardian?.name ?? EMPTY_SETTINGS_VALUE}
        guardianPhone={guardian?.phone ?? EMPTY_SETTINGS_VALUE}
        relation={portraitGuardianRelation}
        relationError={portraitGuardianRelationError}
        confirmLoading={isPortraitGuardianVerifying}
        onRelationChange={value => {
          setPortraitGuardianRelation(value)
          if (portraitGuardianRelationError) setPortraitGuardianRelationError(null)
        }}
        onCancel={() => setPortraitGuardianStep(null)}
        onConfirm={() => {
          void handlePortraitGuardianInfoConfirm()
        }}
      />

      <ConsentWithdrawComplete
        open={portraitGuardianVerifiedAt != null}
        title={PORTRAIT_GUARDIAN_VERIFIED_COPY.title}
        description={
          portraitGuardianVerifiedAt
            ? `${PORTRAIT_GUARDIAN_VERIFIED_COPY.dateLabel} : ${portraitGuardianVerifiedAt}\n${PORTRAIT_GUARDIAN_VERIFIED_COPY.guide}`
            : null
        }
        confirmLabel={PORTRAIT_GUARDIAN_VERIFIED_COPY.confirmLabel}
        showCloseButton={false}
        onConfirm={() => {
          const guardianVerificationToken = portraitGuardianTokenRef.current
          portraitGuardianTokenRef.current = undefined
          setPortraitGuardianVerifiedAt(null)
          navigateToWriteDocument(
            'portrait',
            guardianVerificationToken ? { guardianVerificationToken } : undefined,
          )
        }}
        onClose={() => setPortraitGuardianVerifiedAt(null)}
      />

      <ConsentWithdrawConfirm
        open={crimeOriginalMissingOpen}
        mode="agree"
        title={CRIME_ORIGINAL_MISSING_COPY.title}
        description={CRIME_ORIGINAL_MISSING_COPY.description}
        cancelLabel={CRIME_ORIGINAL_MISSING_COPY.closeLabel}
        confirmLabel={CRIME_ORIGINAL_MISSING_COPY.submitLabel}
        onCancel={() => setCrimeOriginalMissingOpen(false)}
        onConfirm={() => {
          setCrimeOriginalMissingOpen(false)
          navigateToWriteDocument('sexOffenseCheck')
        }}
      />

      <PFAlertModal
        open={notice != null}
        title={notice?.title}
        description={notice?.description}
        onConfirm={() => setNotice(null)}
      />
    </div>
  )
}
