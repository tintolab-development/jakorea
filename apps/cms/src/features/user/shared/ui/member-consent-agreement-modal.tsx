import { ModalCloseIcon } from '@/shared/ui/icons'
import { FullscreenSpinner } from '@/shared/ui/fullscreen-spinner'
import { useCloseOnHistoryBack } from '@/shared/hooks/use-close-on-history-back'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  buildAgreementConsentFillParagraphBodyOptions,
  resolveAgreementConsentFillInteractionMode,
} from '@/features/template/lib/build-agreement-consent-fill-options'
import { resolveAgreementUserModeAuthorDisplayName } from '@/features/template/lib/extract-agreement-draft-author-name'
import { loadWritingFormTemplateDraft } from '@/features/template/lib/writing-form-template-local-save'
import { resolveAgreementWritingFormConfig } from '@/features/template/model/template-registry/agreement-template-config-registry'
import {
  ensureAgreementNoticeConfirmationClosing,
  ensureAgreementNoticeInstitutionPurposeParagraphs,
  ensureEducatorFacilitatorPledgeIntroParagraph,
  normalizeNoticeIdTypeResidentInputInDraft,
  normalizeWritingFormDraft,
  overlayAgreementNoticeSeedHorizontalTable,
  type WritingFormDraft,
  type WritingFormParagraph,
} from '@/features/template/model/writing-form-draft.schema'
import { FormEditorLeftPanel } from '@/features/template/ui/form-editor/left-panel/form-editor-left-panel'
import type { PaymentStatementBasicInfoAutofillValues } from '@/features/template/ui/form-set/detail-forms/payment-statement-basic-info-detail-form'
import {
  overlayPaymentStatementProfileLinkedValues,
  type PaymentStatementProfileLinkedValues,
} from '@/features/user/shared/lib/build-member-payment-statement-consent-autofill'
import { TealHeaderModal } from '@/shared/ui/teal-header-modal'
import { CmsButton } from '@/shared/ui/cms-button'
import { useCmsAlert } from '@/shared/ui/cms-alert-modal-provider'
import {
  REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
  REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
} from '@/shared/constants/messages'
import {
  REQUIRED_CONSENT_DISAGREE_ALERT_TITLE,
  buildRequiredConsentDisagreeAlertMessage,
} from '@jakorea/domain/shared/required-consent-alert'
import {
  cloneMemberConsentAgreementDraftSnapshot,
  type MemberConsentAgreementDraftSnapshot,
} from '@/features/user/shared/lib/member-register-consent-write-snapshot'
import { normalizeMemberConsentWriteDraft } from '@/features/user/shared/lib/normalize-member-consent-write-draft'
import {
  collectMemberConsentDisagreedRequiredLabels,
  getMemberConsentInvalidNoticeSubjectContactAlertMessage,
  hasMemberConsentIncompleteRequiredFields,
  hasMemberConsentInvalidResidentNumberFormat,
  PAYMENT_STATEMENT_RESIDENT_NUMBER_INVALID_ALERT_MESSAGE,
} from '@/features/user/shared/lib/validate-member-consent-draft'
import {
  mergePaymentStatementBasicInfo,
  mergeReceiptPreConsentBasicInfo,
  toReceiptPreConsentFilledBasicInfo,
} from '@jakorea/form-schema/consent'
import '@/features/template/ui/form-editor/form-editor.css'
import '@/features/template/ui/paragraph/shared/paragraph-card.css'
import '@/features/template/ui/template-management/template-fullpage-modal.css'
import './member-consent-agreement-modal.css'

const MEMBER_CONSENT_MODAL_Z_INDEX = 1200
const PAYMENT_STATEMENT_TEMPLATE_IDS = new Set([
  'agreement-third-party',
  'agreement-receipt-pre-consent',
  'document-payment-order-pre-consent',
])

export interface MemberConsentAgreementModalProps {
  open: boolean
  templateId: string
  modalTitle: string
  /** 등록·상세 기본정보 성명 — 서명/(작성자) SSOT. 비어 있으면 `(작성자)` */
  memberName?: string
  /** 신규 등록 세션 — 이전 작성완료 draft 복원 */
  savedSnapshot?: MemberConsentAgreementDraftSnapshot | null
  /** CMS 강사 신규 등록 — 지급조서 성명·소속·주소·계좌를 등록 기본정보에서 채움 */
  paymentStatementProfileValues?: PaymentStatementProfileLinkedValues | null
  /** true면 위 연동 필드를 비활성 */
  lockPaymentStatementProfileFields?: boolean
  onSnapshotSave?: (snapshot: MemberConsentAgreementDraftSnapshot) => void
  onClose: () => void
  onComplete: () => void
}

function resolveSeedDraft(templateId: string): WritingFormDraft | null {
  const config = resolveAgreementWritingFormConfig(templateId)
  if (config == null) return null
  const initialDraft = config.initialDraft
  return typeof initialDraft === 'function' ? initialDraft() : initialDraft
}

export function MemberConsentAgreementModal({
  open,
  templateId,
  modalTitle,
  memberName,
  savedSnapshot,
  paymentStatementProfileValues,
  lockPaymentStatementProfileFields = false,
  onSnapshotSave,
  onClose,
  onComplete,
}: MemberConsentAgreementModalProps) {
  const { showAlert } = useCmsAlert()
  useCloseOnHistoryBack(open, onClose)
  const agreementConfig = useMemo(() => resolveAgreementWritingFormConfig(templateId), [templateId])
  const [draft, setDraft] = useState<WritingFormDraft | null>(null)
  const [isDraftLoading, setIsDraftLoading] = useState(false)
  /** 지급조서 기본정보 — draft 밖 로컬 폼 값 */
  const [paymentBasicInfo, setPaymentBasicInfo] =
    useState<Partial<PaymentStatementBasicInfoAutofillValues> | null>(null)

  useEffect(() => {
    if (!open) {
      setDraft(null)
      setIsDraftLoading(false)
      setPaymentBasicInfo(null)
      return
    }

    if (savedSnapshot?.draft) {
      const restored = cloneMemberConsentAgreementDraftSnapshot(savedSnapshot)
      /** 이전 작성본 복원 — 응답 필드를 비우지 않는다 (normalizeMemberConsentWriteDraft 금지) */
      setDraft(normalizeNoticeIdTypeResidentInputInDraft(normalizeWritingFormDraft(restored.draft)))
      setPaymentBasicInfo(
        overlayPaymentStatementProfileLinkedValues(
          templateId === 'agreement-receipt-pre-consent'
            ? mergeReceiptPreConsentBasicInfo(restored.paymentBasicInfo)
            : mergePaymentStatementBasicInfo(restored.paymentBasicInfo),
          templateId === 'agreement-third-party' ? paymentStatementProfileValues : null
        )
      )
      setIsDraftLoading(false)
      return
    }

    let cancelled = false
    setIsDraftLoading(true)
    setDraft(null)
    setPaymentBasicInfo(
      overlayPaymentStatementProfileLinkedValues(
        templateId === 'agreement-receipt-pre-consent'
          ? mergeReceiptPreConsentBasicInfo()
          : mergePaymentStatementBasicInfo(),
        templateId === 'agreement-third-party' ? paymentStatementProfileValues : null
      )
    )

    void loadWritingFormTemplateDraft(templateId)
      .then(saved => {
        if (cancelled) return
        /** 양식 구조는 저장본·API draft, 응답(라디오·입력)은 항상 시드 기준으로 비움 */
        const seed = resolveSeedDraft(templateId)
        const structureSource = saved?.draft ?? seed
        if (structureSource == null || seed == null) return
        let next = normalizeWritingFormDraft(structureSource)
        if (templateId === 'agreement-notice') {
          next = ensureAgreementNoticeConfirmationClosing(next)
          next = ensureAgreementNoticeInstitutionPurposeParagraphs(next)
          next = overlayAgreementNoticeSeedHorizontalTable(next)
        }
        if (templateId === 'agreement-expense') {
          next = ensureEducatorFacilitatorPledgeIntroParagraph(next)
        }
        next = normalizeMemberConsentWriteDraft(next, templateId)
        setDraft(next)
      })
      .finally(() => {
        if (!cancelled) setIsDraftLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, templateId, savedSnapshot])

  const updateParagraph = useCallback(
    (id: string, updater: (paragraph: WritingFormParagraph) => WritingFormParagraph) => {
      setDraft(prev => {
        if (prev == null) return prev
        return {
          ...prev,
          paragraphs: prev.paragraphs.map(paragraph =>
            paragraph.id === id ? updater(paragraph) : paragraph
          ),
        }
      })
    },
    []
  )

  const handleSubmit = useCallback(() => {
    if (draft == null) return

    const disagreedLabels = collectMemberConsentDisagreedRequiredLabels(draft)
    if (disagreedLabels.length > 0) {
      showAlert({
        title: REQUIRED_CONSENT_DISAGREE_ALERT_TITLE,
        content: buildRequiredConsentDisagreeAlertMessage(disagreedLabels),
      })
      return
    }

    const consentOptions = {
      templateId,
      paymentStatementBasicInfo: paymentBasicInfo ?? undefined,
      receiptPreConsentBasicInfo:
        templateId === 'agreement-receipt-pre-consent'
          ? (paymentBasicInfo ?? undefined)
          : undefined,
    }

    if (hasMemberConsentIncompleteRequiredFields(draft, consentOptions)) {
      showAlert({
        title: REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
        content: REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
      })
      return
    }

    const contactFormatMessage = getMemberConsentInvalidNoticeSubjectContactAlertMessage(draft)
    if (contactFormatMessage != null) {
      showAlert({
        title: '안내',
        content: contactFormatMessage,
      })
      return
    }

    if (hasMemberConsentInvalidResidentNumberFormat(draft, consentOptions)) {
      showAlert({
        title: '안내',
        content: PAYMENT_STATEMENT_RESIDENT_NUMBER_INVALID_ALERT_MESSAGE,
      })
      return
    }
    const snapshot: MemberConsentAgreementDraftSnapshot = {
      draft: normalizeNoticeIdTypeResidentInputInDraft(normalizeWritingFormDraft(draft)),
      paymentBasicInfo:
        templateId === 'agreement-receipt-pre-consent'
          ? toReceiptPreConsentFilledBasicInfo(paymentBasicInfo)
          : mergePaymentStatementBasicInfo(paymentBasicInfo),
    }
    onSnapshotSave?.(cloneMemberConsentAgreementDraftSnapshot(snapshot))
    onComplete()
  }, [draft, onComplete, onSnapshotSave, paymentBasicInfo, showAlert, templateId])

  const handlePaymentBasicInfoValuesChange = useCallback(
    (values: PaymentStatementBasicInfoAutofillValues) => {
      const next =
        templateId === 'agreement-receipt-pre-consent'
          ? mergeReceiptPreConsentBasicInfo(values)
          : mergePaymentStatementBasicInfo(values)
      setPaymentBasicInfo(
        overlayPaymentStatementProfileLinkedValues(
          next,
          templateId === 'agreement-third-party' ? paymentStatementProfileValues : null
        )
      )
    },
    [paymentStatementProfileValues, templateId]
  )

  const authorDisplayName = useMemo(
    () => resolveAgreementUserModeAuthorDisplayName(memberName),
    [memberName]
  )

  const paragraphBodyOptions = useMemo(
    () =>
      buildAgreementConsentFillParagraphBodyOptions(agreementConfig, {
        templateId,
        participantName: authorDisplayName,
      }),
    [agreementConfig, authorDisplayName, templateId]
  )

  const paragraphBodyOptionsWithPayment = useMemo(() => {
    if (paragraphBodyOptions == null) return undefined
    if (!PAYMENT_STATEMENT_TEMPLATE_IDS.has(templateId)) return paragraphBodyOptions
    return {
      ...paragraphBodyOptions,
      paymentStatementBasicInfoValues:
        templateId === 'agreement-receipt-pre-consent'
          ? mergeReceiptPreConsentBasicInfo(paymentBasicInfo)
          : mergePaymentStatementBasicInfo(paymentBasicInfo),
      paymentStatementBasicInfoOnValuesChange: handlePaymentBasicInfoValuesChange,
      paymentStatementBasicInfoLockedProfileFields:
        templateId === 'agreement-third-party' && lockPaymentStatementProfileFields,
    }
  }, [
    handlePaymentBasicInfoValuesChange,
    lockPaymentStatementProfileFields,
    paragraphBodyOptions,
    paymentBasicInfo,
    templateId,
  ])

  const paragraphInteractionMode = useMemo(
    () => resolveAgreementConsentFillInteractionMode(templateId),
    [templateId]
  )

  return (
    <TealHeaderModal
      open={open}
      onCancel={onClose}
      title=""
      size="full"
      hideHeader
      zIndex={MEMBER_CONSENT_MODAL_Z_INDEX}
      className="full-page-modal member-consent-agreement-modal"
    >
      <div className="full-page-modal__layout">
        <header className="full-page-modal__topbar member-consent-agreement-modal__topbar">
          <div className="full-page-modal__title member-consent-agreement-modal__title-wrap">
            <span className="full-page-modal__title-text">{modalTitle}</span>
          </div>
          <button
            type="button"
            className="full-page-modal__close"
            onClick={onClose}
            aria-label="닫기"
          >
            <ModalCloseIcon tone="white" />
          </button>
        </header>

        <div className="full-page-modal__body">
          <div className="full-page-modal__body-header member-consent-agreement-modal__body-header">
            <p className="full-page-modal__description member-consent-agreement-modal__description">
              ※ 동의서는 관리자가 당사자의 서면 동의 확인 후 작성이 필요합니다.
            </p>
            <div className="full-page-modal__actions member-consent-agreement-modal__actions">
              <CmsButton variant="secondary" size="medium" onClick={onClose}>
                취소
              </CmsButton>
              <CmsButton
                variant="primary"
                size="medium"
                disabled={isDraftLoading || draft == null}
                onClick={handleSubmit}
              >
                작성완료
              </CmsButton>
            </div>
          </div>

          <div className="member-consent-agreement-modal__workspace">
            {isDraftLoading ? (
              <FullscreenSpinner />
            ) : draft != null ? (
              <div className="member-consent-agreement-modal__form-panel">
                <FormEditorLeftPanel
                  paragraphs={draft.paragraphs}
                  titleNumbering={draft.formSettings.titleNumbering}
                  selectedCardId={null}
                  onSelectCard={() => {}}
                  onReorderMiddle={() => {}}
                  updateParagraph={updateParagraph}
                  editorKind="agreement"
                  singleItemListActiveItemId={null}
                  paragraphInteractionMode={paragraphInteractionMode}
                  showEditorChrome={false}
                  structureLockedParagraphIds={agreementConfig?.structureLockedParagraphIds}
                  hideDragHandleForParagraphIds={agreementConfig?.hideDragHandleForParagraphIds}
                  hideParagraphRequiredChrome={false}
                  paragraphBodyOptions={paragraphBodyOptionsWithPayment}
                  agreementClosingFooter={{
                    onSubmit: handleSubmit,
                    submitDisabled: isDraftLoading || draft == null,
                    showSubmitButton: true,
                    showRecipient: true,
                  }}
                />
              </div>
            ) : (
              <p className="member-consent-agreement-modal__error">
                동의서 양식을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.
              </p>
            )}
          </div>
          <div className="full-page-modal__body-bottom" aria-hidden="true" />
        </div>
      </div>
    </TealHeaderModal>
  )
}
