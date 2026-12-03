import { useId, useRef, useState } from 'react'
import {
  FILE_DOWNLOAD_PASSWORD_NOT_STORED_MESSAGE,
  FILE_DOWNLOAD_PASSWORD_RULE_MESSAGE,
  fileDownloadPasswordSubmitFieldErrors,
  formatContainedPiiLead,
  isFileDownloadPasswordErrorCode,
  messageForProtectedDownloadErrorCode,
} from '@jakorea/domain/shared/file-download-password'
import { resolveContainedPiiTypes } from '@jakorea/domain/shared/protected-file-download-kinds'
import { getApplicationApiErrorCode } from '@/features/program/lib/application-api-error'
import { PFButton, PFModal, PFText, PFTextInput } from '@/shared/ui'
import { downloadUjatClassAssignmentConsentDocuments } from '../api/client'
import styles from './consent-download-password-modal.module.css'

/** 성범죄경력 조회 동의서·행정정보 공동이용 동의서 — 주민등록번호 포함 */
const CONSENT_PII_LEAD = formatContainedPiiLead(resolveContainedPiiTypes('SEX_OFFENSE_CONSENT'))

export type ConsentDownloadPasswordModalProps = {
  /** 서버가 준 `consentDocumentsDownloadPath` — 팝업이 열린 동안 바뀌지 않는다 */
  downloadPath: string
  onClose: () => void
  /** 암호 오류가 아닌 실패 — 팝업을 닫고 공통 오류 팝업으로 안내 */
  onError: (error: unknown) => void
}

/**
 * 시안 「파일 암호 설정 안내」 popup_medium (14482-67067).
 * 다운로드할 때마다 띄우고, 입력한 암호는 이 팝업 상태에만 둔다 (닫히면 함께 사라진다).
 * 확인 전에는 다운로드 API를 부르지 않는다.
 */
export function ConsentDownloadPasswordModal({
  downloadPath,
  onClose,
  onError,
}: ConsentDownloadPasswordModalProps) {
  const descriptionId = useId()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string>()
  const [confirmError, setConfirmError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)
  /** 연타로 POST가 두 번 나가지 않게 막는다 (state 반영 전 두 번째 클릭) */
  const submittingRef = useRef(false)

  const clearSecrets = () => {
    setPassword('')
    setConfirmPassword('')
  }

  const handleClose = () => {
    if (submittingRef.current) return
    onClose()
  }

  const handleSubmit = async () => {
    if (submittingRef.current) return

    const local = fileDownloadPasswordSubmitFieldErrors(password, confirmPassword)
    setPasswordError(local.password)
    setConfirmError(local.confirm)
    if (local.password || local.confirm) return

    submittingRef.current = true
    setSubmitting(true)
    try {
      await downloadUjatClassAssignmentConsentDocuments({ downloadPath, password })
      clearSecrets()
      onClose()
    } catch (error) {
      clearSecrets()
      const code = getApplicationApiErrorCode(error) ?? undefined
      if (isFileDownloadPasswordErrorCode(code)) {
        setPasswordError(messageForProtectedDownloadErrorCode(code))
        return
      }
      onError(error)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <PFModal
      open
      size="md"
      title="파일 암호 설정 안내"
      mobilePlacement="full"
      ariaDescribedBy={descriptionId}
      onClose={handleClose}
    >
      <div className={styles.guide} id={descriptionId}>
        <PFText as="p" typo="bd-md-rg" color="neutral-warm-600">
          {CONSENT_PII_LEAD}
          <br />
          {FILE_DOWNLOAD_PASSWORD_RULE_MESSAGE}
          <br />
          {FILE_DOWNLOAD_PASSWORD_NOT_STORED_MESSAGE}
        </PFText>
      </div>
      <div className={styles.content}>
        <div className={styles.fields}>
          <PFTextInput
            size="xlarge"
            label="파일 암호"
            type="password"
            placeholder="사용할 암호를 입력해 주세요"
            autoComplete="new-password"
            required
            value={password}
            onValueChange={value => {
              setPassword(value)
              setPasswordError(undefined)
            }}
            error={Boolean(passwordError)}
            message={passwordError}
            messageStatus="error"
          />
          <PFTextInput
            size="xlarge"
            label="파일 암호 확인"
            type="password"
            placeholder="암호를 한 번 더 입력해 주세요"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onValueChange={value => {
              setConfirmPassword(value)
              setConfirmError(undefined)
            }}
            error={Boolean(confirmError)}
            message={confirmError}
            messageStatus="error"
          />
        </div>

        <div className={styles.actions}>
          <PFButton
            type="button"
            variant="secondary"
            size="xlarge"
            disabled={submitting}
            onClick={handleClose}
          >
            취소
          </PFButton>
          <PFButton
            type="button"
            size="xlarge"
            disabled={submitting}
            onClick={() => {
              void handleSubmit()
            }}
          >
            다운로드
          </PFButton>
        </div>
      </div>
    </PFModal>
  )
}
