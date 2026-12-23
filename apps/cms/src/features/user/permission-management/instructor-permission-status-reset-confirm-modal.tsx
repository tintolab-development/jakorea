import { PermissionModal, type PermissionModalPayload } from '@/shared/components/permission-modal'
import type { UserDetailPermissionRole } from '@/pages/users/user-detail-fullpage-modal'
import type { InstructorPermissionApproveNotifyTiming } from '@/features/user/permission-management/instructor-permission-approve-modal'
import { toInstructorRoleReviewScheduledAt } from '@/features/user/permission-management/lib/instructor-role-review-notify'
import './instructor-permission-reject-modal.css'

export type InstructorPermissionStatusResetPayload = {
  cancellationReason: string
  notifyTiming: InstructorPermissionApproveNotifyTiming
  /** 직접 설정일 때만 ISO. 즉시 발송이면 생략 */
  scheduledAt?: string
}

type PermissionStatusResetConfirmModalProps = {
  open: boolean
  onCancel: () => void
  onConfirm: (payload: InstructorPermissionStatusResetPayload) => void
  userDisplayName: string
  permissionRole: UserDetailPermissionRole
  fromStatus: 'APPROVED' | 'REJECTED'
  zIndex?: number
}

/** 시안 4427:127147: 제목 「… 안내」, 취소 사유* → 알림 발송* 순서, placeholder 마침표 없음 */
export function InstructorPermissionStatusResetConfirmModal({
  open,
  onCancel,
  onConfirm,
  userDisplayName,
  permissionRole,
  fromStatus,
  zIndex,
}: PermissionStatusResetConfirmModalProps) {
  const permissionLabel = permissionRole === 'admin' ? '관리자' : '강사'
  const actionLabel = fromStatus === 'APPROVED' ? '승인 취소' : '반려 취소'
  const normalizedName = userDisplayName.trim() || '회원'

  const handleConfirm = (payload: PermissionModalPayload) => {
    const notifyTiming: InstructorPermissionApproveNotifyTiming =
      payload.notifyTiming === 'on_announcement' ? 'immediate' : payload.notifyTiming
    onConfirm({
      cancellationReason: payload.reason,
      notifyTiming,
      scheduledAt: toInstructorRoleReviewScheduledAt(notifyTiming, payload.manualNotifyAt),
    })
  }

  return (
    <PermissionModal
      open={open}
      onCancel={onCancel}
      onConfirm={handleConfirm}
      variant="reject"
      title={`${permissionLabel} 권한 ${actionLabel} 안내`}
      zIndex={zIndex}
      className="instructor-permission-reject-modal"
      confirmEnabledWithoutReason
      notifyTimingOptions="two"
      reasonLabel="취소 사유"
      reasonPlaceholder="취소 사유를 입력해 주세요"
      reasonMaxLength={500}
      confirmLabel={actionLabel}
      confirmVariant={fromStatus === 'APPROVED' ? 'delete' : 'primary'}
      message={[
        `**[${normalizedName}]** ${permissionLabel}님의 ${permissionLabel} 권한 ${actionLabel}하시겠습니까?`,
        `취소 시 입력하신 취소 사유가 ${permissionLabel}님에게 전달되며, 알림이 발송됩니다.`,
        `또한, 해당 ${permissionLabel}님은 자동으로 일반 회원(개인 또는 교사)로 처리됩니다.`,
      ].join('\n')}
    />
  )
}
