/**
 * 사용자 관리 페이지
 * Phase 5.1.2: 사용자 관리 페이지
 * 회원 목록: React Query useInfiniteQuery + 20명씩 무한 스크롤
 */

import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react'
import { useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { useNavigateToAncestor } from '@/shared/hooks/use-history-ancestor-navigation'
import { useQueryParams } from '@/shared/hooks/use-query-params'
import { searchWithUpdatesDiffersFromLocation } from '@/shared/lib/search-params-diff'
import { useModalState } from '@/shared/hooks/use-modal-state'
import { useGatedInfiniteScroll } from '@/shared/hooks/use-gated-infinite-scroll'
import { UserList, buildUserListExcelColumns } from '@/features/user/shared/ui/user-list'
import {
  UserDetailFullPageModal,
  USER_DETAIL_PROGRAMS_CHILD_QUERY_KEY,
} from '@/pages/users/user-detail-fullpage-modal'
import {
  applyTeacherDetailUrlContext,
  memberDetailUrlParamsFromUser,
  readMemberDetailIdFromLocation,
  readMemberDetailUrlContext,
  USER_DETAIL_AFFILIATED_SCHOOL_QUERY_KEY,
  USER_DETAIL_INSTRUCTOR_PROFILE_QUERY_KEY,
  USER_DETAIL_MEMBER_ID_QUERY_KEY,
  USER_DETAIL_MEMBER_ROLE_QUERY_KEY,
} from '@/features/user/detail/lib/teacher-detail-url-context'
import {
  canResolveMemberIdForDetailRestore,
  isSameMemberDetailIdentity,
  memberDetailOpenIdentityFromUser,
  resolveMemberDetailRestoreHint,
} from '@/features/user/detail/lib/resolve-member-detail-restore-hint'
import { MemberRegisterModal } from '@/features/user/shared/ui/member-register-modal'
import {
  AdminRegisterModal,
  type AdminRegisterModalFormValues,
} from '@/features/user/shared/ui/admin-register-modal'
import {
  SchoolRegisterModal,
  type SchoolRegisterModalFormValues,
} from '@/features/school/ui/school-register-modal'
import {
  InstructorRegisterModal,
  type InstructorRegisterModalFormValues,
} from '@/features/user/shared/ui/instructor-register-modal'
import type { MemberRegisterConsentWriteSnapshots } from '@/features/user/shared/lib/member-register-consent-write-snapshot'
import { useInfiniteUserList } from '@/features/user/shared/hooks/use-infinite-user-list'
import { FilterTableLayout } from '@/shared/components/filter-table-layout'
import {
  DELETE_GUIDE_TYPED_CONFIRM_PLACEHOLDER,
  SCHOOL_DELETE_GUIDE_TYPED_CONFIRM_PLACEHOLDER,
  DELETE_GUIDE_TYPED_CONFIRM_VALUE,
  WITHDRAW_GUIDE_TYPED_CONFIRM_PLACEHOLDER,
  WITHDRAW_GUIDE_TYPED_CONFIRM_VALUE,
} from '@/shared/constants'
import { useUserStore, selectSelectedUser } from '@/features/user/shared/model/user-store'
import type { User, AffiliatedTeacherLinkTarget } from '@/types/user'
import {
  deleteUsersByListKind,
  type CreateUserRequest,
  type GetUsersPageResult,
} from '@/entities/user/api/user-service'
import { resolveAdminProvisionedTempPassword } from '@/features/user/lib/admin-provisioned-temp-password'
import { guardAdminAction } from '@/shared/lib/admin-role-policy'
import { useSessionAdminRoleCode } from '@/shared/lib/use-session-admin-role-code'
import { getMemberApiErrorMessage } from '@/features/user/api/get-member-api-error'
import { networkAwareAlertTitle } from '@/shared/lib/extract-api-error-message'
import {
  getApiErrorSource,
  showActionFailedAlertUnlessShown,
} from '@/shared/lib/show-action-failed-alert'
import { handleError } from '@/shared/utils/error-handler'
import { showIdentityAlreadyRegisteredAlertIfNeeded } from '@/features/user/shared/lib/identity-already-registered-alert'
import {
  DeleteGuideModal, showDeleteCompletedAlert, useCmsAlert,
  FilterTableToolbarButton, showRegisterCompletedAlert,
} from '@/shared/ui'
import '@/shared/ui/detail-fullpage-modal.css'
import {
  memberListKindToBasicInfoEntrySource,
  memberListPageTitle,
  normalizeMemberListKind,
  userRoleToBasicInfoEntrySource,
  type MemberListKind,
} from '@/shared/config/member-list-kinds'
import '@/pages/programs/program-list-page.css'
import './user-list-page.css'
import '@/features/user/shared/ui/member-management-small-screen.css'
import { getUserListFilterFields } from './user-list-filter-fields'
import { institutionHasRegisteredTeachers } from '@/features/user/shared/lib/institution-delete-guard'
import {
  INSTITUTION_DELETE_BLOCKED_DESCRIPTION,
  INSTITUTION_DELETE_BLOCKED_TITLE,
  InstitutionDeleteBlockedModal,
} from '@/features/user/shared/ui/institution-delete-blocked-modal'
import { isSchoolDeleteBlockedError } from '@/features/user/api/lib/school-delete-blocked-error'
import {
  useTablePage,
  EMPTY_TABLE_PAGE_CONTEXT,
} from '@/shared/components/table-system/model/use-table-page'
import {
  buildListQueryApiFilters,
  createUserListTablePageConfig,
  type UserListQueryParams,
} from './user-list-table.config'
import type { AdminPermissionTagVariant } from '@/features/user/shared/lib/admin-permission-display'
import { isMembersRemoteEnabled } from '@/features/user/api/member-remote-capabilities'
import { memberQueryKeys, serializeMemberListFilters } from '@/features/user/api/member-query-keys'
import { resolveDeleteUserOptions } from '@/features/user/api/resolve-delete-user-options'
import { adminPermissionFeeGradeToRoleCode } from '@/features/user/api/admin-approval-role'
import { resolveSelectedListUsers } from '@/features/user/api/resolve-selected-list-users'
import {
  mergeListUserWithFetchedDetail,
  patchMemberListPagesWithFetchedDetail,
} from '@/features/user/api/merge-list-user-with-detail'
import { applyAffiliatedTeacherLinkToUser } from '@/features/user/api/apply-affiliated-teacher-link'
import { buildAdminAccountCreateTermsAgreements } from '@/features/user/api/build-pre-register-terms-agreements'
import {
  buildInstructorRegisterCertifications,
  buildPreRegisterTermsAgreements,
} from '@/features/user/api/map-instructor-register-extras'
import {
  instructorProfileFormValuesToCmsProfile,
  instructorProfileFormValuesToCmsSettlement,
} from '@/features/user/api/map-instructor-cms-profile'
import { SCHOOL_TEACHER_EMPLOYMENT_BADGE_LABEL } from '@/features/user/detail/lib/school-teacher-employment-status'
import { registerFormGenderToApiLabel } from '@/features/user/detail/lib/profile-form-gender'
import {
  buildMemberListDeleteGuideLines,
  isMemberWithdrawListKind,
  resolveMemberWithdrawAdminAction,
} from '@/features/user/shared/lib/member-withdraw-delete-guide'
import { NO_SELECTION_ALERT } from '@/shared/constants/no-selection-alert'

type UserListRow = Omit<User, 'password'>

function memberDeleteGuideDomain(kind: MemberListKind) {
  switch (kind) {
    case 'institutions':
      return {
        bulkCounterPhrase: '개의 학교',
        particleTargetNoun: '학교',
        domainLabel: '학교',
        singleTitle: '학교 삭제 안내',
        bulkTitle: '학교 일괄 삭제 안내',
        confirmText: '삭제',
      }
    case 'instructors':
      return {
        bulkCounterPhrase: '명의 강사',
        particleTargetNoun: '강사',
        domainLabel: '강사',
        singleTitle: '강사 삭제 안내',
        bulkTitle: '강사 일괄 삭제 안내',
        confirmText: '강사 삭제',
      }
    default:
      return {
        bulkCounterPhrase: '명의 회원',
        particleTargetNoun: '회원',
        domainLabel: '회원',
        singleTitle: '회원 삭제 안내',
        bulkTitle: '회원 일괄 삭제 안내',
        confirmText: '회원 삭제',
      }
  }
}

function displayNameForUserDelete(kind: MemberListKind, u: UserListRow): string {
  if (kind === 'institutions') {
    const school = u.schoolInfo?.schoolName?.trim()
    if (school) return school
  }
  const name = u.name?.trim()
  if (name) return name
  const email = u.email?.trim()
  if (email) return email
  return '(이름 없음)'
}

export function UserListPage() {
  const { showAlert } = useCmsAlert()

  const { params, setParams } = useQueryParams<UserListQueryParams>()
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const roleCode = useSessionAdminRoleCode()

  const listQueryFilters = useMemo(() => buildListQueryApiFilters(params), [params])
  const listQueryFiltersKey = useMemo(
    () => serializeMemberListFilters(listQueryFilters),
    [listQueryFilters]
  )

  const {
    users: listUsers,
    total: listTotal,
    isFetching: listFetching,
    isFetchingNextPage,
    fetchNextPage,
    hasNextPage,
  } = useInfiniteUserList(listQueryFilters)

  /** 조회 버튼 — 무한스크롤 next page fetch는 제외 */
  const filterSearchLoading = listFetching && !isFetchingNextPage

  const { sentinelRef: loadMoreRef } = useGatedInfiniteScroll({
    hasNextPage: hasNextPage ?? false,
    isFetchingNextPage,
    fetchNextPage,
    resetKey: listQueryFiltersKey,
  })

  // 스토어: 선택 사용자(드로어), mutations
  const createUser = useUserStore(state => state.createUser)
  const deleteUser = useUserStore(state => state.deleteUser)
  const fetchUserById = useUserStore(state => state.fetchUserById)
  const patchUserBasicInfo = useUserStore(state => state.patchUserBasicInfo)
  const setSelectedUserId = useUserStore(state => state.setSelectedUserId)
  const setFilters = useUserStore(state => state.setFilters)
  const clearSelectedUserId = useUserStore(state => state.setSelectedUserId)
  const loading = useUserStore(state => state.loading)

  const setFiltersRef = useRef(setFilters)
  setFiltersRef.current = setFilters
  const userListTablePageConfig = useMemo(
    () =>
      createUserListTablePageConfig({
        setFilters: f => {
          setFiltersRef.current(f)
        },
      }),
    []
  )

  const { pendingFilters, handleFilterChange, applySearch,
    hasActiveFilters,
  } = useTablePage(
    userListTablePageConfig,
    {
      data: listUsers,
      searchParams,
      setSearchParams,
      context: EMPTY_TABLE_PAGE_CONTEXT,
    }
  )

  // Drawer 상태 관리 (useModalState 사용) — 행 클릭 시 열리는 회원 상세
  const {
    open: drawerOpen,
    openModal: openDrawer,
    closeModal: closeDrawer,
    selectedItem: drawerUser,
    setSelectedItem: setDrawerUser,
  } = useModalState<Omit<User, 'password'>>()

  // 회원 추가 모달 상태 관리
  const {
    open: createModalOpen,
    openModal: openCreateModal,
    closeModal: closeCreateModal,
  } = useModalState()

  // 학교(기관) 신규 등록 모달
  const {
    open: schoolRegisterOpen,
    openModal: openSchoolRegisterModal,
    closeModal: closeSchoolRegisterModal,
  } = useModalState()
  const {
    open: adminRegisterOpen,
    openModal: openAdminRegisterModal,
    closeModal: closeAdminRegisterModal,
  } = useModalState()
  const {
    open: instructorRegisterOpen,
    openModal: openInstructorRegisterModal,
    closeModal: closeInstructorRegisterModal,
  } = useModalState()

  // 삭제 확인 모달 상태
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deletingUser, setDeletingUser] = useState<Omit<User, 'password'> | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  /**
   * 상세 GET 완료 후 동기 보관(목록 시드 선표시용 아님).
   * fetch 완료 직후 drawer 반영 전 한 틱 보강용.
   */
  const [detailBridgeUser, setDetailBridgeUser] = useState<Omit<User, 'password'> | null>(null)
  /** 상세 API 대기 중 — 목록 DTO로 본문을 채우지 않음 */
  const [memberDetailLoading, setMemberDetailLoading] = useState(false)

  /**
   * handleView가 fetch 중인 회원 id. URL 복원 effect가 동일 id로 중복 fetch하지 않도록 한다.
   */
  const pendingOpenedUserIdRef = useRef<string | null>(null)
  /** 이미 연 상세의 리소스 식별자 — 목록 uuid vs canonical id 불일치로 복원이 재GET하지 않게 한다 */
  const openedDetailResourceRef = useRef<ReturnType<
    typeof memberDetailOpenIdentityFromUser
  > | null>(null)

  /**
   * X 닫기 직후 `params.id`가 한 틱 남아 있으면 URL 복원 effect가 openDrawer를 다시 호출한다.
   * 의도적 닫기 동안에는 복원을 막고, 다음 handleView에서만 해제한다.
   */
  const suppressDetailRestoreRef = useRef(false)
  /** useUserDetailUrlSync가 닫기 직후 id·lnb를 URL에 다시 쓰지 않도록 */
  const detailCloseIntentRef = useRef(false)
  const drawerOpenRef = useRef(drawerOpen)
  const drawerUserRef = useRef(drawerUser)
  drawerOpenRef.current = drawerOpen
  drawerUserRef.current = drawerUser

  /** 학교(SCHOOL) 상세 → 소속 교사 linkedUserId 진입 시, X 버튼으로 학교 상세로 되돌리기 */
  const schoolDetailReturnUserRef = useRef<Omit<User, 'password'> | null>(null)

  // 테이블 행 선택 (일괄 삭제용)
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([])
  const [selectedRowsSnapshot, setSelectedRowsSnapshot] = useState<UserListRow[]>([])
  // 일괄 삭제 대상 (여러 명 선택 시)
  const [bulkDeleteUsers, setBulkDeleteUsers] = useState<Omit<User, 'password'>[] | null>(null)
  const [adminPermissionChangingUserId, setAdminPermissionChangingUserId] = useState<string | null>(
    null
  )

  /** 학교(기관) — 소속 교사가 있으면 삭제 불가 안내 */
  const [institutionDeleteBlockedOpen, setInstitutionDeleteBlockedOpen] = useState(false)
  const [institutionDeleteBlockedCount, setInstitutionDeleteBlockedCount] = useState(1)

  // 선택된 사용자 (드로어용)
  const selectedUser = useUserStore(state => selectSelectedUser(state))

  const resolvedMemberListKind = useMemo(() => normalizeMemberListKind(params.kind), [params.kind])
  /** 관리자 회원 탭: 관리자 등록·수정·삭제·탈퇴·목록 다운로드는 Master 전용(권한 설정 V1.2) */
  const isAdminMemberList = resolvedMemberListKind === 'admins'

  const urlDetailRestoreHint = useMemo(() => {
    const targetId = params.id?.trim()
    if (!targetId) return null
    return resolveMemberDetailRestoreHint({
      userId: targetId,
      urlCtx: readMemberDetailUrlContext(new URLSearchParams(window.location.search)),
      listKind: resolvedMemberListKind,
      storeUsersById: useUserStore.getState().usersById,
      listUsers,
      queryClient,
    })
  }, [
    params.id,
    params[USER_DETAIL_AFFILIATED_SCHOOL_QUERY_KEY],
    params[USER_DETAIL_INSTRUCTOR_PROFILE_QUERY_KEY],
    params[USER_DETAIL_MEMBER_ID_QUERY_KEY],
    params[USER_DETAIL_MEMBER_ROLE_QUERY_KEY],
    resolvedMemberListKind,
    listUsers,
    queryClient,
  ])

  const deleteTargets = useMemo((): UserListRow[] => {
    if (bulkDeleteUsers && bulkDeleteUsers.length > 0) return bulkDeleteUsers
    if (deletingUser) return [deletingUser]
    return []
  }, [bulkDeleteUsers, deletingUser])

  const memberDeleteGuide = useMemo(() => {
    if (deleteTargets.length === 0) return null
    const domain = memberDeleteGuideDomain(resolvedMemberListKind)
    const lines = buildMemberListDeleteGuideLines(
      deleteTargets.map(target => displayNameForUserDelete(resolvedMemberListKind, target)),
      resolvedMemberListKind
    )
    // 전체·강사·관리자 회원 목록 — 시안: 삭제 = 회원 탈퇴 처리 (문구·확인 입력만 다름, API 동일)
    if (isMemberWithdrawListKind(resolvedMemberListKind)) {
      return {
        title: deleteTargets.length >= 2 ? '회원 일괄 탈퇴 처리 안내' : '회원 탈퇴 처리 안내',
        lines,
        confirmText: '회원 탈퇴',
        requiredConfirmInput: WITHDRAW_GUIDE_TYPED_CONFIRM_VALUE,
        confirmInputPlaceholder: WITHDRAW_GUIDE_TYPED_CONFIRM_PLACEHOLDER,
      }
    }
    const title = deleteTargets.length >= 2 ? domain.bulkTitle : domain.singleTitle
    const confirmText = resolvedMemberListKind === 'instructors' ? domain.confirmText : '삭제'
    return {
      title,
      lines,
      confirmText,
      requiredConfirmInput: DELETE_GUIDE_TYPED_CONFIRM_VALUE,
      // 학교 삭제·일괄 삭제(시안 4427:30639·8248:143163)는 끝 마침표 없음
      confirmInputPlaceholder:
        resolvedMemberListKind === 'institutions'
          ? SCHOOL_DELETE_GUIDE_TYPED_CONFIRM_PLACEHOLDER
          : DELETE_GUIDE_TYPED_CONFIRM_PLACEHOLDER,
    }
  }, [deleteTargets, resolvedMemberListKind])

  const userListFilterFields = useMemo(
    () => getUserListFilterFields(resolvedMemberListKind),
    [resolvedMemberListKind]
  )

  /** 엑셀 — 탭별 화면 테이블 열 구성 그대로 (목록 마스킹 유지) */
  const userExcelColumns = useMemo(
    () => buildUserListExcelColumns(resolvedMemberListKind),
    [resolvedMemberListKind]
  )

  const selectedUsersForExcel = useMemo(
    () => resolveSelectedListUsers(listUsers, selectedRowKeys, selectedRowsSnapshot),
    [listUsers, selectedRowKeys, selectedRowsSnapshot]
  )

  const userExcelData = selectedUsersForExcel

  /**
   * URL에서 id가 빠지면(뒤로가기 등) 풀페이지·드로어를 같은 페인트 전에 닫는다.
   *
   * 닫기 판단은 `params.id`(react-router state)가 아니라 **브라우저 URL**을 본다.
   * RR은 `setSearchParams`를 transition으로 커밋하므로 `params.id` 반영이 한 커밋 늦고,
   * 그 사이 목록 행 클릭으로 방금 연 상세를 이 effect가 닫아버렸다(1클릭 무반응 → 2클릭 필요).
   * history는 동기 갱신되므로 `window.location.search`가 SSOT다.
   */
  useLayoutEffect(() => {
    if (readMemberDetailIdFromLocation()) return
    if (
      pendingOpenedUserIdRef.current != null &&
      (memberDetailLoading || drawerOpen || drawerUser)
    ) {
      return
    }
    pendingOpenedUserIdRef.current = null
    openedDetailResourceRef.current = null
    // 브레드크럼으로 목록에 나온 뒤 다른 회원을 열고 X를 누를 때 이전 학교 상세로 가지 않게 한다
    schoolDetailReturnUserRef.current = null
    setDetailBridgeUser(null)
    setMemberDetailLoading(false)
    if (drawerOpen || drawerUser || selectedUser) {
      closeDrawer()
      clearSelectedUserId(null)
    }
  }, [
    params.id,
    memberDetailLoading,
    drawerOpen,
    drawerUser,
    selectedUser,
    closeDrawer,
    clearSelectedUserId,
  ])

  /** 학교→교사 drill-down 후 브라우저 뒤로가기로 학교 URL 복귀 시 X 버튼 전용 스택 해제 */
  useEffect(() => {
    const urlId = params.id?.trim()
    if (urlId && schoolDetailReturnUserRef.current?.id === urlId) {
      schoolDetailReturnUserRef.current = null
    }
  }, [params.id])

  // URL(id) 기반 모달 상태 복원: 새로고침/직접 진입 — 목록 시드 없이 상세 GET 후 오픈
  useEffect(() => {
    let cancelled = false
    const targetId = params.id?.trim()

    if (!targetId) {
      return
    }

    if (suppressDetailRestoreRef.current) {
      return
    }

    // handleView가 fetch 중이면 URL effect는 개입하지 않음
    if (pendingOpenedUserIdRef.current != null) {
      return
    }

    const urlDetailCtx = readMemberDetailUrlContext(new URLSearchParams(window.location.search))
    const restoreHint =
      urlDetailRestoreHint ??
      resolveMemberDetailRestoreHint({
        userId: targetId,
        urlCtx: urlDetailCtx,
        listKind: resolvedMemberListKind,
        storeUsersById: useUserStore.getState().usersById,
        listUsers,
        queryClient,
      })

    // 이미 같은 회원 상세가 **실제로 열려 있을 때만** 복원 스킵.
    // `drawerUser`는 닫은 뒤에도 남으므로 open 판단에 쓰지 않는다 — 닫힌 채 id만 남은
    // 고착 상태에서 "이미 열림"으로 오판해 재오픈을 막았다.
    const modalActuallyOpen = Boolean(drawerOpenRef.current)
    if (
      modalActuallyOpen &&
      (isSameMemberDetailIdentity(openedDetailResourceRef.current, targetId, restoreHint) ||
        isSameMemberDetailIdentity(
          drawerUserRef.current ? memberDetailOpenIdentityFromUser(drawerUserRef.current) : null,
          targetId,
          restoreHint
        ))
    ) {
      return
    }
    const withTeacherCtx = (user: Omit<User, 'password'>) =>
      applyTeacherDetailUrlContext(user, urlDetailCtx)

    const hintUser =
      (schoolDetailReturnUserRef.current?.id === targetId
        ? schoolDetailReturnUserRef.current
        : null) ?? restoreHint.user

    if (
      isMembersRemoteEnabled() &&
      !canResolveMemberIdForDetailRestore(targetId, restoreHint) &&
      listFetching
    ) {
      setMemberDetailLoading(true)
      setSelectedUserId(targetId)
      return
    }

    setMemberDetailLoading(true)
    setSelectedUserId(targetId)
    ;(async () => {
      try {
        if (!isMembersRemoteEnabled()) {
          if (hintUser) {
            if (!cancelled) {
              openDrawer(withTeacherCtx(hintUser))
              setDetailBridgeUser(withTeacherCtx(hintUser))
            }
            return
          }
          await fetchUserById(targetId)
          if (cancelled) return
          const fetched = useUserStore.getState().usersById[targetId]
          if (!fetched) return
          openDrawer(withTeacherCtx(fetched))
          setDetailBridgeUser(withTeacherCtx(fetched))
          return
        }

        if (!canResolveMemberIdForDetailRestore(targetId, restoreHint)) {
          handleError(
            new Error('회원 식별자(memberId)를 찾을 수 없습니다. 목록에서 다시 열어 주세요.'),
            {
              defaultMessage: '회원 상세를 불러오지 못했습니다.',
            }
          )
          return
        }

        const roleHint = restoreHint.role
        await fetchUserById(targetId, {
          memberId: restoreHint.memberId,
          organizationId: restoreHint.organizationId ?? hintUser?.organizationId,
          role: roleHint,
          adminAccountId: restoreHint.adminAccountId ?? hintUser?.adminAccountId,
          email: restoreHint.email ?? hintUser?.email,
          instructorMemberProfile:
            urlDetailCtx.instructorMemberProfile ?? hintUser?.instructorMemberProfile,
          roles: hintUser?.roles,
        })
        if (cancelled) return
        const fetched = useUserStore.getState().usersById[targetId]
        if (!fetched) {
          handleError(new Error('회원 상세를 불러오지 못했습니다.'), {
            defaultMessage: '회원 상세를 불러오지 못했습니다.',
          })
          return
        }
        const displayUser = withTeacherCtx(fetched)
        openedDetailResourceRef.current = memberDetailOpenIdentityFromUser(displayUser)
        openDrawer(displayUser)
        setDetailBridgeUser(displayUser)
        setParams(
          {
            id: displayUser.id,
            lnb: params.lnb ?? 'detail-info',
            ...memberDetailUrlParamsFromUser(displayUser),
          },
          { replace: true }
        )
      } catch (error) {
        if (!cancelled) {
          handleError(error, { defaultMessage: '회원 상세를 불러오지 못했습니다.' })
        }
      } finally {
        if (!cancelled) setMemberDetailLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
    // listUsers·목록 fetch 완료 후 memberId 힌트가 생기면 재시도
    // eslint-disable-next-line react-hooks/exhaustive-deps -- URL id·복원 힌트만으로 복원 (lnb 탭 전환은 상세 재GET 금지)
  }, [
    params.id,
    params[USER_DETAIL_AFFILIATED_SCHOOL_QUERY_KEY],
    params[USER_DETAIL_INSTRUCTOR_PROFILE_QUERY_KEY],
    params[USER_DETAIL_MEMBER_ID_QUERY_KEY],
    params[USER_DETAIL_MEMBER_ROLE_QUERY_KEY],
    urlDetailRestoreHint?.memberId,
    urlDetailRestoreHint?.role,
    listFetching,
    resolvedMemberListKind,
    setSelectedUserId,
    openDrawer,
    fetchUserById,
    setParams,
  ])

  /** 상세 GET 완료분만이 본문 — 목록 행으로 필드를 채우지 않음 */
  const modalDetailUser = useMemo(() => {
    const urlDetailId = params.id?.trim()
    const candidates = [detailBridgeUser, drawerUser].filter(
      (u): u is Omit<User, 'password'> => u != null
    )

    if (urlDetailId) {
      const matched = candidates.find(u => u.id === urlDetailId)
      if (matched) return matched
    }

    return drawerUser ?? detailBridgeUser
  }, [params.id, detailBridgeUser, drawerUser])

  const userDetailModalOpen = drawerOpen || Boolean(detailBridgeUser)
  const showMemberDetailLoadingShell =
    memberDetailLoading && !modalDetailUser && Boolean(params.id?.trim())

  /** 열려 있는 상세 대상이 있으면 그 회원 역할 기준(전체 회원 혼합 목록 대응), 없으면 목록 kind 기준 */
  const basicInfoEntrySource = useMemo(() => {
    if (modalDetailUser) {
      return userRoleToBasicInfoEntrySource(modalDetailUser.role)
    }
    return memberListKindToBasicInfoEntrySource(resolvedMemberListKind)
  }, [modalDetailUser, resolvedMemberListKind])

  const invalidateList = useCallback(() => {
    if (isMembersRemoteEnabled()) {
      void queryClient.invalidateQueries({ queryKey: memberQueryKeys.listAll() })
      void queryClient.invalidateQueries({ queryKey: memberQueryKeys.schoolsListAll() })
      return
    }
    void queryClient.invalidateQueries({ queryKey: ['users', 'list'] })
  }, [queryClient])

  const handleMemberBasicInfoSaved = useCallback(
    (updated: Omit<User, 'password'>, _options?: { skipListInvalidate?: boolean }) => {
      setDrawerUser(updated)
      setDetailBridgeUser(prev => (prev?.id === updated.id ? updated : prev))
      const patchListCache = (
        old: InfiniteData<GetUsersPageResult> | undefined
      ): InfiniteData<GetUsersPageResult> | undefined => {
        if (!old?.pages) return old
        return {
          ...old,
          pages: old.pages.map(page => ({
            ...page,
            users: page.users.map(u =>
              u.id === updated.id ||
              (updated.memberId != null && u.memberId === updated.memberId) ||
              // 학교 목록만 orgId로 매칭. 교사·학교 공유 organizationId로
              // 교사 상세 저장이 기관명을 교사명으로 덮지 않게 한다.
              (updated.role === 'SCHOOL' &&
                u.role === 'SCHOOL' &&
                updated.organizationId != null &&
                u.organizationId === updated.organizationId)
                ? mergeListUserWithFetchedDetail(u, updated)
                : u
            ),
          })),
        }
      }
      // mock 목록 키 — 역할과 무관하게 uuid/memberId 매칭만 하므로 유지
      queryClient.setQueriesData<InfiniteData<GetUsersPageResult>>(
        { queryKey: ['users', 'list'] },
        patchListCache
      )
      // remote: 학교 상세는 schoolsList만, 그 외(교사·강사·개인·관리자)는 list만
      if (updated.role === 'SCHOOL') {
        queryClient.setQueriesData<InfiniteData<GetUsersPageResult>>(
          { queryKey: [...memberQueryKeys.all, 'schoolsList'] },
          patchListCache
        )
      } else {
        queryClient.setQueriesData<InfiniteData<GetUsersPageResult>>(
          { queryKey: [...memberQueryKeys.all, 'list'] },
          patchListCache
        )
      }
    },
    [setDrawerUser, setDetailBridgeUser, queryClient]
  )

  /** 상세 GET 완료 후 모달·URL 반영 (목록 시드 선오픈 없음) */
  const openMemberDetailFetched = useCallback(
    (displayUser: Omit<User, 'password'>, opts?: { replace?: boolean }) => {
      suppressDetailRestoreRef.current = false
      detailCloseIntentRef.current = false
      setSelectedUserId(displayUser.id)
      const replace = opts?.replace ?? false
      const urlUpdates = {
        id: displayUser.id,
        lnb: 'detail-info',
        [USER_DETAIL_PROGRAMS_CHILD_QUERY_KEY]: undefined,
        ...memberDetailUrlParamsFromUser(displayUser),
      }
      // canonical id가 목록 행 id와 같으면 결과가 동일한 replace라 주소창만 한 번 더 깜빡인다
      if (!replace || searchWithUpdatesDiffersFromLocation(urlUpdates)) {
        setParams(urlUpdates, { replace })
      }
      setDetailBridgeUser(displayUser)
      openDrawer(displayUser)
      openedDetailResourceRef.current = memberDetailOpenIdentityFromUser(displayUser)
      pendingOpenedUserIdRef.current = null
    },
    [setSelectedUserId, openDrawer, setParams, queryClient]
  )

  // 사용자 상세 보기 — remote면 상세 GET 완료 후에만 오픈
  const handleView = useCallback(
    async (
      user: Omit<User, 'password'>,
      opts?: { replace?: boolean; skipRemoteFetch?: boolean }
    ) => {
      suppressDetailRestoreRef.current = false
      detailCloseIntentRef.current = false
      pendingOpenedUserIdRef.current = user.id
      setSelectedUserId(user.id)
      setParams(
        {
          id: user.id,
          lnb: 'detail-info',
          [USER_DETAIL_PROGRAMS_CHILD_QUERY_KEY]: undefined,
          ...memberDetailUrlParamsFromUser(user),
        },
        { replace: opts?.replace ?? false }
      )

      if (!isMembersRemoteEnabled() || opts?.skipRemoteFetch) {
        const displayUser = applyTeacherDetailUrlContext(user, {
          affiliatedSchoolName: user.affiliatedSchoolName,
          instructorMemberProfile: user.instructorMemberProfile,
        })
        // 위 setParams가 이미 히스토리 엔트리를 만들었으므로 canonical id 보정은 replace
        openMemberDetailFetched(displayUser, { replace: true })
        return
      }

      setMemberDetailLoading(true)
      try {
        const fetched = await fetchUserById(user.id, {
          memberId: user.memberId,
          organizationId: user.organizationId,
          role: user.role,
          adminAccountId: user.adminAccountId,
          email: user.email,
          instructorMemberProfile: user.instructorMemberProfile,
          roles: user.roles,
        })
        if (!fetched) {
          handleError(new Error('회원 상세를 불러오지 못했습니다.'), {
            defaultMessage: '회원 상세를 불러오지 못했습니다.',
          })
          pendingOpenedUserIdRef.current = null
          openedDetailResourceRef.current = null
          setSearchParams(
            prev => {
              const next = new URLSearchParams(prev)
              next.delete('id')
              next.delete('lnb')
              next.delete(USER_DETAIL_PROGRAMS_CHILD_QUERY_KEY)
              next.delete(USER_DETAIL_AFFILIATED_SCHOOL_QUERY_KEY)
              next.delete(USER_DETAIL_INSTRUCTOR_PROFILE_QUERY_KEY)
              next.delete(USER_DETAIL_MEMBER_ID_QUERY_KEY)
              next.delete(USER_DETAIL_MEMBER_ROLE_QUERY_KEY)
              return next
            },
            { replace: true }
          )
          return
        }
        const storeSeed = useUserStore.getState().usersById[user.id]
        let mergedDetail = mergeListUserWithFetchedDetail(user, fetched)
        if (storeSeed) {
          mergedDetail = mergeListUserWithFetchedDetail(mergedDetail, storeSeed)
        }
        const displayUser = applyTeacherDetailUrlContext(mergedDetail, {
          affiliatedSchoolName: mergedDetail.affiliatedSchoolName ?? user.affiliatedSchoolName,
          instructorMemberProfile:
            mergedDetail.instructorMemberProfile ?? user.instructorMemberProfile,
        })
        // 목록 행 id → 상세 canonical id 교체 — 뒤로가기 1회로 목록에 돌아가도록 replace
        openMemberDetailFetched(displayUser, { replace: true })
      } catch (error) {
        pendingOpenedUserIdRef.current = null
        openedDetailResourceRef.current = null
        setSearchParams(
          prev => {
            const next = new URLSearchParams(prev)
            next.delete('id')
            next.delete('lnb')
            next.delete(USER_DETAIL_PROGRAMS_CHILD_QUERY_KEY)
            next.delete(USER_DETAIL_AFFILIATED_SCHOOL_QUERY_KEY)
            next.delete(USER_DETAIL_INSTRUCTOR_PROFILE_QUERY_KEY)
            next.delete(USER_DETAIL_MEMBER_ID_QUERY_KEY)
            next.delete(USER_DETAIL_MEMBER_ROLE_QUERY_KEY)
            return next
          },
          { replace: true }
        )
        handleError(error, { defaultMessage: '회원 상세를 불러오지 못했습니다.' })
      } finally {
        setMemberDetailLoading(false)
      }
    },
    [setSelectedUserId, fetchUserById, openMemberDetailFetched, setParams, setSearchParams]
  )

  const handleNavigateToLinkedUser = useCallback(
    async (target: AffiliatedTeacherLinkTarget) => {
      const { userId, teacherMemberId, name, assignedGrade } = target
      const schoolReturn = drawerUserRef.current?.role === 'SCHOOL' ? drawerUserRef.current : null
      const schoolNameHint =
        schoolReturn?.schoolInfo?.schoolName?.trim() || schoolReturn?.name?.trim()

      if (schoolReturn) {
        schoolDetailReturnUserRef.current = schoolReturn
      }

      pendingOpenedUserIdRef.current = userId
      openedDetailResourceRef.current = {
        ids: [userId],
        memberId: teacherMemberId,
      }
      setMemberDetailLoading(true)

      try {
        const fetched = await fetchUserById(userId, {
          memberId: teacherMemberId,
          role: 'INSTRUCTOR',
          // 학교 소속 교사 → GET /api/admin/users/{id}/teacher (instructor 아님)
          instructorMemberProfile: 'school_teacher',
        })
        if (!fetched) {
          pendingOpenedUserIdRef.current = null
          if (schoolReturn) schoolDetailReturnUserRef.current = null
          handleError(new Error('교사 회원 정보를 찾을 수 없습니다.'), {
            defaultMessage: '교사 상세를 불러오지 못했습니다.',
          })
          return
        }
        // 소속 교사 목록 진입: 상세 API에 프로필이 없어도 교사 상세로 연다
        let nextUser = fetched
        if (
          fetched.role === 'INSTRUCTOR' &&
          !fetched.instructorMemberProfile &&
          !fetched.affiliatedSchoolUserId
        ) {
          nextUser = {
            ...fetched,
            instructorMemberProfile: 'school_teacher',
            ...(schoolReturn
              ? {
                  affiliatedSchoolUserId: schoolReturn.id,
                  affiliatedSchoolName: schoolNameHint,
                }
              : {}),
          }
        } else if (
          fetched.role !== 'INSTRUCTOR' &&
          !fetched.instructorMemberProfile &&
          schoolReturn
        ) {
          // roles 누락 등으로 INDIVIDUAL로 내려와도 소속 교사 목록 진입은 교사 상세로 연다
          nextUser = {
            ...fetched,
            role: 'INSTRUCTOR',
            instructorMemberProfile: 'school_teacher',
            affiliatedSchoolUserId: schoolReturn.id,
            affiliatedSchoolName: schoolNameHint,
          }
        }

        nextUser = applyAffiliatedTeacherLinkToUser(
          nextUser,
          { name, assignedGrade },
          schoolNameHint
        )

        // 이미 상세 GET 완료 — 재fetch 없이 오픈
        openMemberDetailFetched(nextUser, { replace: false })
      } catch (error) {
        pendingOpenedUserIdRef.current = null
        if (schoolReturn) schoolDetailReturnUserRef.current = null
        handleError(error, { defaultMessage: '교사 상세를 불러오지 못했습니다.' })
      } finally {
        setMemberDetailLoading(false)
      }
    },
    [fetchUserById, openMemberDetailFetched]
  )

  const { toSearch: navigateToAncestorSearch, toMatchingEntry: navigateBackToMatchingEntry } =
    useNavigateToAncestor()

  /**
   * 모달·URL·복귀 스택까지 완전히 닫음 (탈퇴/삭제 플로우 등).
   * 목록 엔트리가 history에 있으면 뒤로, 없으면 replace — 앞쪽에 상세 엔트리를 남기지 않는다.
   */
  const flushUserDetailModal = useCallback(() => {
    suppressDetailRestoreRef.current = true
    detailCloseIntentRef.current = true
    pendingOpenedUserIdRef.current = null
    openedDetailResourceRef.current = null
    setDetailBridgeUser(null)
    setMemberDetailLoading(false)
    schoolDetailReturnUserRef.current = null
    setDrawerUser(null)
    closeDrawer()
    clearSelectedUserId(null)
    navigateToAncestorSearch(prev => {
      const next = new URLSearchParams(prev)
      next.delete('id')
      next.delete('lnb')
      next.delete(USER_DETAIL_PROGRAMS_CHILD_QUERY_KEY)
      next.delete(USER_DETAIL_AFFILIATED_SCHOOL_QUERY_KEY)
      next.delete(USER_DETAIL_INSTRUCTOR_PROFILE_QUERY_KEY)
      next.delete(USER_DETAIL_MEMBER_ID_QUERY_KEY)
      next.delete(USER_DETAIL_MEMBER_ROLE_QUERY_KEY)
      return next
    })
  }, [closeDrawer, clearSelectedUserId, navigateToAncestorSearch, setDrawerUser])

  /** 풀페이지 X — 학교→교사 drill-down 중이면 학교 상세로, 아니면 목록으로 */
  const handleUserDetailModalClose = useCallback(() => {
    const back = schoolDetailReturnUserRef.current
    if (back) {
      schoolDetailReturnUserRef.current = null
      // 지나온 학교 상세 엔트리(LNB 무관)로 뒤로 — URL 복원 effect가 학교 상세를 다시 연다
      if (navigateBackToMatchingEntry(search => search.get('id') === back.id)) return
      handleView(back, { replace: true })
      return
    }
    flushUserDetailModal()
  }, [handleView, flushUserDetailModal, navigateBackToMatchingEntry])

  // 회원 추가
  const handleCreateUser = async (request: CreateUserRequest) => {
    try {
      await createUser(request)
      closeCreateModal()
      invalidateList()
    } catch (error) {
      handleError(error, { defaultMessage: '회원 추가에 실패했습니다.' })
      if (!showIdentityAlreadyRegisteredAlertIfNeeded(error, showAlert)) {
        showActionFailedAlertUnlessShown(
          error,
          getMemberApiErrorMessage(error, '회원 추가에 실패했습니다.')
        )
      }
      throw error
    }
  }

  const handleSchoolRegisterSubmit = async (values: SchoolRegisterModalFormValues) => {
    try {
      // 학교 등록 폼에 계정 아이디(email) 없음 — 로그인 계정/임시 비밀번호 미발급
      await createUser({
        name: values.institutionName.trim(),
        role: 'SCHOOL',
        schoolInfo: {
          schoolName: values.institutionName.trim(),
          address: values.roadAddress.trim(),
        },
        detailAddress: values.detailAddress?.trim() || undefined,
        phone: values.phone,
        neisCode: values.neisCode,
        regionSido: values.regionSido,
        regionSigungu: values.regionSigungu,
        zipCode: values.zipCode,
        isActive: true,
      })
      invalidateList()
    } catch (error) {
      handleError(error, { defaultMessage: '학교 등록에 실패했습니다.' })
      showActionFailedAlertUnlessShown(
        error,
        getMemberApiErrorMessage(error, '학교 등록에 실패했습니다.')
      )
      throw error
    }
  }

  const handleAdminRegisterSubmit = async (values: AdminRegisterModalFormValues) => {
    try {
      const email = values.email.trim()
      await createUser({
        email,
        password: resolveAdminProvisionedTempPassword(email),
        name: values.name.trim(),
        phone: values.contact.trim(),
        gender: registerFormGenderToApiLabel(values.gender),
        birthDate: values.birthDate.trim(),
        role: 'ADMIN',
        adminLevel: 'ADMIN',
        // 모달 필수 검사를 통과한 권한 유형만 온다 (기본값 없음)
        adminRoleCode: values.permissionType
          ? adminPermissionFeeGradeToRoleCode(values.permissionType)
          : undefined,
        isActive: true,
        adminTermsAgreements: buildAdminAccountCreateTermsAgreements({
          consentTermsOfService: values.consentTermsOfService,
          consentPersonal: values.consentPersonalInfo,
          consentMarketing: values.consentMarketing,
          consentMfaSetup: values.consentMfaSetup,
        }),
      })
      invalidateList()
      closeAdminRegisterModal()
      showRegisterCompletedAlert()
    } catch (error) {
      handleError(error, { defaultMessage: '관리자 등록에 실패했습니다.' })
      if (!showIdentityAlreadyRegisteredAlertIfNeeded(error, showAlert)) {
        showActionFailedAlertUnlessShown(
          error,
          getMemberApiErrorMessage(error, '관리자 등록에 실패했습니다.')
        )
      }
      throw error
    }
  }

  const handleInstructorRegisterSubmit = async (
    values: InstructorRegisterModalFormValues,
    snapshots: MemberRegisterConsentWriteSnapshots
  ) => {
    try {
      const emailTrim = values.email.trim()
      const email =
        emailTrim !== '' ? emailTrim : `instructor-${Date.now()}@instructor.jakorea.local`
      const nameTrim = values.name.trim()
      const name = nameTrim !== '' ? nameTrim : '강사'
      const birthDigits = values.birthDate.replace(/\D/g, '')
      const birthDate =
        birthDigits.length === 8
          ? `${birthDigits.slice(0, 4)}-${birthDigits.slice(4, 6)}-${birthDigits.slice(6, 8)}`
          : undefined
      const affiliationParts =
        values.memberType === 'school_teacher'
          ? [
              values.schoolName.trim(),
              values.employmentStatus
                ? SCHOOL_TEACHER_EMPLOYMENT_BADGE_LABEL[values.employmentStatus]
                : '',
            ].filter(Boolean)
          : [
              values.instructorCareer.trim(),
              values.affiliationNone ? '' : values.affiliationName.trim(),
            ].filter(Boolean)
      const created = await createUser({
        email,
        password: resolveAdminProvisionedTempPassword(email),
        name,
        phone: values.contact.trim() || undefined,
        gender: registerFormGenderToApiLabel(values.gender),
        birthDate,
        role: 'INSTRUCTOR',
        affiliation: affiliationParts.length > 0 ? affiliationParts.join(' | ') : undefined,
        instructorType: values.memberType === 'school_teacher' ? 'SCHOOL_TEACHER' : 'GENERAL',
        instructorCmsProfile: instructorProfileFormValuesToCmsProfile(values),
        instructorCmsSettlement: instructorProfileFormValuesToCmsSettlement(values),
        ...(values.jaEvaluationInput ? { jaEvaluation: values.jaEvaluationInput } : {}),
        termsAgreements: buildPreRegisterTermsAgreements(
          {
            consentTermsOfService: values.consentTermsOfService,
            consentPersonal: values.consentPersonal,
            consentTeacherInfo:
              values.memberType === 'school_teacher' ? values.consentTeacherInfo : undefined,
            consentMarketing: values.consentMarketing,
          },
          {
            consentPortrait: values.consentPortrait,
            consentPaymentStatement: values.consentPaymentStatement,
            consentEducatorPledge: values.consentEducatorPledge,
            consentAdministrativeJoint: values.consentAdministrativeJoint,
            consentSexOffenseCheck: values.consentSexOffenseCheck,
          }
        ),
        consentWriteSnapshots: snapshots,
        certifications: buildInstructorRegisterCertifications(values.licenseRows),
        instructorInfo: {
          isBusinessIncome: values.isBusinessIncome === 'yes',
        },
        isActive: true,
      })
      if (!isMembersRemoteEnabled()) {
        invalidateList()
      }
      const patchListCache = (old: InfiniteData<GetUsersPageResult> | undefined) =>
        patchMemberListPagesWithFetchedDetail(old, created)
      queryClient.setQueriesData<InfiniteData<GetUsersPageResult>>(
        { queryKey: ['users', 'list'] },
        patchListCache
      )
      // 강사 등록은 members list만 — schoolsList에 prepend하면 학교 목록이 오염된다
      queryClient.setQueriesData<InfiniteData<GetUsersPageResult>>(
        { queryKey: [...memberQueryKeys.all, 'list'] },
        patchListCache
      )
      closeInstructorRegisterModal()
    } catch (error) {
      handleError(error, { defaultMessage: '강사 등록에 실패했습니다.' })
      if (!showIdentityAlreadyRegisteredAlertIfNeeded(error, showAlert)) {
        showActionFailedAlertUnlessShown(
          error,
          getMemberApiErrorMessage(error, '강사 등록에 실패했습니다.')
        )
      }
      throw error
    }
  }

  // 회원 삭제
  const handleDeleteClick = (user: Omit<User, 'password'>) => {
    if (!guardAdminAction({ roleCode, action: resolveMemberWithdrawAdminAction([user]) })) return
    if (resolvedMemberListKind === 'institutions' && institutionHasRegisteredTeachers(user)) {
      setInstitutionDeleteBlockedCount(1)
      setInstitutionDeleteBlockedOpen(true)
      return
    }
    setDeletingUser(user)
    setBulkDeleteUsers(null)
    setDeleteModalOpen(true)
  }

  const handleDeleteConfirm = async (currentPassword?: string) => {
    const bulk = bulkDeleteUsers && bulkDeleteUsers.length > 0
    const toDelete = bulk ? bulkDeleteUsers! : deletingUser ? [deletingUser] : []
    if (toDelete.length === 0) return

    setDeleteLoading(true)
    try {
      await deleteUsersByListKind(
        toDelete,
        resolvedMemberListKind,
        undefined,
        currentPassword
      )
      setDeleteModalOpen(false)
      setDeletingUser(null)
      setBulkDeleteUsers(null)
      setSelectedRowKeys(prev => prev.filter(key => !toDelete.some(u => String(u.id) === String(key))))
      setSelectedRowsSnapshot(prev => prev.filter(u => !toDelete.some(d => d.id === u.id)))
      invalidateList()
      if (isMemberWithdrawListKind(resolvedMemberListKind)) {
        showAlert({
          title: '회원 탈퇴 완료',
          content: '회원 탈퇴가 완료되었습니다.',
          confirmLabel: '확인',
        })
      } else {
        showDeleteCompletedAlert()
      }
    } catch (error) {
      if (isSchoolDeleteBlockedError(error)) {
        // 소속 교사·회원·참여 이력으로 서버가 막은 경우 — 시안 「학교 삭제 불가 안내」
        setDeleteModalOpen(false)
        setInstitutionDeleteBlockedCount(toDelete.length)
        setInstitutionDeleteBlockedOpen(true)
        return
      }
      handleError(error, { defaultMessage: '회원 삭제에 실패했습니다.' })
      showAlert({
        title: networkAwareAlertTitle(getApiErrorSource(error), '안내'),
        content: error instanceof Error && error.message ? error.message : '회원 삭제에 실패했습니다.',
        confirmLabel: '확인',
      })
    } finally {
      setDeleteLoading(false)
    }
  }

  const handleDeleteCancel = () => {
    setDeleteModalOpen(false)
    setDeletingUser(null)
    setBulkDeleteUsers(null)
  }

  /** 회원 상세 > 탈퇴 확인 모달 확정 — 성공 시에만 상세 닫고 목록으로 */
  const handleWithdrawFromDetail = useCallback(
    async (u: Omit<User, 'password'>, withdrawConfirmationText?: string) => {
      // 관리자 탈퇴 처리는 Master 전용(권한 설정 V1.2)
      if (
        !guardAdminAction({
          roleCode,
          action: resolveMemberWithdrawAdminAction([u]),
        })
      ) {
        return
      }
      setDeleteLoading(true)
      try {
        await deleteUser(u.id, {
          ...resolveDeleteUserOptions(u),
          reason: 'CMS 관리자 회원 삭제',
          // 상세 탈퇴 모달 확인 문구는 `탈퇴` — 삭제용(`typedDeleteConfirm`=`삭제`)이 아닌 탈퇴 필드로 전달
          withdrawConfirmationText,
        })
        setSelectedRowKeys(prev => prev.filter(key => String(key) !== String(u.id)))
        setSelectedRowsSnapshot(prev => prev.filter(row => row.id !== u.id))
        invalidateList()
        flushUserDetailModal()
        if (u.role === 'SCHOOL') {
          showDeleteCompletedAlert()
        } else {
          showAlert({
            title: '회원 탈퇴 완료',
            content: '회원 탈퇴가 완료되었습니다.',
            confirmLabel: '확인',
          })
        }
      } catch (error) {
        if (isSchoolDeleteBlockedError(error)) {
          // 회원 상세 위에서는 공통 알림(최상단)으로 같은 시안 문구를 띄운다
          showAlert({
            title: INSTITUTION_DELETE_BLOCKED_TITLE,
            content: INSTITUTION_DELETE_BLOCKED_DESCRIPTION,
            confirmLabel: '확인',
          })
          throw error
        }
        handleError(error, { defaultMessage: '회원 삭제에 실패했습니다.' })
        showAlert({
          title: networkAwareAlertTitle(getApiErrorSource(error), '안내'),
          content: error instanceof Error && error.message ? error.message : '회원 탈퇴 처리에 실패했습니다.',
          confirmLabel: '확인',
        })
        throw error
      } finally {
        setDeleteLoading(false)
      }
    },
    [flushUserDetailModal, deleteUser, invalidateList, roleCode, showAlert]
  )

  const handleAdminPermissionChange = useCallback(
    async (ctx: { userId: string; nextPermission: AdminPermissionTagVariant }) => {
      // 관리자 권한 유형 변경 = 관리자 수정 → Master 전용
      if (!guardAdminAction({ roleCode, action: 'adminAccountManage' })) return
      setAdminPermissionChangingUserId(ctx.userId)
      try {
        const baseUser =
          listUsers.find(u => u.id === ctx.userId) ??
          (drawerUser?.id === ctx.userId ? drawerUser : undefined) ??
          useUserStore.getState().usersById[ctx.userId]
        const updated = await patchUserBasicInfo(
          ctx.userId,
          {
            listMetrics: { adminPermissionVariant: ctx.nextPermission },
          },
          baseUser
            ? {
                knownRole: baseUser.role,
                memberId: baseUser.memberId,
                baseUser,
              }
            : { knownRole: 'ADMIN' }
        )
        const patchListCache = (
          old: InfiniteData<GetUsersPageResult> | undefined
        ): InfiniteData<GetUsersPageResult> | undefined => {
          if (!old?.pages) return old
          return {
            ...old,
            pages: old.pages.map(page => ({
              ...page,
              users: page.users.map(u =>
                u.id === ctx.userId || u.id === updated.id
                  ? {
                      ...u,
                      ...updated,
                      listMetrics: {
                        ...u.listMetrics,
                        ...updated.listMetrics,
                        adminPermissionVariant: ctx.nextPermission,
                      },
                    }
                  : u
              ),
            })),
          }
        }
        queryClient.setQueriesData<InfiniteData<GetUsersPageResult>>(
          { queryKey: ['users', 'list'] },
          patchListCache
        )
        // 관리자 권한 변경은 members list만 — schoolsList에 쓰지 않는다
        queryClient.setQueriesData<InfiniteData<GetUsersPageResult>>(
          { queryKey: [...memberQueryKeys.all, 'list'] },
          patchListCache
        )
        if (drawerUser?.id === ctx.userId) {
          setDrawerUser(updated)
        }
        setDetailBridgeUser(prev => (prev?.id === ctx.userId ? updated : prev))
      } catch (error) {
        handleError(error, { defaultMessage: '관리자 권한 유형 변경에 실패했습니다.' })
        showActionFailedAlertUnlessShown(
          error,
          getMemberApiErrorMessage(error, '관리자 권한 유형 변경에 실패했습니다.')
        )
      } finally {
        setAdminPermissionChangingUserId(null)
      }
    },
    [patchUserBasicInfo, queryClient, listUsers, drawerUser, setDrawerUser, setDetailBridgeUser, roleCode]
  )

  return (
    <div>
      <FilterTableLayout
        hasActiveFilters={hasActiveFilters}
        bordered={false}
        className={[
          'member-list-filter-layout',
          resolvedMemberListKind === 'institutions'
            ? 'user-list-page--institutions'
            : isAdminMemberList
              ? 'user-list-page--admins'
              : null,
        ]
          .filter(Boolean)
          .join(' ')}
        toolbarAdminAction={isAdminMemberList ? 'adminAccountManage' : 'write'}
        fields={userListFilterFields}
        filters={
          resolvedMemberListKind === 'institutions'
            ? {
                search: pendingFilters.search,
                institutionSido: pendingFilters.institutionSido,
                institutionSigungu: pendingFilters.institutionSigungu,
                createdAtRange: pendingFilters.createdAtRange ?? undefined,
              }
            : resolvedMemberListKind === 'instructors'
              ? {
                  search: pendingFilters.search,
                  jaEvaluationGrade: pendingFilters.jaEvaluationGrade,
                  settlementStatus: pendingFilters.settlementStatus,
                  createdAtRange: pendingFilters.createdAtRange ?? undefined,
                }
              : resolvedMemberListKind === 'admins'
                ? {
                    search: pendingFilters.search,
                    adminPermissionVariant: pendingFilters.adminPermissionVariant,
                    createdAtRange: pendingFilters.createdAtRange ?? undefined,
                  }
                : {
                    search: pendingFilters.search,
                    role: pendingFilters.role,
                    createdAtRange: pendingFilters.createdAtRange ?? undefined,
                  }
        }
        onFilterChange={handleFilterChange}
        onSearch={applySearch}
        loading={filterSearchLoading}
        title={memberListPageTitle(resolvedMemberListKind)}
        description={`총 ${listTotal.toLocaleString()}건`}
        actions={
          <>
            <FilterTableToolbarButton
              variant="delete"
              onClick={() => {
                const toDelete = resolveSelectedListUsers(
                  listUsers,
                  selectedRowKeys,
                  selectedRowsSnapshot
                )
                if (toDelete.length === 0) {
                  showAlert(NO_SELECTION_ALERT)
                  return
                }
                // 탈퇴 안내 팝업을 띄우기 전에 권한부터 확인한다
                if (
                  !guardAdminAction({ roleCode, action: resolveMemberWithdrawAdminAction(toDelete) })
                ) {
                  return
                }
                if (resolvedMemberListKind === 'institutions') {
                  const blocked = toDelete.filter(institutionHasRegisteredTeachers)
                  if (blocked.length > 0) {
                    setInstitutionDeleteBlockedCount(toDelete.length)
                    setInstitutionDeleteBlockedOpen(true)
                    return
                  }
                }
                if (toDelete.length === 1) {
                  setDeletingUser(toDelete[0])
                  setBulkDeleteUsers(null)
                } else {
                  setDeletingUser(null)
                  setBulkDeleteUsers(toDelete)
                }
                setDeleteModalOpen(true)
              }} >
              {resolvedMemberListKind === 'institutions'
                ? '학교 삭제'
                : isMemberWithdrawListKind(resolvedMemberListKind)
                  ? '회원 탈퇴'
                  : '회원 삭제'}
            </FilterTableToolbarButton>
            <FilterTableToolbarButton
              onClick={() => {
                if (resolvedMemberListKind === 'all') {
                  openCreateModal()
                  return
                }
                if (resolvedMemberListKind === 'institutions') {
                  openSchoolRegisterModal()
                  return
                }
                if (resolvedMemberListKind === 'admins') {
                  openAdminRegisterModal()
                  return
                }
                if (resolvedMemberListKind === 'instructors') {
                  openInstructorRegisterModal()
                  return
                }
              }} >
              {resolvedMemberListKind === 'institutions'
                ? '학교 등록'
                : resolvedMemberListKind === 'instructors'
                  ? '강사 등록'
                  : resolvedMemberListKind === 'admins'
                    ? '관리자 등록'
                    : '회원 등록'}
            </FilterTableToolbarButton>
          </>
        }
        excelExport={{
          accessLog: { downloadKind: 'MEMBER_LIST_EXPORT', containedPiiTypes: ['NAME'] },
          downloadAdminAction: isAdminMemberList ? 'adminAccountManage' : 'download',
          columns: userExcelColumns,
          data: userExcelData,
          selectedRowKeys,
        }}
      >
        <UserList
          listKind={resolvedMemberListKind}
          totalCount={listTotal}
          data={listUsers}
          loading={memberDetailLoading}
          onView={handleView}
          onDelete={handleDeleteClick}
          onAdminPermissionChange={handleAdminPermissionChange}
          adminPermissionChangeLoadingUserId={adminPermissionChangingUserId}
          selectedRowKeys={selectedRowKeys}
          onSelectionChange={(keys, rows) => {
            setSelectedRowKeys(keys)
            setSelectedRowsSnapshot(prev => {
              const byId = new Map(prev.map(row => [String(row.id), row]))
              for (const row of rows) byId.set(String(row.id), row)
              return keys
                .map(key => byId.get(String(key)))
                .filter((row): row is UserListRow => row != null)
            })
          }}
          pagination={false}
        />
        <div ref={loadMoreRef} aria-hidden style={{ height: 1 }} />
      </FilterTableLayout>

      {/* 상세 GET 대기 중에도 같은 모달 인스턴스가 스피너를 보여준다 (포털 교체 시 오픈 애니메이션 2회 재생) */}
      <UserDetailFullPageModal
        open={userDetailModalOpen || showMemberDetailLoadingShell}
        user={modalDetailUser}
        basicInfoEntrySource={basicInfoEntrySource}
        onClose={handleUserDetailModalClose}
        onWithdraw={modalDetailUser ? handleWithdrawFromDetail : undefined}
        onNavigateToLinkedUser={handleNavigateToLinkedUser}
        onMemberBasicInfoSaved={handleMemberBasicInfoSaved}
        detailCloseIntentRef={detailCloseIntentRef}
      />

      <MemberRegisterModal
        open={createModalOpen}
        onClose={closeCreateModal}
        onSubmit={handleCreateUser}
        loading={loading}
      />

      <SchoolRegisterModal
        open={schoolRegisterOpen}
        onClose={closeSchoolRegisterModal}
        onSubmit={handleSchoolRegisterSubmit}
        loading={loading}
      />

      <AdminRegisterModal
        open={adminRegisterOpen}
        onClose={closeAdminRegisterModal}
        onSubmit={handleAdminRegisterSubmit}
        loading={loading}
      />

      <InstructorRegisterModal
        open={instructorRegisterOpen}
        onClose={closeInstructorRegisterModal}
        onSubmit={handleInstructorRegisterSubmit}
        loading={loading}
      />

      {deleteModalOpen && memberDeleteGuide && (
        <DeleteGuideModal
          open
          onCancel={handleDeleteCancel}
          onConfirm={handleDeleteConfirm}
          title={memberDeleteGuide.title}
          lines={memberDeleteGuide.lines}
          confirmText={memberDeleteGuide.confirmText}
          confirmVariant="delete"
          confirmInputMode="phrase"
          requiredConfirmInput={memberDeleteGuide.requiredConfirmInput}
          confirmInputPlaceholder={memberDeleteGuide.confirmInputPlaceholder}
          confirmLoading={deleteLoading}
          className={
            resolvedMemberListKind === 'institutions' ? 'delete-guide-modal--school' : undefined
          }
        />
      )}

      <InstitutionDeleteBlockedModal
        open={institutionDeleteBlockedOpen}
        onClose={() => setInstitutionDeleteBlockedOpen(false)}
        selectedCount={institutionDeleteBlockedCount}
      />
    </div>
  )
}
