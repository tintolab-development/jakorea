import { useMutation, useQueryClient } from '@tanstack/react-query'
import { adminPermissionFeeGradeToRoleCode } from '@/features/user/api/admin-approval-role'
import { memberQueryKeys } from '@/features/user/api/member-query-keys'
import {
  approveAdminApprovalRequestRemote,
  bulkApproveAdminApprovalRequestsRemote,
  bulkRejectAdminApprovalRequestsRemote,
  rejectAdminApprovalRequestRemote,
  cancelAdminApprovalRemote,
  resetAdminApprovalRequestPendingRemote,
  resendAdminApprovalNotificationRemote,
  type NotificationResendRequestBody,
} from '@/features/user/api/members-api-client'
import { getMemberApiErrorMessage } from '@/features/user/api/get-member-api-error'
import type { InstructorPermissionApprovePayload } from '@/features/user/permission-management/instructor-permission-approve-modal'
import type { InstructorPermissionRejectPayload } from '@/features/user/permission-management/instructor-permission-reject-modal'
import { toInstructorRoleReviewScheduledAt } from '@/features/user/permission-management/lib/instructor-role-review-notify'

function buildApproveBody(payload: InstructorPermissionApprovePayload) {
  const roleCode = adminPermissionFeeGradeToRoleCode(payload.feeGrade)
  const scheduledAt = toInstructorRoleReviewScheduledAt(payload.notifyTiming, payload.scheduledAt)
  return {
    roleCode,
    reason: `CMS 관리자 권한 승인 (${roleCode})`,
    ...(scheduledAt ? { scheduledAt } : {}),
  }
}

function buildApproveReason(payload: InstructorPermissionApprovePayload): string {
  const roleCode = adminPermissionFeeGradeToRoleCode(payload.feeGrade)
  return `CMS 관리자 권한 승인 (${roleCode})`
}

function buildRejectReason(payload: InstructorPermissionRejectPayload): string {
  return payload.rejectionReason?.trim() || 'CMS 관리자 권한 신청 반려'
}

function buildAdminScheduledAt(payload: {
  notifyTiming: InstructorPermissionApprovePayload['notifyTiming']
  scheduledAt?: string
}) {
  return toInstructorRoleReviewScheduledAt(payload.notifyTiming, payload.scheduledAt)
}

export function useAdminApprovalRequestMutations() {
  const queryClient = useQueryClient()

  const invalidateLists = async () => {
    await queryClient.invalidateQueries({
      queryKey: memberQueryKeys.adminApprovalRequests.all(),
    })
  }

  const invalidateDetail = async (adminAccountId: number) => {
    await queryClient.invalidateQueries({
      queryKey: memberQueryKeys.adminApprovalRequests.detail(adminAccountId),
    })
  }

  const approveMutation = useMutation({
    mutationFn: async (input: {
      adminIds: number[]
      payload: InstructorPermissionApprovePayload
    }) => {
      const roleBody = buildApproveBody(input.payload)
      const reason = buildApproveReason(input.payload)

      if (input.adminIds.length === 1) {
        const adminId = input.adminIds[0]
        // BE: APPROVED 시 roleCode 필수 (ADMIN_APPROVAL_ROLE_REQUIRED). 일괄 승인과 동일하게 approve body에 포함.
        await approveAdminApprovalRequestRemote(adminId, {
          reason,
          roleCode: roleBody.roleCode,
          ...(roleBody.scheduledAt ? { scheduledAt: roleBody.scheduledAt } : {}),
        })
        return
      }

      await bulkApproveAdminApprovalRequestsRemote({
        ids: input.adminIds,
        roleCode: roleBody.roleCode,
        reason,
        ...(roleBody.scheduledAt ? { scheduledAt: roleBody.scheduledAt } : {}),
      })
    },
    onSuccess: async (_data, variables) => {
      await invalidateLists()
      await Promise.all(variables.adminIds.map(id => invalidateDetail(id)))
    },
  })

  const rejectMutation = useMutation({
    mutationFn: async (input: {
      adminIds: number[]
      payload: InstructorPermissionRejectPayload
    }) => {
      const reason = buildRejectReason(input.payload)
      const scheduledAt = buildAdminScheduledAt(input.payload)
      if (input.adminIds.length === 1) {
        await rejectAdminApprovalRequestRemote(input.adminIds[0], {
          reason,
          ...(scheduledAt ? { scheduledAt } : {}),
        })
        return
      }
      await bulkRejectAdminApprovalRequestsRemote({
        ids: input.adminIds,
        reason,
        ...(scheduledAt ? { scheduledAt } : {}),
      })
    },
    onSuccess: async (_data, variables) => {
      await invalidateLists()
      await Promise.all(variables.adminIds.map(id => invalidateDetail(id)))
    },
  })

  /** REJECTED 건 「반려 취소」 — reset-pending */
  const resetPendingMutation = useMutation({
    mutationFn: async (input: { adminAccountId: number; reason: string; scheduledAt?: string }) => {
      await resetAdminApprovalRequestPendingRemote(input.adminAccountId, {
        reason: input.reason.trim() || 'CMS 관리자 권한 재검토',
        ...(input.scheduledAt ? { scheduledAt: input.scheduledAt } : {}),
      })
    },
    onSuccess: async (_data, variables) => {
      await invalidateLists()
      await invalidateDetail(variables.adminAccountId)
    },
  })

  /** APPROVED 건 「승인 취소」 — cancel-approval */
  const cancelApprovalMutation = useMutation({
    mutationFn: async (input: { adminAccountId: number; reason: string; scheduledAt?: string }) => {
      await cancelAdminApprovalRemote(input.adminAccountId, {
        reason: input.reason.trim() || 'CMS 관리자 권한 승인 취소',
        ...(input.scheduledAt ? { scheduledAt: input.scheduledAt } : {}),
      })
    },
    onSuccess: async (_data, variables) => {
      await invalidateLists()
      await invalidateDetail(variables.adminAccountId)
    },
  })

  const resendNotificationMutation = useMutation({
    mutationFn: async (input: {
      adminAccountId: number
      notify?: NotificationResendRequestBody
    }) => {
      await resendAdminApprovalNotificationRemote(input.adminAccountId, input.notify)
    },
    onSuccess: async (_data, variables) => {
      await invalidateDetail(variables.adminAccountId)
    },
  })

  return {
    approveMutation,
    rejectMutation,
    resetPendingMutation,
    cancelApprovalMutation,
    resendNotificationMutation,
    getApproveError: (error: unknown) =>
      getMemberApiErrorMessage(error, '관리자 권한 승인에 실패했습니다.'),
    getRejectError: (error: unknown) =>
      getMemberApiErrorMessage(error, '관리자 권한 반려에 실패했습니다.'),
    getResetPendingError: (error: unknown) =>
      getMemberApiErrorMessage(error, '관리자 권한 반려 취소에 실패했습니다.'),
    getCancelApprovalError: (error: unknown) =>
      getMemberApiErrorMessage(error, '관리자 권한 승인 취소에 실패했습니다.'),
    getResendNotificationError: (error: unknown) =>
      getMemberApiErrorMessage(error, '알림 재발송에 실패했습니다.'),
  }
}
