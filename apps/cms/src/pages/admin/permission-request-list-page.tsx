/**
 * 권한 승인 — 강사·관리자 탭, 회원 권한 신청 목록
 */

import { showNotificationResendRequestFailedAlert } from '@/shared/ui/show-notification-resend-request-failed-alert'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useNavigateToAncestor } from '@/shared/hooks/use-history-ancestor-navigation'
import { CmsTextTabs } from '@/shared/ui/cms-text-tabs'
import { showApplicationRejectionCompletedAlert } from '@/shared/ui/show-application-rejection-completed-alert'
import '@/shared/ui/detail-fullpage-modal.css'
import type { User } from '@/types/user'
import { updateMockUserById } from '@/entities/user/api/user-service'
import type { MemberPermissionApplicationRow } from '@/types/member-permission-application'
import {
  MembersPermissionList,
  type MembersPermissionListHandle,
} from '@/features/user/permission-management/members-permission-list'
import { mapPermissionApplicationRowToDetailUser } from '@/features/user/permission-management/lib/map-permission-application-row-to-detail-user'
import { mapInstructorRoleRequestDetailToUser } from '@/features/user/api/map-instructor-role-request-detail-to-user'
import { mapAdminAccountDetailToUser } from '@/features/user/api/map-admin-account-detail-to-user'
import { useInstructorRoleRequestDetailQuery } from '@/features/user/api/hooks/use-instructor-role-request-detail-query'
import { useAdminApprovalRequestDetailQuery } from '@/features/user/api/hooks/use-admin-approval-request-detail-query'
import {
  InstructorPermissionApproveModal,
  type InstructorPermissionApprovePayload,
} from '@/features/user/permission-management/instructor-permission-approve-modal'
import {
  InstructorPermissionRejectModal,
  type InstructorPermissionRejectPayload,
} from '@/features/user/permission-management/instructor-permission-reject-modal'
import { InstructorPermissionApprovedCompleteModal } from '@/features/user/permission-management/instructor-permission-approved-complete-modal'
import {
  InstructorPermissionStatusResetConfirmModal,
  type InstructorPermissionStatusResetPayload,
} from '@/features/user/permission-management/instructor-permission-status-reset-confirm-modal'
import {
  InstructorPermissionCancelApprovalModal,
  type InstructorPermissionCancelApprovalPayload,
} from '@/features/user/permission-management/instructor-permission-cancel-approval-modal'
import { resolveApprovalCancelModalCase } from '@/features/user/api/lib/approval-notification-case'
import { INSTRUCTOR_PERMISSION_CANCEL_APPROVAL_UNKNOWN_CASE_ALERT } from '@/features/user/permission-management/lib/instructor-permission-cancel-approval-copy'
import { resolveInstructorCancelApprovalBlockedAlert } from '@/features/user/permission-management/lib/instructor-permission-cancel-approval-blocked'
import { PermissionNotificationResendModal } from '@/features/user/permission-management/permission-notification-resend-modal'
import {
  mapPermissionApprovalStatusForResend,
  resolvePermissionNotificationResendSentAt,
  toPermissionNotificationResendNotifyOptions,
  type PermissionNotificationResendApprovalStatus,
} from '@/features/user/permission-management/lib/permission-notification-resend'
import { UserDetailFullPageModal } from '@/pages/users/user-detail-fullpage-modal'
import type { UserDetailPermissionRole } from '@/pages/users/user-detail-fullpage-modal'
import type { PermissionModalPayload } from '@/shared/components/permission-modal'
import {
  NOTIFY_TIMING_CAPABILITY,
  isNotifyTimingSupported,
} from '@/shared/lib/notify-timing-capability'
import { toScheduledOnlyNotifyTiming } from '@/features/program/general/lib/application-decision-notify-timing'
import {
  isAdminPermissionTagVariant,
  type AdminPermissionTagVariant,
} from '@/features/user/shared/lib/admin-permission-display'
import { applyInstructorPermissionRevokedToUser } from '@/features/user/shared/lib/apply-instructor-permission-revoked'
import {
  isInstructorPermissionRevoked,
} from '@/features/user/shared/lib/member-list-display'
import { markInstructorPermissionRevoked } from '@/features/user/shared/lib/revoked-instructor-overlay'
import {
  isAdminApprovalRequestsRemoteEnabled,
  isInstructorRoleRequestsRemoteEnabled,
} from '@/features/user/api/member-remote-capabilities'
import { useInstructorRoleRequestMutations } from '@/features/user/api/hooks/use-instructor-role-request-mutations'
import { useAdminApprovalRequestMutations } from '@/features/user/api/hooks/use-admin-approval-request-mutations'
import { showActionFailedAlertUnlessShown } from '@/shared/lib/show-action-failed-alert'
import { handleError } from '@/shared/utils/error-handler'
import { showNotificationResendRequestCompletedAlert, useCmsAlert } from '@/shared/ui'
import {
  canAdminAction,
  canNavigateBackInAppHistory,
  guardAdminAction,
  showAdminAccessDeniedAlert,
} from '@/shared/lib/admin-role-policy'
import { useSessionAdminRoleCode } from '@/shared/lib/use-session-admin-role-code'
import './permission-request-page.css'

const INSTRUCTOR_PERMISSION_APPROVE_MODAL_Z = 1150
/** 풀페이지 회원 상세(권한 모드) 위에도 반려 확인이 보이도록 여유 있게 */
const INSTRUCTOR_PERMISSION_REJECT_MODAL_Z = 2100
const INSTRUCTOR_PERMISSION_APPROVED_COMPLETE_MODAL_Z = 1160
const PERMISSION_STATUS_RESET_CONFIRM_MODAL_Z = 1160
const INSTRUCTOR_PERMISSION_CANCEL_APPROVAL_MODAL_Z = 2100
const PERMISSION_NOTIFICATION_RESEND_MODAL_Z = 2100

/** 권한 승인 — 회원 풀페이지 상세 URL (`replace: false`로 열어 뒤로가기 복귀) */
const PR_DETAIL_USER = 'pr_detail_user'
const PR_DETAIL_ROLE = 'pr_detail_role'
/** 목록 없이 상세 GET — adminAccountId 또는 instructor requestId */
const PR_DETAIL_REQUEST = 'pr_detail_request'

type PermissionListTabKey = 'instructor' | 'admin'

function resolveInitialPermissionListTab(searchParams: URLSearchParams): PermissionListTabKey {
  const role = searchParams.get(PR_DETAIL_ROLE)
  return role === 'admin' ? 'admin' : 'instructor'
}

function acquirePermissionReviewLock(lock: { current: boolean }): boolean {
  if (lock.current) return false
  lock.current = true
  return true
}

function parsePermissionDetailRequestId(raw: string | null): number | undefined {
  const trimmed = raw?.trim()
  if (!trimmed) return undefined
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : undefined
}

function createPermissionDetailStubRow(
  permissionRole: UserDetailPermissionRole,
  userId: string,
  requestId: number
): MemberPermissionApplicationRow {
  const appliedAt = new Date().toISOString()
  if (permissionRole === 'admin') {
    return {
      id: `aa-${requestId}`,
      requestId,
      adminId: requestId,
      userId,
      name: '-',
      phone: '',
      email: '',
      memberCategory: 'ADMIN',
      applicationTypeLabel: '-',
      approvalStatus: 'PENDING',
      appliedAt,
    }
  }
  return {
    id: `ir-${requestId}`,
    requestId,
    userId,
    name: '-',
    phone: '',
    email: '',
    memberCategory: 'INSTRUCTOR',
    applicationTypeLabel: '-',
    approvalStatus: 'PENDING',
    appliedAt,
  }
}

type InstructorApproveModalState =
  | {
      variant: 'single'
      userId: string
      requestId?: number
      displayName: string
      source: 'list' | 'detail'
    }
  | {
      variant: 'bulk'
      userIds: string[]
      requestIds?: number[]
      memberCount: number
      /** 강사 일괄 승인 — 대표(첫) 회원명 `[이름] 님 외 N명` */
      displayName?: string
      source: 'list'
    }

type InstructorApprovedCompleteState =
  | { variant: 'single'; displayName: string; source: 'list' | 'detail' }
  | { variant: 'bulk'; memberCount: number; source: 'list' }

type InstructorRejectModalState =
  | {
      variant: 'single'
      userId: string
      requestId?: number
      displayName: string
      source: 'list' | 'detail'
    }
  | {
      variant: 'bulk'
      userIds: string[]
      requestIds?: number[]
      memberCount: number
      displayName: string
      source: 'list'
    }

type AdminApproveModalState = InstructorApproveModalState
type AdminRejectModalState = InstructorRejectModalState
type AdminApprovedCompleteState =
  | {
      variant: 'single'
      displayName: string
      source: 'list' | 'detail'
      approvedPermissionVariant: AdminPermissionTagVariant
    }
  | {
      variant: 'bulk'
      memberCount: number
      source: 'list'
      approvedPermissionVariant: AdminPermissionTagVariant
    }
type PermissionStatusResetConfirmState = {
  userId: string
  displayName: string
  permissionRole: UserDetailPermissionRole
  fromStatus: 'APPROVED' | 'REJECTED'
  /** 관리자 승인 취소 — 기존 승인 알림 발송 전 여부 */
  adminApprovalNotificationPending?: boolean
}

type InstructorCancelApprovalModalState = {
  userId: string
  displayName: string
  modalCase: 'CASE_1' | 'CASE_2'
}

type PermissionNotificationResendModalState = {
  userId: string
  displayName: string
  permissionRole: UserDetailPermissionRole
  approvalStatus: PermissionNotificationResendApprovalStatus
}

function resolveInstructorMemberIdForRevoke(
  userId: string,
  detailUser: Omit<User, 'password'> | null,
  detailTargetRow: MemberPermissionApplicationRow | null,
  listRef: React.RefObject<MembersPermissionListHandle | null>
): number | undefined {
  return (
    detailUser?.memberId ??
    detailTargetRow?.memberId ??
    listRef.current?.getRowForUser(userId)?.memberId
  )
}
function resolvePermissionDetailRequestId(
  permissionRole: UserDetailPermissionRole,
  userId: string,
  detailUser: Omit<User, 'password'> | null,
  listRef: React.RefObject<MembersPermissionListHandle | null>
): number | undefined {
  if (permissionRole === 'instructor') {
    return detailUser?.instructorRoleRequestId ?? listRef.current?.getRequestIdForUser(userId)
  }
  if (permissionRole === 'admin') {
    return detailUser?.adminAccountId ?? listRef.current?.getRequestIdForUser(userId)
  }
  return undefined
}

export function PermissionRequestListPage() {
  const { showAlert } = useCmsAlert()
  const roleCode = useSessionAdminRoleCode()
  const [searchParams, setSearchParams] = useSearchParams()
  const instructorListRef = useRef<MembersPermissionListHandle>(null)
  const adminListRef = useRef<MembersPermissionListHandle>(null)
  const permissionReviewInFlightRef = useRef(false)
  const instructorRemote = isInstructorRoleRequestsRemoteEnabled()
  const adminRemote = isAdminApprovalRequestsRemoteEnabled()
  const {
    approveMutation,
    rejectMutation,
    resetPendingMutation,
    revokeMutation,
    resendNotificationMutation,
    getApproveError,
    getRejectError,
    getResetPendingError,
    getRevokeError,
    getResendNotificationError,
  } = useInstructorRoleRequestMutations()
  const {
    approveMutation: adminApproveMutation,
    rejectMutation: adminRejectMutation,
    resetPendingMutation: adminResetPendingMutation,
    cancelApprovalMutation: adminCancelApprovalMutation,
    resendNotificationMutation: adminResendNotificationMutation,
    getApproveError: getAdminApproveError,
    getRejectError: getAdminRejectError,
    getResetPendingError: getAdminResetPendingError,
    getCancelApprovalError: getAdminCancelApprovalError,
    getResendNotificationError: getAdminResendNotificationError,
  } = useAdminApprovalRequestMutations()

  /** 권한 승인 > 관리자 탭(목록·상세)은 Master 전용(권한 설정 V1.2 '관리자 권한 승인·권한 설정 화면') */
  const canViewAdminPermissionRequests = canAdminAction({ roleCode, action: 'adminAccountManage' })

  const urlPermissionRole = useMemo((): UserDetailPermissionRole | null => {
    const r = searchParams.get(PR_DETAIL_ROLE)
    if (r === 'admin') return canViewAdminPermissionRequests ? r : null
    return r === 'instructor' ? r : null
  }, [searchParams, canViewAdminPermissionRequests])

  /**
   * 관리자 탭(Master 전용) 주소로 직접 들어온 경우 — 강사 탭으로 조용히 바꾸지 않고
   * 접근 불가 안내 뒤 이전 화면(없으면 홈)으로 돌려보낸다. 레이아웃의 화면 단위 가드와 같은 동작.
   */
  const adminDetailUrlBlocked =
    !canViewAdminPermissionRequests && searchParams.get(PR_DETAIL_ROLE) === 'admin'
  const navigate = useNavigate()
  const adminDetailUrlDeniedNotifiedRef = useRef(false)

  useEffect(() => {
    if (!adminDetailUrlBlocked) {
      adminDetailUrlDeniedNotifiedRef.current = false
      return
    }
    if (adminDetailUrlDeniedNotifiedRef.current) return
    adminDetailUrlDeniedNotifiedRef.current = true
    const leaveBlockedScreen = () => {
      if (typeof window !== 'undefined' && canNavigateBackInAppHistory(window.history.state)) {
        navigate(-1)
        return
      }
      navigate('/', { replace: true })
    }
    const shown = showAdminAccessDeniedAlert({ onConfirm: leaveBlockedScreen })
    if (!shown) leaveBlockedScreen()
  }, [adminDetailUrlBlocked, navigate])

  const detailUserId = useMemo(() => {
    const id = searchParams.get(PR_DETAIL_USER)?.trim()
    return id && id.length > 0 ? id : null
  }, [searchParams])

  const detailRequestIdFromUrl = useMemo(
    () => parsePermissionDetailRequestId(searchParams.get(PR_DETAIL_REQUEST)),
    [searchParams]
  )

  const detailOpen = detailUserId != null && urlPermissionRole != null
  const permissionRole = urlPermissionRole
  const [instructorApproveModal, setInstructorApproveModal] =
    useState<InstructorApproveModalState | null>(null)
  const [instructorApprovedComplete, setInstructorApprovedComplete] =
    useState<InstructorApprovedCompleteState | null>(null)
  const [instructorRejectModal, setInstructorRejectModal] =
    useState<InstructorRejectModalState | null>(null)
  const [adminApproveModal, setAdminApproveModal] = useState<AdminApproveModalState | null>(null)
  const [adminRejectModal, setAdminRejectModal] = useState<AdminRejectModalState | null>(null)
  const [adminApprovedComplete, setAdminApprovedComplete] =
    useState<AdminApprovedCompleteState | null>(null)
  const [permissionStatusResetConfirm, setPermissionStatusResetConfirm] =
    useState<PermissionStatusResetConfirmState | null>(null)
  const [instructorCancelApproval, setInstructorCancelApproval] =
    useState<InstructorCancelApprovalModalState | null>(null)
  const [permissionNotificationResend, setPermissionNotificationResend] =
    useState<PermissionNotificationResendModalState | null>(null)
  const [activeListTab, setActiveListTab] = useState<PermissionListTabKey>(() =>
    resolveInitialPermissionListTab(searchParams)
  )
  const [detailTargetRow, setDetailTargetRow] = useState<MemberPermissionApplicationRow | null>(
    null
  )

  useEffect(() => {
    if (urlPermissionRole === 'admin') {
      setActiveListTab('admin')
    } else if (urlPermissionRole === 'instructor') {
      setActiveListTab('instructor')
    }
  }, [urlPermissionRole])
  /** revoke 직후 React 리렌더용 — BE 신청 row는 APPROVED 이력으로 남을 수 있음 */
  const [revokedInstructorSessionKeys, setRevokedInstructorSessionKeys] = useState(
    () => new Set<string>()
  )

  const detailInstructorRequestId =
    permissionRole === 'instructor'
      ? (detailTargetRow?.requestId ?? detailRequestIdFromUrl)
      : undefined
  const detailAdminAccountId =
    permissionRole === 'admin'
      ? (detailTargetRow?.requestId ?? detailTargetRow?.adminId ?? detailRequestIdFromUrl)
      : undefined

  const resolvedDetailTargetRow = useMemo((): MemberPermissionApplicationRow | null => {
    if (detailTargetRow) return detailTargetRow
    if (!detailOpen || !detailUserId || !permissionRole) return null
    const requestId =
      permissionRole === 'admin'
        ? detailAdminAccountId
        : permissionRole === 'instructor'
          ? detailInstructorRequestId
          : undefined
    if (requestId == null) return null
    return createPermissionDetailStubRow(permissionRole, detailUserId, requestId)
  }, [
    detailAdminAccountId,
    detailInstructorRequestId,
    detailOpen,
    detailTargetRow,
    detailUserId,
    permissionRole,
  ])

  const instructorDetailQuery = useInstructorRoleRequestDetailQuery(
    detailInstructorRequestId,
    detailOpen && permissionRole === 'instructor'
  )
  const adminDetailQuery = useAdminApprovalRequestDetailQuery(
    detailAdminAccountId,
    detailOpen && permissionRole === 'admin'
  )
  const refetchAdminDetail = adminDetailQuery.refetch
  const adminCancelCaseLookupInFlightRef = useRef(false)

  const detailUser = useMemo((): Omit<User, 'password'> | null => {
    if (!detailOpen || !resolvedDetailTargetRow || !permissionRole) return null

    const withRevokedSession = (user: Omit<User, 'password'>): Omit<User, 'password'> => {
      const sessionRevoked =
        revokedInstructorSessionKeys.has(user.id) ||
        (user.memberId != null && revokedInstructorSessionKeys.has(String(user.memberId)))
      if (sessionRevoked || isInstructorPermissionRevoked(user)) {
        return applyInstructorPermissionRevokedToUser(user)
      }
      return user
    }

    if (permissionRole === 'instructor') {
      if (instructorRemote) {
        if (instructorDetailQuery.isLoading) return null
        if (instructorDetailQuery.data) {
          return withRevokedSession(
            mapInstructorRoleRequestDetailToUser(instructorDetailQuery.data, {
              fallbackId: resolvedDetailTargetRow.userId,
            })
          )
        }
        if (instructorDetailQuery.isError) {
          return withRevokedSession(
            mapPermissionApplicationRowToDetailUser(resolvedDetailTargetRow, 'instructor')
          )
        }
        return null
      }
      return withRevokedSession(
        mapPermissionApplicationRowToDetailUser(resolvedDetailTargetRow, 'instructor')
      )
    }

    if (adminRemote) {
      if (adminDetailQuery.isLoading) return null
      if (adminDetailQuery.data) {
        return mapAdminAccountDetailToUser(adminDetailQuery.data, {
          fallbackId: resolvedDetailTargetRow.userId,
        })
      }
      if (adminDetailQuery.isError) {
        return mapPermissionApplicationRowToDetailUser(resolvedDetailTargetRow, 'admin')
      }
      return null
    }
    return mapPermissionApplicationRowToDetailUser(resolvedDetailTargetRow, 'admin')
  }, [
    adminDetailQuery.data,
    adminDetailQuery.isError,
    adminDetailQuery.isLoading,
    adminRemote,
    detailOpen,
    resolvedDetailTargetRow,
    instructorDetailQuery.data,
    instructorDetailQuery.isError,
    instructorDetailQuery.isLoading,
    instructorRemote,
    permissionRole,
    revokedInstructorSessionKeys,
  ])

  useEffect(() => {
    if (instructorDetailQuery.isError) {
      handleError(instructorDetailQuery.error, {
        defaultMessage: '권한 신청 상세를 불러오지 못했습니다. 목록 정보로 표시합니다.',
      })
    }
  }, [instructorDetailQuery.error, instructorDetailQuery.isError])

  useEffect(() => {
    if (adminDetailQuery.isError) {
      handleError(adminDetailQuery.error, {
        defaultMessage: '관리자 권한 신청 상세를 불러오지 못했습니다. 목록 정보로 표시합니다.',
      })
    }
  }, [adminDetailQuery.error, adminDetailQuery.isError])

  const basicInfoEntrySource = useMemo(() => {
    if (!permissionRole) return undefined
    return permissionRole === 'admin' ? ('admin' as const) : ('instructor' as const)
  }, [permissionRole])

  const applyDetailRow = useCallback((row: MemberPermissionApplicationRow) => {
    setDetailTargetRow(row)
  }, [])

  const handleOpenUserDetail = useCallback(
    (userId: string, role: UserDetailPermissionRole, row: MemberPermissionApplicationRow) => {
      applyDetailRow(row)
      const requestId = row.requestId ?? row.adminId
      setSearchParams(
        prev => {
          const next = new URLSearchParams(prev)
          next.set(PR_DETAIL_USER, userId)
          next.set(PR_DETAIL_ROLE, role)
          if (requestId != null) {
            next.set(PR_DETAIL_REQUEST, String(requestId))
          } else {
            next.delete(PR_DETAIL_REQUEST)
          }
          return next
        },
        { replace: false }
      )
      if (role === 'admin') {
        setActiveListTab('admin')
      } else {
        setActiveListTab('instructor')
      }
    },
    [applyDetailRow, setSearchParams]
  )

  const handleResolveDetailRow = useCallback(
    (row: MemberPermissionApplicationRow) => {
      if (!urlPermissionRole) return
      applyDetailRow(row)
      const requestId = row.requestId ?? row.adminId
      if (requestId == null) return
      setSearchParams(
        prev => {
          if (prev.get(PR_DETAIL_REQUEST) === String(requestId)) return prev
          const next = new URLSearchParams(prev)
          next.set(PR_DETAIL_REQUEST, String(requestId))
          return next
        },
        { replace: true }
      )
    },
    [applyDetailRow, setSearchParams, urlPermissionRole]
  )

  const { toSearch: navigateToAncestorSearch } = useNavigateToAncestor()

  /** 상세 닫기 — 목록 엔트리가 history에 있으면 뒤로, 없으면 replace */
  const handleCloseDetail = useCallback(() => {
    setDetailTargetRow(null)
    navigateToAncestorSearch(prev => {
      const next = new URLSearchParams(prev)
      next.delete(PR_DETAIL_USER)
      next.delete(PR_DETAIL_ROLE)
      next.delete(PR_DETAIL_REQUEST)
      return next
    })
  }, [navigateToAncestorSearch])

  const handlePermissionApprove = useCallback(
    (ctx: { userId: string; permissionRole: UserDetailPermissionRole }) => {
      if (ctx.permissionRole === 'instructor') {
        if (!guardAdminAction({ roleCode, action: 'approve' })) return
        const name = detailUser?.name?.trim() || '회원'
        setAdminApproveModal(null)
        setAdminRejectModal(null)
        setInstructorRejectModal(null)
        setInstructorApproveModal({
          variant: 'single',
          userId: ctx.userId,
          requestId: resolvePermissionDetailRequestId(
            'instructor',
            ctx.userId,
            detailUser,
            instructorListRef
          ),
          displayName: name,
          source: 'detail',
        })
        return
      }
      if (ctx.permissionRole === 'admin') {
        if (
          !guardAdminAction({
            roleCode,
            action: 'approve',
            screen: 'admin-permission-approval',
          })
        ) {
          return
        }
        const name = detailUser?.name?.trim() || '회원'
        setInstructorApproveModal(null)
        setInstructorRejectModal(null)
        setAdminRejectModal(null)
        setAdminApproveModal({
          variant: 'single',
          userId: ctx.userId,
          requestId: resolvePermissionDetailRequestId(
            'admin',
            ctx.userId,
            detailUser,
            adminListRef
          ),
          displayName: name,
          source: 'detail',
        })
        return
      }
      const nowIso = new Date().toISOString()
      updateMockUserById(ctx.userId, {
        permissionApprovalStatus: 'APPROVED',
        permissionApprovalHandledAt: nowIso,
        permissionNotificationResentAt: undefined,
      })
      handleCloseDetail()
    },
    [detailUser, handleCloseDetail, roleCode]
  )

  const handleInstructorApproveModalConfirm = useCallback(
    async (payload: InstructorPermissionApprovePayload) => {
      if (!instructorApproveModal) return
      if (!acquirePermissionReviewLock(permissionReviewInFlightRef)) return
      try {
      const finishSingle = (userId: string, displayName: string, source: 'list' | 'detail') => {
        if (!instructorRemote) {
          instructorListRef.current?.applyInstructorPermissionApproved(userId)
        }
        instructorListRef.current?.clearRowSelection()
        setInstructorApproveModal(null)
        setInstructorApprovedComplete({ variant: 'single', displayName, source })
      }

      const finishBulk = (userIds: string[], memberCount: number, source: 'list') => {
        if (!instructorRemote) {
          userIds.forEach(uid => {
            instructorListRef.current?.applyInstructorPermissionApproved(uid)
          })
        }
        instructorListRef.current?.clearRowSelection()
        setInstructorApproveModal(null)
        setInstructorApprovedComplete({ variant: 'bulk', memberCount, source })
      }

      if (instructorRemote) {
        try {
          if (instructorApproveModal.variant === 'single') {
            const { requestId, userId, source, displayName } = instructorApproveModal
            if (requestId == null) {
              throw new Error('승인 요청 ID를 찾을 수 없습니다.')
            }
            await approveMutation.mutateAsync({ requestIds: [requestId], payload })
            finishSingle(userId, displayName, source)
            return
          }
          const { requestIds, userIds, memberCount, source } = instructorApproveModal
          if (!requestIds?.length) {
            throw new Error('승인 요청 ID를 찾을 수 없습니다.')
          }
          await approveMutation.mutateAsync({ requestIds, payload })
          finishBulk(userIds, memberCount, source)
        } catch (error) {
          handleError(error, { defaultMessage: getApproveError(error) })
          showActionFailedAlertUnlessShown(error, getApproveError(error))
        }
        return
      }

      if (instructorApproveModal.variant === 'single') {
        const { userId, source, displayName } = instructorApproveModal
        const nowIso = new Date().toISOString()
        updateMockUserById(userId, {
          permissionApprovalStatus: 'APPROVED',
          permissionApprovalHandledAt: nowIso,
          permissionNotificationResentAt: undefined,
        })
        finishSingle(userId, displayName, source)
        return
      }
      const { userIds, memberCount, source } = instructorApproveModal
      const nowIso = new Date().toISOString()
      userIds.forEach(uid => {
        updateMockUserById(uid, {
          permissionApprovalStatus: 'APPROVED',
          permissionApprovalHandledAt: nowIso,
          permissionNotificationResentAt: undefined,
        })
      })
      finishBulk(userIds, memberCount, source)
      } finally {
        permissionReviewInFlightRef.current = false
      }
    },
    [instructorApproveModal, instructorRemote, approveMutation, getApproveError]
  )

  const handleAdminApproveModalConfirm = useCallback(
    async (payload: InstructorPermissionApprovePayload) => {
      if (!adminApproveModal) return
      if (!acquirePermissionReviewLock(permissionReviewInFlightRef)) return
      try {
      const approvedPermissionVariant = isAdminPermissionTagVariant(payload.feeGrade)
        ? payload.feeGrade
        : 'manager'

      const finishSingle = (userId: string, displayName: string, source: 'list' | 'detail') => {
        if (!adminRemote) {
          adminListRef.current?.applyInstructorPermissionApproved(userId)
        }
        adminListRef.current?.clearRowSelection()
        setAdminApproveModal(null)
        setAdminApprovedComplete({
          variant: 'single',
          displayName,
          source,
          approvedPermissionVariant,
        })
      }

      const finishBulk = (userIds: string[], memberCount: number, source: 'list') => {
        if (!adminRemote) {
          userIds.forEach(uid => {
            adminListRef.current?.applyInstructorPermissionApproved(uid)
          })
        }
        adminListRef.current?.clearRowSelection()
        setAdminApproveModal(null)
        setAdminApprovedComplete({
          variant: 'bulk',
          memberCount,
          source,
          approvedPermissionVariant,
        })
      }

      if (adminRemote) {
        try {
          if (adminApproveModal.variant === 'single') {
            const { requestId, userId, displayName, source } = adminApproveModal
            if (requestId == null) {
              throw new Error('승인 요청 ID를 찾을 수 없습니다.')
            }
            await adminApproveMutation.mutateAsync({
              adminIds: [requestId],
              payload,
            })
            finishSingle(userId, displayName, source)
            return
          }
          const { requestIds, userIds, memberCount, source } = adminApproveModal
          if (!requestIds?.length) {
            throw new Error('승인 요청 ID를 찾을 수 없습니다.')
          }
          await adminApproveMutation.mutateAsync({ adminIds: requestIds, payload })
          finishBulk(userIds, memberCount, source)
        } catch (error) {
          handleError(error, { defaultMessage: getAdminApproveError(error) })
          showActionFailedAlertUnlessShown(error, getAdminApproveError(error))
        }
        return
      }

      if (adminApproveModal.variant === 'single') {
        const { userId, source, displayName } = adminApproveModal
        const nowIso = new Date().toISOString()
        updateMockUserById(userId, {
          permissionApprovalStatus: 'APPROVED',
          permissionApprovalHandledAt: nowIso,
          permissionNotificationResentAt: undefined,
        })
        finishSingle(userId, displayName, source)
        return
      }
      const { userIds, memberCount, source } = adminApproveModal
      const nowIso = new Date().toISOString()
      userIds.forEach(uid => {
        updateMockUserById(uid, {
          permissionApprovalStatus: 'APPROVED',
          permissionApprovalHandledAt: nowIso,
          permissionNotificationResentAt: undefined,
        })
      })
      finishBulk(userIds, memberCount, source)
      } finally {
        permissionReviewInFlightRef.current = false
      }
    },
    [adminApproveModal, adminRemote, adminApproveMutation, getAdminApproveError]
  )

  const handleInstructorApprovedCompleteClose = useCallback(() => {
    setInstructorApprovedComplete(null)
  }, [])

  const handleAdminApprovedCompleteClose = useCallback(() => {
    setAdminApprovedComplete(null)
  }, [])

  const handlePermissionReject = useCallback(
    (ctx: { userId: string; permissionRole: UserDetailPermissionRole }) => {
      if (ctx.permissionRole === 'instructor') {
        if (!guardAdminAction({ roleCode, action: 'approve' })) return
        const name = detailUser?.name?.trim() || '회원'
        setAdminApproveModal(null)
        setAdminRejectModal(null)
        setInstructorApproveModal(null)
        setInstructorRejectModal({
          variant: 'single',
          userId: ctx.userId,
          requestId: resolvePermissionDetailRequestId(
            'instructor',
            ctx.userId,
            detailUser,
            instructorListRef
          ),
          displayName: name,
          source: 'detail',
        })
        return
      }
      if (ctx.permissionRole === 'admin') {
        if (
          !guardAdminAction({
            roleCode,
            action: 'approve',
            screen: 'admin-permission-approval',
          })
        ) {
          return
        }
        const name = detailUser?.name?.trim() || '회원'
        setInstructorApproveModal(null)
        setInstructorRejectModal(null)
        setAdminApproveModal(null)
        setAdminRejectModal({
          variant: 'single',
          userId: ctx.userId,
          requestId: resolvePermissionDetailRequestId(
            'admin',
            ctx.userId,
            detailUser,
            adminListRef
          ),
          displayName: name,
          source: 'detail',
        })
        return
      }
      const nowIso = new Date().toISOString()
      updateMockUserById(ctx.userId, {
        permissionApprovalStatus: 'REJECTED',
        permissionApprovalHandledAt: nowIso,
        permissionNotificationResentAt: undefined,
      })
      handleCloseDetail()
    },
    [detailUser, handleCloseDetail, roleCode]
  )

  const handlePermissionResetToPending = useCallback(
    async (ctx: {
      userId: string
      permissionRole: UserDetailPermissionRole
      fromStatus: 'APPROVED' | 'REJECTED'
    }) => {
      const name = detailUser?.name?.trim() || '회원'
      if (ctx.permissionRole === 'instructor' && ctx.fromStatus === 'APPROVED') {
        const modalCase = resolveApprovalCancelModalCase(detailUser?.approvalNotificationCase)
        if (modalCase == null) {
          showAlert(INSTRUCTOR_PERMISSION_CANCEL_APPROVAL_UNKNOWN_CASE_ALERT)
          return
        }
        setInstructorCancelApproval({
          userId: ctx.userId,
          displayName: name,
          modalCase,
        })
        return
      }
      if (ctx.permissionRole === 'admin' && ctx.fromStatus === 'APPROVED') {
        if (adminCancelCaseLookupInFlightRef.current) return
        adminCancelCaseLookupInFlightRef.current = true
        try {
          // 예약 시각이 지나면 값이 바뀌므로 팝업을 열 때 상세를 다시 조회한다.
          // 조회 실패·값 없음이면 발송 후 문구로 연다.
          let notificationCase: string | null | undefined = detailUser?.approvalNotificationCase
          if (adminRemote) {
            const refreshed = await refetchAdminDetail()
            if (refreshed.data) {
              notificationCase = refreshed.data.approvalNotificationCase
            }
          }
          setPermissionStatusResetConfirm({
            userId: ctx.userId,
            displayName: name,
            permissionRole: ctx.permissionRole,
            fromStatus: ctx.fromStatus,
            adminApprovalNotificationPending:
              resolveApprovalCancelModalCase(notificationCase) === 'CASE_1',
          })
        } finally {
          adminCancelCaseLookupInFlightRef.current = false
        }
        return
      }
      setPermissionStatusResetConfirm({
        userId: ctx.userId,
        displayName: name,
        permissionRole: ctx.permissionRole,
        fromStatus: ctx.fromStatus,
      })
    },
    [adminRemote, detailUser, refetchAdminDetail, showAlert]
  )

  /** 시안 8333:30782(강사)·8333:30463(관리자) — 권한 승인 취소 완료 팝업 */
  const showApprovalCancelCompletedAlert = useCallback(() => {
    showAlert({ title: '취소 완료', content: '취소되었습니다.' })
  }, [showAlert])

  const handleConfirmInstructorCancelApproval = useCallback(
    async (payload: InstructorPermissionCancelApprovalPayload) => {
      if (!instructorCancelApproval) return
      if (!acquirePermissionReviewLock(permissionReviewInFlightRef)) return
      const { userId } = instructorCancelApproval
      const reason = payload.cancellationReason.trim()
      if (!reason) {
        permissionReviewInFlightRef.current = false
        return
      }

      try {
        if (instructorRemote) {
          const memberId = resolveInstructorMemberIdForRevoke(
            userId,
            detailUser,
            detailTargetRow,
            instructorListRef
          )
          if (memberId == null) {
            handleError(new Error('승인 취소할 회원 memberId를 찾지 못했습니다.'))
            showActionFailedAlertUnlessShown(null)
            return
          }
          const requestId =
            detailUser?.instructorRoleRequestId ??
            detailTargetRow?.requestId ??
            instructorListRef.current?.getRequestIdForUser(userId)
          await revokeMutation.mutateAsync({
            memberId,
            requestId: requestId ?? undefined,
            payload,
          })
          const revokedSnapshot = applyInstructorPermissionRevokedToUser({
            id: userId,
            memberId,
            email: detailUser?.email ?? '-',
            name: detailUser?.name ?? '-',
            role: 'INSTRUCTOR',
            isActive: true,
            createdAt: detailUser?.createdAt ?? new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })
          markInstructorPermissionRevoked(revokedSnapshot)
          setRevokedInstructorSessionKeys(prev => {
            const next = new Set(prev)
            next.add(userId)
            next.add(String(memberId))
            return next
          })
        } else {
          const baseUser =
            detailUser ??
            (detailTargetRow
              ? mapPermissionApplicationRowToDetailUser(detailTargetRow, 'instructor')
              : null)
          if (!baseUser) {
            handleError(new Error('승인 취소할 회원 정보를 찾지 못했습니다.'))
            showActionFailedAlertUnlessShown(null)
            return
          }
          const revoked = applyInstructorPermissionRevokedToUser(baseUser)
          updateMockUserById(userId, {
            ...revoked,
            permissionApprovalStatus: 'APPROVED',
          })
          markInstructorPermissionRevoked(revoked)
          setRevokedInstructorSessionKeys(prev => {
            const next = new Set(prev)
            next.add(userId)
            if (revoked.memberId != null) next.add(String(revoked.memberId))
            return next
          })
        }
        setInstructorCancelApproval(null)
        showApprovalCancelCompletedAlert()
      } catch (error) {
        const blockedAlert = resolveInstructorCancelApprovalBlockedAlert(error)
        if (blockedAlert) {
          setInstructorCancelApproval(null)
          showAlert(blockedAlert)
          return
        }
        handleError(error, { defaultMessage: getRevokeError(error) })
        showActionFailedAlertUnlessShown(error, getRevokeError(error))
      } finally {
        permissionReviewInFlightRef.current = false
      }
    },
    [
      detailTargetRow,
      detailUser,
      getRevokeError,
      instructorCancelApproval,
      instructorRemote,
      revokeMutation,
      showAlert,
      showApprovalCancelCompletedAlert,
    ]
  )

  const handleConfirmPermissionResetToPending = useCallback(
    async (payload: InstructorPermissionStatusResetPayload) => {
      if (!permissionStatusResetConfirm) return
      const { userId, permissionRole, fromStatus } = permissionStatusResetConfirm
      const { scheduledAt } = payload
      if (permissionRole === 'instructor' && fromStatus === 'APPROVED') {
        return
      }
      const reason =
        payload.cancellationReason.trim() ||
        (fromStatus === 'APPROVED'
          ? permissionRole === 'admin'
            ? 'CMS 관리자 권한 승인 취소'
            : 'CMS 강사 권한 승인 취소'
          : permissionRole === 'admin'
            ? 'CMS 관리자 권한 재검토'
            : 'CMS 강사 권한 재검토')

      if (permissionRole === 'instructor' && instructorRemote) {
        const requestId =
          detailUser?.instructorRoleRequestId ??
          instructorListRef.current?.getRequestIdForUser(userId)
        if (requestId == null) {
          handleError(new Error('재검토할 권한 신청 ID를 찾지 못했습니다.'))
          showActionFailedAlertUnlessShown(null)
          return
        }
        try {
          await resetPendingMutation.mutateAsync({ requestId, reason, scheduledAt })
        } catch (error) {
          handleError(error, { defaultMessage: getResetPendingError(error) })
          showActionFailedAlertUnlessShown(error, getResetPendingError(error))
          return
        }
      } else if (permissionRole === 'admin' && adminRemote) {
        const adminAccountId =
          detailUser?.adminAccountId ?? adminListRef.current?.getRequestIdForUser(userId)
        if (adminAccountId == null) {
          handleError(
            new Error(
              fromStatus === 'APPROVED'
                ? '승인 취소할 관리자 신청 ID를 찾지 못했습니다.'
                : '반려 취소할 관리자 신청 ID를 찾지 못했습니다.'
            )
          )
          showActionFailedAlertUnlessShown(null)
          return
        }
        try {
          if (fromStatus === 'APPROVED') {
            await adminCancelApprovalMutation.mutateAsync({ adminAccountId, reason, scheduledAt })
          } else {
            await adminResetPendingMutation.mutateAsync({ adminAccountId, reason, scheduledAt })
          }
        } catch (error) {
          const message =
            fromStatus === 'APPROVED'
              ? getAdminCancelApprovalError(error)
              : getAdminResetPendingError(error)
          handleError(error, { defaultMessage: message })
          showActionFailedAlertUnlessShown(error, message)
          return
        }
      } else if (permissionRole === 'instructor') {
        updateMockUserById(userId, {
          permissionApprovalStatus: 'PENDING',
          permissionApprovalHandledAt: undefined,
          permissionNotificationResentAt: undefined,
        })
        instructorListRef.current?.applyInstructorPermissionPending(userId)
      } else {
        updateMockUserById(userId, {
          permissionApprovalStatus: 'PENDING',
          permissionApprovalHandledAt: undefined,
          permissionNotificationResentAt: undefined,
        })
        adminListRef.current?.applyInstructorPermissionPending(userId)
      }

      setPermissionStatusResetConfirm(null)
      if (permissionRole === 'admin' && fromStatus === 'APPROVED') {
        showApprovalCancelCompletedAlert()
      }
    },
    [
      adminCancelApprovalMutation,
      adminRemote,
      adminResetPendingMutation,
      detailTargetRow,
      detailUser,
      getAdminCancelApprovalError,
      getAdminResetPendingError,
      getResetPendingError,
      instructorRemote,
      permissionStatusResetConfirm,
      resetPendingMutation,
      showApprovalCancelCompletedAlert,
    ]
  )

  const handleCancelPermissionResetToPending = useCallback(() => {
    setPermissionStatusResetConfirm(null)
  }, [])

  const handleCancelInstructorCancelApproval = useCallback(() => {
    setInstructorCancelApproval(null)
  }, [])

  const handleInstructorRejectModalConfirm = useCallback(
    async (payload: InstructorPermissionRejectPayload) => {
      if (!instructorRejectModal) return
      if (!acquirePermissionReviewLock(permissionReviewInFlightRef)) return
      try {
      const finishSingle = (userId: string) => {
        if (!instructorRemote) {
          instructorListRef.current?.applyInstructorPermissionRejected(userId)
        }
        instructorListRef.current?.clearRowSelection()
        setInstructorRejectModal(null)
        // QA(강사 권한): 반려 완료 시 공통 완료 팝업 — 프로그램 신청 반려와 같은 copy
        showApplicationRejectionCompletedAlert()
      }

      const finishBulk = (userIds: string[]) => {
        if (!instructorRemote) {
          userIds.forEach(uid => {
            instructorListRef.current?.applyInstructorPermissionRejected(uid)
          })
        }
        instructorListRef.current?.clearRowSelection()
        setInstructorRejectModal(null)
        showApplicationRejectionCompletedAlert()
      }

      if (instructorRemote) {
        try {
          if (instructorRejectModal.variant === 'single') {
            const { requestId, userId } = instructorRejectModal
            if (requestId == null) {
              throw new Error('반려 요청 ID를 찾을 수 없습니다.')
            }
            await rejectMutation.mutateAsync({ requestIds: [requestId], payload })
            finishSingle(userId)
            return
          }
          const { requestIds, userIds } = instructorRejectModal
          if (!requestIds?.length) {
            throw new Error('반려 요청 ID를 찾을 수 없습니다.')
          }
          await rejectMutation.mutateAsync({ requestIds, payload })
          finishBulk(userIds)
        } catch (error) {
          handleError(error, { defaultMessage: getRejectError(error) })
          showActionFailedAlertUnlessShown(error, getRejectError(error))
        }
        return
      }

      if (instructorRejectModal.variant === 'single') {
        const { userId } = instructorRejectModal
        const nowIso = new Date().toISOString()
        updateMockUserById(userId, {
          permissionApprovalStatus: 'REJECTED',
          permissionApprovalHandledAt: nowIso,
          permissionNotificationResentAt: undefined,
        })
        finishSingle(userId)
        return
      }
      const { userIds } = instructorRejectModal
      const nowIso = new Date().toISOString()
      userIds.forEach(uid => {
        updateMockUserById(uid, {
          permissionApprovalStatus: 'REJECTED',
          permissionApprovalHandledAt: nowIso,
          permissionNotificationResentAt: undefined,
        })
      })
      finishBulk(userIds)
      } finally {
        permissionReviewInFlightRef.current = false
      }
    },
    [instructorRejectModal, instructorRemote, rejectMutation, getRejectError]
  )

  const handleAdminRejectModalConfirm = useCallback(
    async (payload: InstructorPermissionRejectPayload) => {
      if (!adminRejectModal) return
      if (!acquirePermissionReviewLock(permissionReviewInFlightRef)) return
      try {
      const finishSingle = (userId: string) => {
        if (!adminRemote) {
          adminListRef.current?.applyInstructorPermissionRejected(userId)
        }
        adminListRef.current?.clearRowSelection()
        setAdminRejectModal(null)
        // 관리자 권한 반려도 강사 권한과 같은 공통 완료 팝업
        showApplicationRejectionCompletedAlert()
      }

      const finishBulk = (userIds: string[]) => {
        if (!adminRemote) {
          userIds.forEach(uid => {
            adminListRef.current?.applyInstructorPermissionRejected(uid)
          })
        }
        adminListRef.current?.clearRowSelection()
        setAdminRejectModal(null)
        showApplicationRejectionCompletedAlert()
      }

      if (adminRemote) {
        try {
          if (adminRejectModal.variant === 'single') {
            const { requestId, userId } = adminRejectModal
            if (requestId == null) {
              throw new Error('반려 요청 ID를 찾을 수 없습니다.')
            }
            await adminRejectMutation.mutateAsync({
              adminIds: [requestId],
              payload,
            })
            finishSingle(userId)
            return
          }
          const { requestIds, userIds } = adminRejectModal
          if (!requestIds?.length) {
            throw new Error('반려 요청 ID를 찾을 수 없습니다.')
          }
          await adminRejectMutation.mutateAsync({ adminIds: requestIds, payload })
          finishBulk(userIds)
        } catch (error) {
          handleError(error, { defaultMessage: getAdminRejectError(error) })
          showActionFailedAlertUnlessShown(error, getAdminRejectError(error))
        }
        return
      }

      if (adminRejectModal.variant === 'single') {
        const { userId } = adminRejectModal
        const nowIso = new Date().toISOString()
        updateMockUserById(userId, {
          permissionApprovalStatus: 'REJECTED',
          permissionApprovalHandledAt: nowIso,
          permissionNotificationResentAt: undefined,
        })
        finishSingle(userId)
        return
      }
      const { userIds } = adminRejectModal
      const nowIso = new Date().toISOString()
      userIds.forEach(uid => {
        updateMockUserById(uid, {
          permissionApprovalStatus: 'REJECTED',
          permissionApprovalHandledAt: nowIso,
          permissionNotificationResentAt: undefined,
        })
      })
      finishBulk(userIds)
      } finally {
        permissionReviewInFlightRef.current = false
      }
    },
    [adminRejectModal, adminRemote, adminRejectMutation, getAdminRejectError]
  )

  const handlePermissionResendNotification = useCallback(
    (ctx: { userId: string; permissionRole: UserDetailPermissionRole }) => {
      const approvalStatus = mapPermissionApprovalStatusForResend(
        detailUser?.id === ctx.userId ? detailUser.permissionApprovalStatus : undefined
      )
      if (approvalStatus == null) {
        handleError(new Error('승인·반려 상태에서만 알림을 재발송할 수 있습니다.'), {
          context: 'permissionRequestList.resendNotification.invalidStatus',
        })
        showActionFailedAlertUnlessShown(null)
        return
      }
      const displayName =
        (detailUser?.id === ctx.userId ? detailUser.name?.trim() : '') ||
        detailTargetRow?.name?.trim() ||
        '회원'
      setPermissionNotificationResend({
        userId: ctx.userId,
        displayName,
        permissionRole: ctx.permissionRole,
        approvalStatus,
      })
    },
    [detailTargetRow?.name, detailUser]
  )

  const handlePermissionNotificationResendConfirm = useCallback(
    async (payload: PermissionModalPayload) => {
      if (!permissionNotificationResend) return
      if (
        resendNotificationMutation.isPending ||
        adminResendNotificationMutation.isPending
      ) {
        return
      }
      if (!isNotifyTimingSupported(payload.notifyTiming, NOTIFY_TIMING_CAPABILITY.scheduledOnly)) {
        return
      }
      const notify = toScheduledOnlyNotifyTiming(payload.notifyTiming, payload.manualNotifyAt)
      const { userId, permissionRole } = permissionNotificationResend

      if (permissionRole === 'instructor' && instructorRemote) {
        const requestId =
          detailUser?.instructorRoleRequestId ??
          instructorListRef.current?.getRequestIdForUser(userId)
        if (requestId == null) {
          handleError(new Error('알림 재발송할 권한 신청 ID를 찾지 못했습니다.'), {
            context: 'permissionRequestList.resendNotification.missingRequestId',
          })
          showActionFailedAlertUnlessShown(null)
          return
        }
        try {
          await resendNotificationMutation.mutateAsync({ requestId, notify })
          setPermissionNotificationResend(null)
          showNotificationResendRequestCompletedAlert()
        } catch (error) {
          showNotificationResendRequestFailedAlert(error, getResendNotificationError(error))
        }
        return
      }

      if (permissionRole === 'admin' && adminRemote) {
        const adminAccountId =
          detailUser?.adminAccountId ?? adminListRef.current?.getRequestIdForUser(userId)
        if (adminAccountId == null) {
          handleError(new Error('알림 재발송할 관리자 신청 ID를 찾지 못했습니다.'), {
            context: 'permissionRequestList.resendNotification.missingAdminId',
          })
          showActionFailedAlertUnlessShown(null)
          return
        }
        try {
          await adminResendNotificationMutation.mutateAsync({ adminAccountId, notify })
          setPermissionNotificationResend(null)
          showNotificationResendRequestCompletedAlert()
        } catch (error) {
          showNotificationResendRequestFailedAlert(error, getAdminResendNotificationError(error))
        }
        return
      }

      setPermissionNotificationResend(null)

      const notifyOptions = toPermissionNotificationResendNotifyOptions(payload)
      updateMockUserById(userId, {
        permissionNotificationResentAt:
          resolvePermissionNotificationResendSentAt(notifyOptions).toISOString(),
      })
      showNotificationResendRequestCompletedAlert()
    },
    [
      adminRemote,
      adminResendNotificationMutation,
      detailUser?.adminAccountId,
      detailUser?.instructorRoleRequestId,
      getAdminResendNotificationError,
      getResendNotificationError,
      instructorRemote,
      permissionNotificationResend,
      resendNotificationMutation,
    ]
  )

  const detailPermissionRole = permissionRole ?? undefined
  const visibleListTab: PermissionListTabKey =
    activeListTab === 'admin' && !canViewAdminPermissionRequests ? 'instructor' : activeListTab

  if (adminDetailUrlBlocked) {
    return null
  }

  return (
    <div>
      <CmsTextTabs
        className="permission-request-list-page__tabs"
        activeKey={visibleListTab}
        onChange={key => {
          if (
            key === 'admin' &&
            !guardAdminAction({ roleCode, action: 'adminAccountManage' })
          ) {
            return
          }
          setActiveListTab(key)
        }}
        ariaLabel="권한 승인 회원 유형"
        items={[
          { key: 'instructor', label: '강사' },
          { key: 'admin', label: '관리자' },
        ]}
      />

      {visibleListTab === 'instructor' ? (
        <MembersPermissionList
          ref={instructorListRef}
          memberType="instructor"
          detailUserId={permissionRole === 'instructor' ? detailUserId : null}
          onResolveDetailRow={permissionRole === 'instructor' ? handleResolveDetailRow : undefined}
          onOpenUserDetail={handleOpenUserDetail}
          onInstructorApproveRequest={payload => {
            setAdminApproveModal(null)
            setAdminRejectModal(null)
            setInstructorRejectModal(null)
            setInstructorApproveModal(
              payload.mode === 'single'
                ? {
                    variant: 'single',
                    userId: payload.userId,
                    requestId: payload.requestId,
                    displayName: payload.displayName,
                    source: 'list',
                  }
                : {
                    variant: 'bulk',
                    userIds: payload.userIds,
                    requestIds: payload.requestIds,
                    memberCount: payload.memberCount,
                    displayName: payload.displayName,
                    source: 'list',
                  }
            )
          }}
          onInstructorRejectRequest={payload => {
            const nextReject: InstructorRejectModalState =
              payload.mode === 'single'
                ? {
                    variant: 'single',
                    userId: payload.userId,
                    requestId: payload.requestId,
                    displayName: payload.displayName,
                    source: 'list',
                  }
                : {
                    variant: 'bulk',
                    userIds: payload.userIds,
                    requestIds: payload.requestIds,
                    memberCount: payload.memberCount,
                    displayName: payload.displayName,
                    source: 'list',
                  }
            setAdminApproveModal(null)
            setAdminRejectModal(null)
            setInstructorApproveModal(null)
            setInstructorRejectModal(nextReject)
          }}
        />
      ) : (
        <MembersPermissionList
          ref={adminListRef}
          memberType="admin"
          detailUserId={permissionRole === 'admin' ? detailUserId : null}
          onResolveDetailRow={permissionRole === 'admin' ? handleResolveDetailRow : undefined}
          onOpenUserDetail={handleOpenUserDetail}
          onAdminApproveRequest={payload => {
            setInstructorApproveModal(null)
            setInstructorRejectModal(null)
            setAdminRejectModal(null)
            setAdminApproveModal(
              payload.mode === 'single'
                ? {
                    variant: 'single',
                    userId: payload.userId,
                    requestId: payload.requestId,
                    displayName: payload.displayName,
                    source: 'list',
                  }
                : {
                    variant: 'bulk',
                    userIds: payload.userIds,
                    requestIds: payload.requestIds,
                    memberCount: payload.memberCount,
                    source: 'list',
                  }
            )
          }}
          onAdminRejectRequest={payload => {
            const nextReject: AdminRejectModalState =
              payload.mode === 'single'
                ? {
                    variant: 'single',
                    userId: payload.userId,
                    requestId: payload.requestId,
                    displayName: payload.displayName,
                    source: 'list',
                  }
                : {
                    variant: 'bulk',
                    userIds: payload.userIds,
                    requestIds: payload.requestIds,
                    memberCount: payload.memberCount,
                    displayName: payload.displayName,
                    source: 'list',
                  }
            setInstructorApproveModal(null)
            setInstructorRejectModal(null)
            setAdminApproveModal(null)
            setAdminRejectModal(nextReject)
          }}
        />
      )}

      {/* 상세 GET 대기 중에도 같은 모달 인스턴스가 스피너를 보여준다 (포털 교체 시 오픈 애니메이션 2회 재생) */}
      <UserDetailFullPageModal
        open={detailOpen && permissionRole != null}
        user={detailUser}
        onClose={handleCloseDetail}
        basicInfoEntrySource={basicInfoEntrySource}
        mode="permission"
        permissionRole={detailPermissionRole}
        onPermissionApprove={handlePermissionApprove}
        onPermissionReject={handlePermissionReject}
        onPermissionResetToPending={handlePermissionResetToPending}
        onPermissionResendNotification={handlePermissionResendNotification}
      />

      {instructorApproveModal ? (
        <InstructorPermissionApproveModal
          permissionKind="instructor"
          open
          zIndex={INSTRUCTOR_PERMISSION_APPROVE_MODAL_Z}
          onCancel={() => setInstructorApproveModal(null)}
          onConfirm={handleInstructorApproveModalConfirm}
          {...(instructorApproveModal.variant === 'single'
            ? {
                variant: 'single' as const,
                userDisplayName: instructorApproveModal.displayName,
              }
            : {
                variant: 'bulk' as const,
                memberCount: instructorApproveModal.memberCount,
                userDisplayName: instructorApproveModal.displayName,
              })}
        />
      ) : null}

      {adminApproveModal ? (
        <InstructorPermissionApproveModal
          permissionKind="admin"
          open
          zIndex={INSTRUCTOR_PERMISSION_APPROVE_MODAL_Z}
          onCancel={() => setAdminApproveModal(null)}
          onConfirm={handleAdminApproveModalConfirm}
          {...(adminApproveModal.variant === 'single'
            ? {
                variant: 'single' as const,
                userDisplayName: adminApproveModal.displayName,
              }
            : {
                variant: 'bulk' as const,
                memberCount: adminApproveModal.memberCount,
              })}
        />
      ) : null}

      {instructorRejectModal ? (
        <InstructorPermissionRejectModal
          key={
            instructorRejectModal.variant === 'single'
              ? `rej-${instructorRejectModal.userId}`
              : `rej-bulk-${instructorRejectModal.userIds.join(',')}`
          }
          permissionKind="instructor"
          open
          zIndex={INSTRUCTOR_PERMISSION_REJECT_MODAL_Z}
          onCancel={() => setInstructorRejectModal(null)}
          onConfirm={handleInstructorRejectModalConfirm}
          {...(instructorRejectModal.variant === 'single'
            ? {
                variant: 'single' as const,
                userDisplayName: instructorRejectModal.displayName,
              }
            : {
                variant: 'bulk' as const,
                userDisplayName: instructorRejectModal.displayName,
                memberCount: instructorRejectModal.memberCount,
              })}
        />
      ) : null}

      {adminRejectModal ? (
        <InstructorPermissionRejectModal
          key={
            adminRejectModal.variant === 'single'
              ? `admin-rej-${adminRejectModal.userId}`
              : `admin-rej-bulk-${adminRejectModal.userIds.join(',')}`
          }
          permissionKind="admin"
          open
          zIndex={INSTRUCTOR_PERMISSION_REJECT_MODAL_Z}
          onCancel={() => setAdminRejectModal(null)}
          onConfirm={handleAdminRejectModalConfirm}
          {...(adminRejectModal.variant === 'single'
            ? {
                variant: 'single' as const,
                userDisplayName: adminRejectModal.displayName,
              }
            : {
                variant: 'bulk' as const,
                userDisplayName: adminRejectModal.displayName,
                memberCount: adminRejectModal.memberCount,
              })}
        />
      ) : null}

      {instructorApprovedComplete ? (
        <InstructorPermissionApprovedCompleteModal
          permissionKind="instructor"
          open
          zIndex={INSTRUCTOR_PERMISSION_APPROVED_COMPLETE_MODAL_Z}
          onClose={handleInstructorApprovedCompleteClose}
          {...(instructorApprovedComplete.variant === 'single'
            ? {
                variant: 'single' as const,
                userDisplayName: instructorApprovedComplete.displayName,
              }
            : {
                variant: 'bulk' as const,
                memberCount: instructorApprovedComplete.memberCount,
              })}
        />
      ) : null}

      {adminApprovedComplete ? (
        <InstructorPermissionApprovedCompleteModal
          permissionKind="admin"
          open
          zIndex={INSTRUCTOR_PERMISSION_APPROVED_COMPLETE_MODAL_Z}
          onClose={handleAdminApprovedCompleteClose}
          approvedPermissionVariant={adminApprovedComplete.approvedPermissionVariant}
          {...(adminApprovedComplete.variant === 'single'
            ? {
                variant: 'single' as const,
                userDisplayName: adminApprovedComplete.displayName,
              }
            : {
                variant: 'bulk' as const,
                memberCount: adminApprovedComplete.memberCount,
              })}
        />
      ) : null}

      {instructorCancelApproval ? (
        <InstructorPermissionCancelApprovalModal
          open
          zIndex={INSTRUCTOR_PERMISSION_CANCEL_APPROVAL_MODAL_Z}
          userDisplayName={instructorCancelApproval.displayName}
          modalCase={instructorCancelApproval.modalCase}
          confirmLoading={revokeMutation.isPending}
          onCancel={handleCancelInstructorCancelApproval}
          onConfirm={handleConfirmInstructorCancelApproval}
        />
      ) : null}

      {permissionStatusResetConfirm ? (
        <InstructorPermissionStatusResetConfirmModal
          open
          zIndex={PERMISSION_STATUS_RESET_CONFIRM_MODAL_Z}
          userDisplayName={permissionStatusResetConfirm.displayName}
          permissionRole={permissionStatusResetConfirm.permissionRole}
          fromStatus={permissionStatusResetConfirm.fromStatus}
          adminApprovalNotificationPending={
            permissionStatusResetConfirm.adminApprovalNotificationPending
          }
          onCancel={handleCancelPermissionResetToPending}
          onConfirm={handleConfirmPermissionResetToPending}
        />
      ) : null}

      <PermissionNotificationResendModal
        open={permissionNotificationResend != null}
        permissionRole={permissionNotificationResend?.permissionRole ?? 'instructor'}
        userDisplayName={permissionNotificationResend?.displayName ?? ''}
        approvalStatus={permissionNotificationResend?.approvalStatus ?? 'approved'}
        zIndex={PERMISSION_NOTIFICATION_RESEND_MODAL_Z}
        confirmLoading={
          resendNotificationMutation.isPending || adminResendNotificationMutation.isPending
        }
        onCancel={() => {
          if (
            resendNotificationMutation.isPending ||
            adminResendNotificationMutation.isPending
          ) {
            return
          }
          setPermissionNotificationResend(null)
        }}
        onConfirm={handlePermissionNotificationResendConfirm}
      />
    </div>
  )
}
