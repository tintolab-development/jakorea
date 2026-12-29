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
  /**
   * 관리자 승인 취소 전용 — 기존 승인 알림 발송 전이면 true.
   * 서버 값이 없거나 알 수 없으면 false(발송 후 문구).
   */
  adminApprovalNotificationPending?: boolean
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
  adminApprovalNotificationPending = false,
  zIndex,
}: PermissionStatusResetConfirmModalProps) {
  const permissionLabel = permissionRole === 'admin' ? '관리자' : '강사'
  const actionLabel = fromStatus === 'APPROVED' ? '승인 취소' : '반려 취소'
  const normalizedName = userDisplayName.trim() || '회원'

  // 시안 4427:127147(발송 전)·16011:87463(발송 후) — 관리자 승인 취소
  const message =
    permissionRole === 'admin' && fromStatus === 'APPROVED'
      ? [
          `**[${normalizedName}]** 님의 관리자 권한 승인을 취소하시겠습니까?`,
          ...(adminApprovalNotificationPending
            ? [
                '취소 시 입력하신 사유가 회원에게 반려 사유로 안내되며, 알림이 발송됩니다.',
                '발송 예정인 승인 알림이 있는 경우, 자동으로 취소되며 해당 건만 발송됩니다.',
              ]
            : [
                '취소 시 입력하신 사유가 회원에게 취소 사유로 안내되며, 알림이 발송됩니다.',
                '해당 회원은 JA 관리자 화면에 대한 접근이 즉시 차단됩니다.',
              ]),
        ].join('\n')
      : [
          `**[${normalizedName}]** ${permissionLabel}님의 ${permissionLabel} 권한 ${actionLabel}하시겠습니까?`,
          `취소 시 입력하신 취소 사유가 ${permissionLabel}님에게 전달되며, 알림이 발송됩니다.`,
          `또한, 해당 ${permissionLabel}님은 자동으로 일반 회원(개인 또는 교사)로 처리됩니다.`,
        ].join('\n')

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
      message={message}
    />
  )
}
