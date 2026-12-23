/**
 * 강사 회원 관리 — 강사 추가 등록 모달
 * - `ContentModal` + `DetailInfoForm` + CMS 입력 컴포넌트 (회원 신규 등록·학교 등록 모달과 동일 계열)
 * - 제출 버튼은 항상 활성(loading 제외). 필수값 미충족 시 alert
 */

import { useEffect, useId, useState, useCallback, type ReactNode } from 'react'
import { Form } from 'antd'
import {
  REQUIRED_CONSENT_DISAGREE_ALERT_TITLE,
  buildRequiredConsentDisagreeAlertMessage,
  collectDisagreedRequiredConsentLabels,
  hasUnsetConsentSelections,
} from '@jakorea/domain/shared/required-consent-alert'
import {
  INSTRUCTOR_CONSENT_DOCUMENT_ITEMS,
  INSTRUCTOR_CONSENT_RADIO_ITEMS,
  INSTRUCTOR_REGISTER_ALL_CONSENT_KEYS,
} from '@jakorea/domain/instructor/consent'
import { getInstructorRequiredConsentAgreeKeys } from '@jakorea/domain/instructor/form-layout'
import { isBirthDateInputIncomplete, isValidBirthDateFormValue } from '@/shared/ui/date-text-input'
import { CmsButton, ContentModal, showRegisterCompletedAlert } from '@/shared/ui'
import { CloseOnHistoryBackScope, useCloseOnHistoryBack } from '@/shared/hooks/use-close-on-history-back'
import { useCmsAlert } from '@/shared/ui/cms-alert-modal-provider'
import { CMS_ALERT_MODAL_Z_INDEX } from '@/shared/constants/modal-z-index'
import {
  REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
  REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
} from '@/shared/constants/messages'
import { isValidKoreanPhoneNumber } from '@/shared/utils/phone-validation'
import { isCrimeConsentReadyForSubmit } from '@/features/user/api/attach-filled-documents'
import { collectCmsInstructorRegisterValidation } from '@/features/user/shared/lib/validate-cms-instructor-register'
import { JaGradeEvaluationModal } from '@/features/user/detail/ui/modal/ja-grade-evaluation-modal'
import {
  EMPTY_CAREER,
  INITIAL_VALUES,
  InstructorProfileFormBody,
  TEACHER_INFO_CONSENT_FIELD,
  mergeInstructorRegisterFormValues,
  type CareerRow,
  type InstructorRegisterModalFormValues,
} from '@/features/user/shared/ui/instructor-profile-form'
import type { InstructorConsentFieldKey } from '@/features/user/shared/lib/instructor-consent-field-map'
import {
  createEmptyMemberRegisterConsentWriteSnapshots,
  type MemberConsentAgreementDraftSnapshot,
  type MemberConsentCrimeDraftSnapshot,
  type MemberRegisterConsentWriteSnapshots,
} from '@/features/user/shared/lib/member-register-consent-write-snapshot'
import './instructor-register-modal.css'

export type { InstructorRegisterModalFormValues } from '@/features/user/shared/ui/instructor-profile-form'

const FORM_ID = 'cms-instructor-register-modal-form'

const INSTRUCTOR_REGISTER_REQUIRED_CONSENT_AGREE_KEYS =
  getInstructorRequiredConsentAgreeKeys('cmsRegister')

const INSTRUCTOR_REGISTER_REQUIRED_CONSENT_FIELDS = [
  ...INSTRUCTOR_CONSENT_RADIO_ITEMS,
  ...INSTRUCTOR_CONSENT_DOCUMENT_ITEMS,
].filter(item =>
  INSTRUCTOR_REGISTER_REQUIRED_CONSENT_AGREE_KEYS.includes(item.key)
)

const CRIME_CONSENT_EVIDENCE_REQUIRED_ALERT_MESSAGE = '성범죄경력 조회 동의서 파일을 첨부해 주세요.'

export interface InstructorRegisterModalProps {
  open: boolean
  onClose: () => void
  onSubmit?: (
    values: InstructorRegisterModalFormValues,
    snapshots: MemberRegisterConsentWriteSnapshots
  ) => Promise<void>
  loading?: boolean
}

function validateInstructorRegister(values: InstructorRegisterModalFormValues) {
  return collectCmsInstructorRegisterValidation(values, {
    isBirthDateIncomplete: isBirthDateInputIncomplete,
    isBirthDateValid: isValidBirthDateFormValue,
    isPhoneValid: isValidKoreanPhoneNumber,
  })
}

function showRegisterAlert(
  showAlert: ReturnType<typeof useCmsAlert>['showAlert'],
  content: ReactNode,
  title = '안내'
) {
  showAlert({
    title,
    content,
    zIndex: CMS_ALERT_MODAL_Z_INDEX,
  })
}

export function InstructorRegisterModal({
  open,
  onClose,
  onSubmit,
  loading = false,
}: InstructorRegisterModalProps) {
  const { showAlert } = useCmsAlert()
  const [form] = Form.useForm<InstructorRegisterModalFormValues>()
  const [formBodyKey, setFormBodyKey] = useState(0)
  const [jaGradeEvaluationOpen, setJaGradeEvaluationOpen] = useState(false)
  const [consentWriteSnapshots, setConsentWriteSnapshots] =
    useState<MemberRegisterConsentWriteSnapshots>(createEmptyMemberRegisterConsentWriteSnapshots)
  const registerDraftId = useId()
  const careerLevel = Form.useWatch('careerLevel', form) ?? 'new'
  useCloseOnHistoryBack(open, onClose)
  useCloseOnHistoryBack(open && jaGradeEvaluationOpen, () => setJaGradeEvaluationOpen(false))

  useEffect(() => {
    if (open) {
      form.setFieldsValue(INITIAL_VALUES)
      setFormBodyKey(key => key + 1)
      setJaGradeEvaluationOpen(false)
      setConsentWriteSnapshots(createEmptyMemberRegisterConsentWriteSnapshots())
    }
  }, [open, form])

  /** 신입: 경력 행 숨김·데이터 비움 / 경력: 최소 1행 노출 */
  useEffect(() => {
    if (!open) return
    if (careerLevel === 'new') {
      form.setFieldValue('careers', [])
    } else if (careerLevel === 'experienced') {
      const current = form.getFieldValue('careers') as CareerRow[] | undefined
      if (!current?.length) {
        form.setFieldValue('careers', [{ ...EMPTY_CAREER }])
      }
    }
  }, [open, careerLevel, form])

  const handleFinish = async (values: InstructorRegisterModalFormValues) => {
    try {
      if (onSubmit) {
        await onSubmit(values, consentWriteSnapshots)
      }
      form.resetFields()
      onClose()
      showRegisterCompletedAlert()
    } catch {
      /* 부모에서 에러 처리 시 모달 유지 */
    }
  }

  const handleSubmitAttempt = (rawValues: InstructorRegisterModalFormValues) => {
    try {
      const values = mergeInstructorRegisterFormValues(rawValues)

      const isTeacherMember = values.memberType === 'school_teacher'

      if (
        hasUnsetConsentSelections(values, [
          ...INSTRUCTOR_REGISTER_ALL_CONSENT_KEYS,
          ...(isTeacherMember ? [TEACHER_INFO_CONSENT_FIELD.key] : []),
        ])
      ) {
        showRegisterAlert(
          showAlert,
          REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
          REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE
        )
        return
      }

      const disagreedRequiredLabels = collectDisagreedRequiredConsentLabels(
        values,
        [
          ...INSTRUCTOR_REGISTER_REQUIRED_CONSENT_FIELDS,
          ...(isTeacherMember ? [TEACHER_INFO_CONSENT_FIELD] : []),
        ]
      )
      if (disagreedRequiredLabels.length > 0) {
        showRegisterAlert(
          showAlert,
          buildRequiredConsentDisagreeAlertMessage(disagreedRequiredLabels),
          REQUIRED_CONSENT_DISAGREE_ALERT_TITLE
        )
        return
      }

      if (
        values.consentSexOffenseCheck === 'agree' &&
        !isCrimeConsentReadyForSubmit(consentWriteSnapshots.crimeByFieldKey.consentSexOffenseCheck)
      ) {
        showRegisterAlert(showAlert, CRIME_CONSENT_EVIDENCE_REQUIRED_ALERT_MESSAGE)
        return
      }

      const { missingRequired, formatMessages } = validateInstructorRegister(values)
      if (missingRequired) {
        showRegisterAlert(
          showAlert,
          REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
          REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE
        )
        return
      }
      if (formatMessages.length > 0) {
        showRegisterAlert(showAlert, formatMessages[0])
        return
      }
      void handleFinish(values)
    } catch {
      showRegisterAlert(
        showAlert,
        REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
        REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE
      )
    }
  }

  const handleRegisterClick = () => {
    form.submit()
  }

  const handleSaveConsentAgreementSnapshot = useCallback(
    (fieldKey: InstructorConsentFieldKey, snapshot: MemberConsentAgreementDraftSnapshot) => {
      setConsentWriteSnapshots(prev => ({
        ...prev,
        agreementByFieldKey: { ...prev.agreementByFieldKey, [fieldKey]: snapshot },
      }))
    },
    []
  )

  const handleSaveConsentCrimeSnapshot = useCallback(
    (fieldKey: InstructorConsentFieldKey, snapshot: MemberConsentCrimeDraftSnapshot) => {
      setConsentWriteSnapshots(prev => ({
        ...prev,
        crimeByFieldKey: { ...prev.crimeByFieldKey, [fieldKey]: snapshot },
      }))
    },
    []
  )

  return (
    <CloseOnHistoryBackScope value>
      <ContentModal
        open={open}
        onCancel={onClose}
        title="강사 신규 등록"
        width={1200}
        className="instructor-register-modal"
        titleBodyGap="section"
        footer={
          <>
            <CmsButton
              variant="secondary"
              size="medium"
              type="button"
              onClick={onClose}
              disabled={loading} >
              취소
            </CmsButton>
            <CmsButton
              variant="primary"
              size="medium"
              type="button"
              onClick={handleRegisterClick}
              loading={loading}
              disabled={loading} >
              신규 등록
            </CmsButton>
          </>
        }
      >
        <Form<InstructorRegisterModalFormValues>
          id={FORM_ID}
          form={form}
          layout="vertical"
          initialValues={INITIAL_VALUES}
          requiredMark={false}
          onFinish={handleSubmitAttempt}
        >
          <InstructorProfileFormBody
            key={formBodyKey}
            form={form}
            onOpenJaGradeEvaluation={() => setJaGradeEvaluationOpen(true)}
            consentWriteSnapshots={consentWriteSnapshots}
            onSaveConsentAgreementSnapshot={handleSaveConsentAgreementSnapshot}
            onSaveConsentCrimeSnapshot={handleSaveConsentCrimeSnapshot}
          />
        </Form>
        <JaGradeEvaluationModal
          open={jaGradeEvaluationOpen}
          instructorMemberId={null}
          instructorUserId={`instructor-register-draft:${registerDraftId}:${formBodyKey}`}
          persistMode="localOnly"
          restoreStoredDraft={false}
          onClose={() => setJaGradeEvaluationOpen(false)}
          onComplete={({ grade, jaEvaluation }) => {
            form.setFieldValue('jaEvaluationGrade', grade)
            form.setFieldValue('jaEvaluationInput', jaEvaluation)
            setJaGradeEvaluationOpen(false)
          }}
        />
      </ContentModal>
    </CloseOnHistoryBackScope>
  )
}
