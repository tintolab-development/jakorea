import { useEffect, useState } from 'react'
import { CmsButton } from '@/shared/ui/cms-button'
import { CmsRadio } from '@/shared/ui/cms-radio'
import { CmsInput } from '@/shared/ui/cms-input'
import { ContentModal } from '@/shared/ui/content-modal'
import { useCmsAlert } from '@/shared/ui/cms-alert-modal-provider'
import {
  REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
  REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
} from '@/shared/constants/messages'
import type { UserDetailPermissionRole } from '@/pages/users/user-detail-fullpage-modal'
import type { InstructorPermissionApproveNotifyTiming } from '@/features/user/permission-management/instructor-permission-approve-modal'
import './instructor-permission-approve-modal.css'

type PermissionStatusResetConfirmModalProps = {
  open: boolean
  onCancel: () => void
  onConfirm: (payload: {
    cancellationReason: string
    notifyTiming: InstructorPermissionApproveNotifyTiming
  }) => void
  userDisplayName: string
  permissionRole: UserDetailPermissionRole
  fromStatus: 'APPROVED' | 'REJECTED'
  zIndex?: number
}

export function InstructorPermissionStatusResetConfirmModal({
  open,
  onCancel,
  onConfirm,
  userDisplayName,
  permissionRole,
  fromStatus,
  zIndex,
}: PermissionStatusResetConfirmModalProps) {
  const { showAlert } = useCmsAlert()
  const permissionLabel = permissionRole === 'admin' ? '관리자' : '강사'
  const actionLabel = fromStatus === 'APPROVED' ? '승인 취소' : '반려 취소'
  const normalizedName = userDisplayName.trim() || '회원'
  /** null = 미선택(기본). 고르지 않고 확인하면 필수 항목 안내를 띄운다 */
  const [notifyTiming, setNotifyTiming] =
    useState<InstructorPermissionApproveNotifyTiming | null>(null)
  const [cancellationReason, setCancellationReason] = useState('')
  const [reasonError, setReasonError] = useState('')

  useEffect(() => {
    if (!open) return
    setNotifyTiming(null)
    setCancellationReason('')
    setReasonError('')
  }, [open])

  const handleConfirm = () => {
    const reason = cancellationReason.trim()
    if (!reason) {
      setReasonError('취소 사유를 입력해 주세요.')
      return
    }
    setReasonError('')
    if (notifyTiming == null) {
      showAlert({
        title: REQUIRED_FIELDS_INCOMPLETE_ALERT_TITLE,
        content: REQUIRED_FIELDS_INCOMPLETE_ALERT_MESSAGE,
      })
      return
    }
    onConfirm({ cancellationReason: reason, notifyTiming })
  }

  const description =
    fromStatus === 'APPROVED'
      ? `취소 시 입력하신 취소 사유가 ${permissionLabel}님에게 전달되며, 알림이 발송됩니다.`
      : `취소 시 입력하신 취소 사유가 ${permissionLabel}님에게 전달되며, 알림이 발송됩니다.`

  return (
    <ContentModal
      open={open}
      onCancel={onCancel}
      title={`${permissionLabel} 권한 ${actionLabel} 안내`}
      width={600}
      zIndex={zIndex}
      className="instructor-permission-approve-modal"
      footer={
        <div className="instructor-permission-approve-modal__footer">
          <CmsButton variant="secondary" size="medium" type="button" onClick={onCancel}>
            취소
          </CmsButton>
          <CmsButton
            variant={fromStatus === 'APPROVED' ? 'delete' : 'primary'}
            size="medium"
            type="button"
            onClick={handleConfirm} >
            {actionLabel}
          </CmsButton>
        </div>
      }
    >
      {/* 시안 4427:127147: 제목 「… 안내」, 취소 사유* → 알림 발송* 순서, placeholder 마침표 없음 */}
      <div className="instructor-permission-approve-modal__content">
        <p className="instructor-permission-approve-modal__lead">
          <strong>[{normalizedName}]</strong> {permissionLabel}님의 {permissionLabel} 권한{' '}
          {actionLabel}
          하시겠습니까?
          <br />
          {description}
          <br />
          또한, 해당 {permissionLabel}님은 자동으로 일반 회원(개인 또는 교사)로 처리됩니다.
        </p>

        <div className="instructor-permission-approve-modal__field">
          <span className="instructor-permission-approve-modal__label">
            취소 사유
            <span className="instructor-permission-approve-modal__required">*</span>
          </span>
          <CmsInput
            inputSize="medium"
            width="100%"
            value={cancellationReason}
            onChange={e => {
              setCancellationReason(e.target.value)
              if (reasonError) setReasonError('')
            }}
            placeholder="취소 사유를 입력해 주세요"
            maxLength={500}
          />
          {reasonError ? (
            <span className="instructor-permission-approve-modal__field-error" role="alert">
              {reasonError}
            </span>
          ) : null}
        </div>

        <div className="instructor-permission-approve-modal__field">
          <span className="instructor-permission-approve-modal__label">
            알림 발송
            <span className="instructor-permission-approve-modal__required">*</span>
          </span>
          <CmsRadio.Group
            size="medium"
            value={notifyTiming}
            onChange={e =>
              setNotifyTiming(e.target.value as InstructorPermissionApproveNotifyTiming)
            }
          >
            <CmsRadio value="immediate">즉시</CmsRadio>
            <CmsRadio value="manual">직접 설정</CmsRadio>
          </CmsRadio.Group>
        </div>
      </div>
    </ContentModal>
  )
}
