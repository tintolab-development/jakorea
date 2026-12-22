import { useCallback, useId, useState } from 'react'
import {
  isPasswordRecentlyUsedApiError,
  readLoginApiServerMessage,
  resolveLoginApiFailureAlert,
  usePortalPasswordChangeMutation,
} from '@/features/auth/sign-in'
import { isRemoteApiConfigured } from '@/shared/lib'
import { PLATFORM_ALERT_COPY, type PlatformAlertCopy } from '@/shared/lib/platform-alert-copy'
import { PFAlertModal, PFButton, PFModal, PFText, PFTextInput } from '@/shared/ui'
import { validateSettingsChangePassword } from '../lib/change-password'
import styles from './change-password-modal.module.css'

export type SettingsChangePasswordModalProps = {
  open: boolean
  onClose: () => void
  /** 오른쪽 위 X 닫기 — 로그인 직후 90일 경과 안내 시안에만 있다 */
  showCloseButton?: boolean
}

const EMPTY_FORM = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
}

export function SettingsChangePasswordModal({
  open,
  onClose,
  showCloseButton = false,
}: SettingsChangePasswordModalProps) {
  const descriptionId = useId()
  const passwordChangeMutation = usePortalPasswordChangeMutation()
  const [currentPassword, setCurrentPassword] = useState(EMPTY_FORM.currentPassword)
  const [newPassword, setNewPassword] = useState(EMPTY_FORM.newPassword)
  const [confirmPassword, setConfirmPassword] = useState(EMPTY_FORM.confirmPassword)
  const [currentPasswordError, setCurrentPasswordError] = useState<string>()
  const [newPasswordError, setNewPasswordError] = useState<string>()
  const [confirmPasswordError, setConfirmPasswordError] = useState<string>()
  const [successOpen, setSuccessOpen] = useState(false)
  /** 최근 사용한 비밀번호 재사용 — 시안 「비밀번호 재사용 시」 팝업 */
  const [passwordReusedOpen, setPasswordReusedOpen] = useState(false)
  /** 요청 실패 — 시안 「처리 실패 / 처리 제한 / 네트워크 오류」 팝업 */
  const [errorAlert, setErrorAlert] = useState<PlatformAlertCopy | null>(null)

  const isBusy = passwordChangeMutation.isPending

  const resetForm = () => {
    setCurrentPassword(EMPTY_FORM.currentPassword)
    setNewPassword(EMPTY_FORM.newPassword)
    setConfirmPassword(EMPTY_FORM.confirmPassword)
    setCurrentPasswordError(undefined)
    setNewPasswordError(undefined)
    setConfirmPasswordError(undefined)
  }

  const handleClose = useCallback(() => {
    resetForm()
    onClose()
  }, [onClose])

  const clearFieldErrors = () => {
    setCurrentPasswordError(undefined)
    setNewPasswordError(undefined)
    setConfirmPasswordError(undefined)
  }

  const handleSubmit = async () => {
    if (isBusy) {
      return
    }

    const validation = validateSettingsChangePassword({
      currentPassword,
      newPassword,
      confirmPassword,
    })

    clearFieldErrors()

    if (validation) {
      if (validation.field === 'current') {
        setCurrentPasswordError(validation.message)
      } else if (validation.field === 'new') {
        setNewPasswordError(validation.message)
      } else {
        setConfirmPasswordError(validation.message)
      }
      return
    }

    if (isRemoteApiConfigured()) {
      try {
        await passwordChangeMutation.mutateAsync({
          currentPassword: currentPassword.trim(),
          newPassword: newPassword.trim(),
        })
      } catch (error) {
        if (isPasswordRecentlyUsedApiError(error)) {
          setPasswordReusedOpen(true)
          return
        }
        // 서버 업무 메시지는 화면 문구로, 그 밖의 실패는 시안 공통 팝업으로
        const failureAlert = resolveLoginApiFailureAlert(error)
        if (failureAlert) {
          setErrorAlert(failureAlert)
        } else {
          setCurrentPasswordError(readLoginApiServerMessage(error))
        }
        return
      }
    }

    resetForm()
    onClose()
    setSuccessOpen(true)
  }

  return (
    <>
      <PFModal
        showCloseButton={showCloseButton}
        open={open}
        size="md"
        title="비밀번호 변경"
        mobilePlacement="full"
        ariaDescribedBy={descriptionId}
        onClose={handleClose}
      >
        <div className={styles.guide} id={descriptionId}>
          <PFText as="p" typo="bd-md-rg" color="black" className={styles.guideText}>
            개인정보를 안전하게 보호하기 위해 비밀번호를 주기적(90일)으로 변경해 주세요. <br />
            비밀번호는 8자 이상의 영문, 숫자, 특수문자를 조합하여 사용 가능해요.
          </PFText>{' '}
        </div>
        <div className={styles.content}>
          <div className={styles.fields}>
            <PFTextInput
              size="xlarge"
              label="현재 비밀번호"
              type="password"
              placeholder="현재 비밀번호를 입력해 주세요"
              autoComplete="current-password"
              required
              value={currentPassword}
              onValueChange={value => {
                setCurrentPassword(value)
                setCurrentPasswordError(undefined)
              }}
              error={Boolean(currentPasswordError)}
              message={currentPasswordError}
              messageStatus="error"
            />
            <PFTextInput
              size="xlarge"
              label="새 비밀번호"
              type="password"
              placeholder="변경할 비밀번호를 입력해 주세요"
              autoComplete="new-password"
              required
              value={newPassword}
              onValueChange={value => {
                setNewPassword(value)
                setNewPasswordError(undefined)
              }}
              error={Boolean(newPasswordError)}
              message={newPasswordError}
              messageStatus="error"
            />
            <PFTextInput
              size="xlarge"
              label="새 비밀번호 확인"
              type="password"
              placeholder="변경할 비밀번호를 확인해 주세요"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onValueChange={value => {
                setConfirmPassword(value)
                setConfirmPasswordError(undefined)
              }}
              error={Boolean(confirmPasswordError)}
              message={confirmPasswordError}
              messageStatus="error"
            />
          </div>

          <div className={styles.actions}>
            <PFButton
              type="button"
              variant="secondary"
              size="xlarge"
              disabled={isBusy}
              onClick={handleClose}
            >
              취소
            </PFButton>
            <PFButton
              type="button"
              size="xlarge"
              disabled={isBusy}
              onClick={() => {
                void handleSubmit()
              }}
            >
              수정완료
            </PFButton>
          </div>
        </div>
      </PFModal>
      <PFAlertModal
        open={successOpen}
        title={PLATFORM_ALERT_COPY.passwordChanged.title}
        description={PLATFORM_ALERT_COPY.passwordChanged.description}
        onConfirm={() => setSuccessOpen(false)}
      />
      <PFAlertModal
        open={passwordReusedOpen}
        title={PLATFORM_ALERT_COPY.passwordRecentlyUsed.title}
        description={PLATFORM_ALERT_COPY.passwordRecentlyUsed.description}
        onConfirm={() => setPasswordReusedOpen(false)}
      />
      <PFAlertModal
        open={errorAlert != null}
        title={errorAlert?.title ?? ''}
        description={errorAlert?.description}
        onConfirm={() => setErrorAlert(null)}
      />
    </>
  )
}
