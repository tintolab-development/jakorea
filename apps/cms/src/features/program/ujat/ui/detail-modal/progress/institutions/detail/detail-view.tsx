import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Spin } from 'antd'
import type { Program } from '@/types/domain'
import { CmsButton, showUpdateCompletedAlert, useCmsAlert } from '@/shared/ui'
import {
  updateOrganizationApplicationRemote,
  type OrganizationApplicationUpdateWire,
} from '@/features/program/general/api/applications-api-client'
import { giveUpProgramParticipantRemote } from '@/features/program/general/api/program-progress-api-client'
import { ProgramEditInfoActions } from '@/features/program/shared/ui/program-edit-info-actions'
import {
  PROGRAM_MANAGER_ADD_COMPLETE_BODY,
  PROGRAM_MANAGER_ADD_COMPLETE_TITLE,
  PROGRAM_MANAGER_ROLE_CHANGE_COMPLETE_BODY,
  PROGRAM_MANAGER_ROLE_CHANGE_COMPLETE_TITLE,
} from '@/features/program/general/lib/program-manager-action-result-messages'
import { upsertAdminCommentByTargetRemote } from '@/features/program/general/api/admin-comments-api-client'
import { parseOrganizationApplicationIdFromSchoolId } from '@/features/program/general/api/adapters/program-post-adapters'
import { getGeneralProgramApiErrorMessage } from '@/features/program/general/api/get-general-program-api-error'
import { useGeneralProgramPosts } from '@/features/program/general/hooks/use-general-program-posts-surveys'
import { shouldUseUjatApplicationsRemoteApi } from '@/features/program/ujat/api/applications-remote-capabilities'
import {
  postUjatEducationClassRemappings,
  postUjatEducationClasses,
} from '@/features/program/ujat/api/education-classes-api'
import { queryKeys as ujatQueryKeys } from '@/features/program/ujat/api/query-keys'
import { useUjatCanWrite } from '@/features/program/ujat/lib/use-can-write'
import {
  isUjatClassRemapInlineFormErrorCode,
  UJAT_CLASS_REMAP_ERROR_TITLES,
} from '@/features/program/ujat/lib/ujat-class-remap-api-error'
import { EnrollmentProgramDetailPostsTab } from '@/features/user/detail/ui/enrollment-program-detail-posts-tab'
import { PersonalInfoRevealButton } from '@/features/user/detail/ui/personal-info-reveal-button'
import { resolveAdminCommentButtonLabel } from '@/features/user/detail/lib/admin-comment-copy'
import { showAdminCommentSavedAlert } from '@/features/user/detail/lib/show-admin-comment-saved-alert'
import { MemberAdminCommentModal } from '@/features/user/detail/ui/modal/member-admin-comment-modal'
import { isMembersRemoteEnabled } from '@/features/user/api/member-remote-capabilities'
import { useAffiliatedTeachersQuery } from '@/features/user/api/hooks/use-member-detail-subresource-queries'
import { isSchoolAffiliatedTeacherRowSelectable } from '@/features/user/detail/lib/school-teacher-employment-status'
import {
  getApiErrorCode,
  readApiErrorAlertMessage,
} from '@/shared/lib/extract-api-error-message'
import { useUjatInstitutionTeacherPrivacyReveal } from '../../../application-institution/shared/use-institution-teacher-privacy-reveal'
import type { UjatEducationProgressInstitutionDetailTab } from '@/features/program/ujat/lib/ujat-program-detail-url'
import {
  UJAT_EDU_PROGRESS_INSTITUTION_DETAIL_TAB_LABELS,
  type UjatEducationProgressInstitutionDetail,
} from './types'
import type {
  UjatInstitutionApplicationGradeBlockDetail,
  UjatInstitutionApplicationTeacherContact,
} from '../../../application-institution/detail/detail-types'
import { UjatEducationProgressInstitutionApplicationTab } from './application-tab'
import {
  UjatEducationProgressInstitutionAssignmentHeaderActions,
  UjatEducationProgressInstitutionAssignmentTab,
  useInstitutionAssignmentTabModel,
} from './assignment-tab'
import {
  UjatEducationProgressActivityWithdrawModal,
  type UjatEducationProgressActivityWithdrawPayload,
} from '../../shared/activity-withdraw-modal'
import { UjatEducationProgressChangeClassModal } from './change-class-modal'
import {
  applyClassChangesToGradeBlocks,
  applyClassChangesToSchedules,
  buildEducationClassRemappingRequest,
  resolveRegionKeyForInstitution,
  type ChangeClassConfirmPayload,
} from './change-class'
import {
  buildEducationClassAddRequest,
  carryOverGradeTextbooks,
  gradeBlocksFromEducationClasses,
} from './add-class'
import type { UjatEducationProgressAddClassConfirmPayload } from './add-class-modal'
import {
  mergePendingClassesIntoGradeBlocks,
  removeClassesFromGradeBlocks,
} from './grade-blocks'
import {
  buildUjatInstitutionInfoUpdateRequest,
  hasUjatInstitutionInfoUpdateFields,
} from './application-info-update'
import { canRequestUjatInstitutionGiveUp } from './participant-status'
import {
  buildUjatInstitutionTeacherOptions,
  resolveUjatInstitutionTeacherMemberIdChange,
} from './teacher-options'
import './detail.css'

const CLASS_ADD_ERROR_TITLES: Record<string, string> = {
  UJAT_CLASS_ADD_DUPLICATE: '이미 등록된 학급입니다',
  UJAT_EDUCATION_CLASS_DUPLICATE: '이미 등록된 학급입니다',
  UJAT_CLASS_ADD_REVISION_CONFLICT: '학급 정보가 변경되었습니다',
  UJAT_EDUCATION_CLASS_REVISION_CONFLICT: '학급 정보가 변경되었습니다',
  ORGANIZATION_APPLICATION_NOT_FOUND: '기관 신청을 찾을 수 없습니다',
}


export function UjatEducationProgressInstitutionDetailView({
  detail,
  program,
  activeTab,
  onSelectTab,
}: {
  detail: UjatEducationProgressInstitutionDetail
  program: Program
  activeTab: UjatEducationProgressInstitutionDetailTab
  onSelectTab: (tab: UjatEducationProgressInstitutionDetailTab) => void
}) {
  const { showAlert } = useCmsAlert()
  const queryClient = useQueryClient()
  const canWrite = useUjatCanWrite()
  const [postWriteModalOpen, setPostWriteModalOpen] = useState(false)
  const [withdrawConfirmOpen, setWithdrawConfirmOpen] = useState(false)
  const [changeClassModalOpen, setChangeClassModalOpen] = useState(false)
  const [changeClassConfirming, setChangeClassConfirming] = useState(false)
  const [addClassConfirming, setAddClassConfirming] = useState(false)
  const [givingUp, setGivingUp] = useState(false)
  const [isApplicationInfoEditing, setIsApplicationInfoEditing] = useState(false)
  const [savingApplicationInfo, setSavingApplicationInfo] = useState(false)
  const [adminCommentModalOpen, setAdminCommentModalOpen] = useState(false)
  const [savingComment, setSavingComment] = useState(false)
  const [adminComment, setAdminComment] = useState(() => detail.adminComment)
  const [adminCommentDraft, setAdminCommentDraft] = useState(() => detail.adminComment)
  const remoteReady = shouldUseUjatApplicationsRemoteApi()
  const applicationNumericId = parseOrganizationApplicationIdFromSchoolId(detail.institutionId)
  // 상세 주소·담당 교사 정보 표시값은 기관 신청 상세 GET이 SSOT. 저장 후 invalidate 재조회로 다시 그린다.
  const addressDetail = detail.applicationDetail.addressDetail
  const teacherContact = detail.applicationDetail.teacherContact
  const [addressDetailDraft, setAddressDetailDraft] = useState(
    () => detail.applicationDetail.addressDetail
  )
  const [teacherContactDraft, setTeacherContactDraft] =
    useState<UjatInstitutionApplicationTeacherContact>(() => detail.applicationDetail.teacherContact)
  const [assignmentDataRevision, setAssignmentDataRevision] = useState(0)
  const [gradeBlocks, setGradeBlocks] = useState<UjatInstitutionApplicationGradeBlockDetail[]>(
    () => detail.applicationDetail.gradeBlocks
  )

  useEffect(() => {
    setWithdrawConfirmOpen(false)
    setChangeClassModalOpen(false)
    setChangeClassConfirming(false)
    setAddClassConfirming(false)
    setIsApplicationInfoEditing(false)
    setAdminCommentModalOpen(false)
    setAdminComment(detail.adminComment)
    setAdminCommentDraft(detail.adminComment)
    setAddressDetailDraft(detail.applicationDetail.addressDetail)
    setTeacherContactDraft(detail.applicationDetail.teacherContact)
    setAssignmentDataRevision(0)
    setGradeBlocks(detail.applicationDetail.gradeBlocks)
  }, [
    detail.adminComment,
    detail.institutionId,
    detail.half,
    detail.applicationDetail.addressDetail,
    detail.applicationDetail.gradeBlocks,
    detail.applicationDetail.teacherContact,
  ])

  const detailWithGradeBlocks = useMemo(
    (): UjatEducationProgressInstitutionDetail => ({
      ...detail,
      adminComment,
      applicationDetail: {
        ...detail.applicationDetail,
        gradeBlocks,
      },
    }),
    [adminComment, detail, gradeBlocks]
  )

  const assignmentTabModel = useInstitutionAssignmentTabModel({
    detail: detailWithGradeBlocks,
    programId: program.id,
    dataRevision: assignmentDataRevision,
  })

  const {
    posts: remotePosts,
    files: remotePostFiles,
    loading: postsLoading,
    isRemoteDataSource: postsRemote,
    invalidatePosts,
    removeDeletedPost,
  } = useGeneralProgramPosts(program.id)
  const postsForTab = useMemo(() => (postsRemote ? remotePosts : null), [postsRemote, remotePosts])
  const filesForTab = useMemo(
    () => (postsRemote ? remotePostFiles : null),
    [postsRemote, remotePostFiles]
  )

  const {
    personalInfoRevealed,
    openPersonalInfoRevealConfirm,
    confirmModal: personalInfoRevealModal,
    programPrivacyPending,
  } = useUjatInstitutionTeacherPrivacyReveal({
    institutionId: detail.institutionId,
    programId: program.id,
    accessItemLabel: `${detail.institutionName} 참여 기관 신청 정보`,
  })

  // 담당 교사는 기관 소속 교사 선택(teacherMemberId)으로만 바뀐다 — 일반 참여 기관 상세와 같은 소속 교사 API·필터.
  const organizationId = detail.organizationId ?? undefined
  const canFetchAffiliatedTeachers = Boolean(isMembersRemoteEnabled() && organizationId != null)
  const affiliatedTeachersQuery = useAffiliatedTeachersQuery(
    detail.teacherMemberId ?? undefined,
    canFetchAffiliatedTeachers && isApplicationInfoEditing,
    organizationId
  )
  const teacherOptions = useMemo(
    () =>
      buildUjatInstitutionTeacherOptions({
        rows:
          canFetchAffiliatedTeachers && isApplicationInfoEditing && affiliatedTeachersQuery.data
            ? affiliatedTeachersQuery.data.filter(row =>
                isSchoolAffiliatedTeacherRowSelectable(row.employmentStatus)
              )
            : null,
        currentTeacherName: isApplicationInfoEditing
          ? teacherContactDraft.teacherName
          : teacherContact.teacherName,
      }),
    [
      affiliatedTeachersQuery.data,
      canFetchAffiliatedTeachers,
      isApplicationInfoEditing,
      teacherContact.teacherName,
      teacherContactDraft.teacherName,
    ]
  )

  const tabKeys = useMemo(
    () =>
      Object.keys(
        UJAT_EDU_PROGRESS_INSTITUTION_DETAIL_TAB_LABELS
      ) as UjatEducationProgressInstitutionDetailTab[],
    []
  )

  const withdrawScheduleOptions = useMemo(
    () =>
      detail.confirmedScheduleRows.map(row => ({
        value: row.id,
        label: row.dateDisplay,
      })),
    [detail.confirmedScheduleRows]
  )

  // 활동 포기 허용은 서버 participantAvailableActions(GIVE_UP)가 SSOT. 포기된 기관·불가 상태는 비활성.
  const canRequestWithdraw = detail.participantState
    ? canRequestUjatInstitutionGiveUp(detail.participantState)
    : false

  const handleRequestWithdraw = useCallback(() => {
    if (!canRequestWithdraw) return
    setWithdrawConfirmOpen(true)
  }, [canRequestWithdraw])

  const handleCancelWithdraw = useCallback(() => {
    if (givingUp) return
    setWithdrawConfirmOpen(false)
  }, [givingUp])

  const changeClassRemoteScheduleRows = useMemo(
    () =>
      assignmentTabModel.sections.map(section => ({
        id: section.scheduleId,
        dateDisplay: section.dateDisplay,
        isoDate: section.isoDate,
        numericScheduleId: section.numericScheduleId,
      })),
    [assignmentTabModel.sections]
  )

  const invalidateAfterClassRemap = useCallback(
    async (programId: string, institutionId: string) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: [
            ...ujatQueryKeys.execution(),
            'institution-assignment',
            programId,
            institutionId,
          ],
        }),
        queryClient.invalidateQueries({
          queryKey: ujatQueryKeys.allocationMatrixRoot(programId),
        }),
        queryClient.invalidateQueries({
          queryKey: ujatQueryKeys.partnerAssignmentsRoot(programId),
        }),
        queryClient.invalidateQueries({
          queryKey: ujatQueryKeys.organizationDetail(programId, institutionId),
        }),
        queryClient.invalidateQueries({
          queryKey: [
            ...ujatQueryKeys.organizationDetail(programId, institutionId),
            'education-classes',
          ],
        }),
        queryClient.invalidateQueries({
          queryKey: ujatQueryKeys.organizationTemporarySchedule(programId, institutionId),
        }),
      ])
    },
    [queryClient]
  )

  const handleConfirmWithdraw = useCallback(
    async (payload: UjatEducationProgressActivityWithdrawPayload) => {
      const programId = String(program.id)
      const participantId = detail.participantId
      if (!remoteReady || !programId || participantId == null) {
        showAlert({
          title: '활동 포기 처리 실패',
          content: '기관 신청 API가 활성화되지 않았거나 참여 기관 ID가 올바르지 않습니다.',
        })
        return
      }
      const selectedSchedule = detail.confirmedScheduleRows.find(
        row => row.id === payload.stopScheduleRowId
      )
      if (!selectedSchedule || selectedSchedule.scheduleId == null) {
        showAlert({
          title: '활동 포기 처리 실패',
          content: '선택한 교육 일정 정보를 확인할 수 없습니다. 다시 시도해 주세요.',
        })
        return
      }
      setGivingUp(true)
      try {
        await giveUpProgramParticipantRemote(programId, String(participantId), {
          reason: `활동 포기 (${selectedSchedule.dateDisplay})`,
          stopScheduleId: selectedSchedule.scheduleId,
          faultParty: payload.faultParty,
        })
        setWithdrawConfirmOpen(false)
        await Promise.all([
          invalidateAfterClassRemap(programId, detail.institutionId),
          queryClient.invalidateQueries({
            queryKey: ujatQueryKeys.organizationApplicationsRoot(programId),
          }),
        ])
        showAlert({
          title: '활동 포기',
          content: `${detail.institutionName} 기관이 활동 포기 처리되었습니다.`,
        })
      } catch (error) {
        showAlert({
          title: '활동 포기 처리 실패',
          content: readApiErrorAlertMessage(
            error,
            '활동 포기 처리에 실패했습니다. 다시 시도해 주세요.'
          ),
        })
      } finally {
        setGivingUp(false)
      }
    },
    [
      detail.confirmedScheduleRows,
      detail.institutionId,
      detail.institutionName,
      detail.participantId,
      invalidateAfterClassRemap,
      program.id,
      queryClient,
      remoteReady,
      showAlert,
    ]
  )

  const handleConfirmAddClasses = useCallback(
    async (payload: UjatEducationProgressAddClassConfirmPayload) => {
      const programId = String(program.id)
      const remoteEnabled = shouldUseUjatApplicationsRemoteApi() && Boolean(programId)

      if (!remoteEnabled) {
        setGradeBlocks(prev =>
          mergePendingClassesIntoGradeBlocks(
            removeClassesFromGradeBlocks(prev, payload.removed),
            payload.added
          )
        )
        showAlert({
          title: PROGRAM_MANAGER_ADD_COMPLETE_TITLE,
          content: PROGRAM_MANAGER_ADD_COMPLETE_BODY,
        })
        return
      }

      const body = buildEducationClassAddRequest(payload.added, payload.expectedRevision)
      if (!body) {
        showAlert({
          title: '학급 추가 실패',
          content: '추가할 학급 정보를 확인해 주세요.',
        })
        throw new Error('empty education-class add payload')
      }

      setAddClassConfirming(true)
      try {
        const response = await postUjatEducationClasses(
          programId,
          detail.institutionId,
          body
        )
        const remoteClasses = response.classes ?? []
        // 응답 classes 가 SSOT. 비어 있으면 invent 금지 — invalidate 후 재조회에 맡김.
        if (remoteClasses.length > 0) {
          setGradeBlocks(prev =>
            carryOverGradeTextbooks(gradeBlocksFromEducationClasses(remoteClasses), prev)
          )
        }
        setAssignmentDataRevision(revision => revision + 1)
        await invalidateAfterClassRemap(programId, detail.institutionId)
        showAlert({
          title: PROGRAM_MANAGER_ADD_COMPLETE_TITLE,
          content:
            remoteClasses.length > 0
              ? PROGRAM_MANAGER_ADD_COMPLETE_BODY
              : '저장 요청은 완료되었습니다. 응답 classes가 비어 있어 목록을 다시 불러옵니다. 여전히 비면 서버 동기화를 확인해 주세요.',
        })
      } catch (error) {
        const code = getApiErrorCode(error)
        showAlert({
          title: (code && CLASS_ADD_ERROR_TITLES[code]) || '학급 추가 실패',
          content: readApiErrorAlertMessage(error, '교육 학급을 추가하지 못했습니다.'),
        })
        if (
          code === 'UJAT_CLASS_ADD_REVISION_CONFLICT' ||
          code === 'UJAT_EDUCATION_CLASS_REVISION_CONFLICT'
        ) {
          await invalidateAfterClassRemap(programId, detail.institutionId)
        }
        throw error
      } finally {
        setAddClassConfirming(false)
      }
    },
    [detail.institutionId, invalidateAfterClassRemap, program.id, showAlert]
  )

  const handleConfirmChangeClass = useCallback(
    async (payload: ChangeClassConfirmPayload) => {
      const programId = String(program.id)
      const remoteEnabled = shouldUseUjatApplicationsRemoteApi() && Boolean(programId)

      if (remoteEnabled) {
        const body = buildEducationClassRemappingRequest(payload)
        if (!body) {
          showAlert({
            title: '학급 변경 실패',
            content: '교육 학급 버전 정보를 확인한 뒤 다시 시도해 주세요.',
          })
          return
        }
        if (body.applyFromScheduleId == null && !body.applyFromDate) {
          showAlert({
            title: '학급 변경 실패',
            content: '변경사항 적용 일정을 선택해 주세요.',
          })
          return
        }

        setChangeClassConfirming(true)
        try {
          const response = await postUjatEducationClassRemappings(
            programId,
            detail.institutionId,
            body
          )
          const remoteClasses = response.classes ?? []
          // 응답 classes 가 SSOT. 비면 invent 금지 — invalidate 재조회에 맡김.
          if (remoteClasses.length > 0) {
            setGradeBlocks(prev =>
              carryOverGradeTextbooks(gradeBlocksFromEducationClasses(remoteClasses), prev)
            )
          }
          setAssignmentDataRevision(revision => revision + 1)
          setChangeClassModalOpen(false)
          await invalidateAfterClassRemap(programId, detail.institutionId)
          showAlert({
            title: PROGRAM_MANAGER_ROLE_CHANGE_COMPLETE_TITLE,
            content: PROGRAM_MANAGER_ROLE_CHANGE_COMPLETE_BODY,
          })
        } catch (error) {
          const code = getApiErrorCode(error)
          if (code === 'UJAT_CLASS_REMAP_REVISION_CONFLICT') {
            await invalidateAfterClassRemap(programId, detail.institutionId)
            showAlert({
              title: UJAT_CLASS_REMAP_ERROR_TITLES.UJAT_CLASS_REMAP_REVISION_CONFLICT,
              content:
                '다른 작업으로 학급 정보가 변경되었습니다. 교육 학급 목록을 다시 불러왔습니다. 기존 학급을 다시 선택한 뒤 저장해 주세요.',
            })
          } else if (isUjatClassRemapInlineFormErrorCode(code)) {
            throw error
          } else {
            showAlert({
              title: (code && UJAT_CLASS_REMAP_ERROR_TITLES[code]) || '학급 변경 실패',
              content: readApiErrorAlertMessage(
                error,
                '교육 학년 및 학급 변경을 저장하지 못했습니다.'
              ),
            })
          }
        } finally {
          setChangeClassConfirming(false)
        }
        return
      }

      const regionKey = resolveRegionKeyForInstitution(detail.institutionId)
      if (regionKey) {
        applyClassChangesToSchedules(detail, regionKey, payload)
      }
      setGradeBlocks(prev => applyClassChangesToGradeBlocks(prev, payload.mappings))
      setAssignmentDataRevision(revision => revision + 1)
      setChangeClassModalOpen(false)
      showAlert({
        title: PROGRAM_MANAGER_ROLE_CHANGE_COMPLETE_TITLE,
        content: PROGRAM_MANAGER_ROLE_CHANGE_COMPLETE_BODY,
      })
    },
    [detail, invalidateAfterClassRemap, program.id, showAlert]
  )

  const handleApplicationInfoButtonClick = useCallback(async () => {
    if (!isApplicationInfoEditing) {
      setAddressDetailDraft(addressDetail)
      setTeacherContactDraft(teacherContact)
      setIsApplicationInfoEditing(true)
      return
    }
    if (savingApplicationInfo) return

    const body = buildUjatInstitutionInfoUpdateRequest({
      addressDetailDraft,
      addressDetailBaseline: addressDetail,
      teacherContactDraft,
      teacherContactBaseline: teacherContact,
      teacherMemberId: resolveUjatInstitutionTeacherMemberIdChange({
        teacherNameDraft: teacherContactDraft.teacherName,
        teacherOptions,
        currentTeacherMemberId: detail.teacherMemberId,
      }),
    })
    if (!hasUjatInstitutionInfoUpdateFields(body)) {
      setIsApplicationInfoEditing(false)
      showUpdateCompletedAlert()
      return
    }
    const programId = String(program.id)
    if (applicationNumericId == null || !remoteReady || !programId) {
      showAlert({
        title: '저장 실패',
        content: '기관 신청 API가 활성화되지 않았거나 신청 ID가 올바르지 않습니다.',
      })
      return
    }

    setSavingApplicationInfo(true)
    try {
      // 상세 주소를 비우면 null 전송(BE present 추적으로 지움). generated 타입은 null을 빠뜨린다.
      await updateOrganizationApplicationRemote(
        String(applicationNumericId),
        body as OrganizationApplicationUpdateWire
      )
      await queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.organizationApplicationsRoot(programId),
      })
      setIsApplicationInfoEditing(false)
      showUpdateCompletedAlert()
    } catch (error) {
      showAlert({
        title: '저장 실패',
        content: readApiErrorAlertMessage(error, '신청 정보를 저장하지 못했습니다.'),
      })
    } finally {
      setSavingApplicationInfo(false)
    }
  }, [
    addressDetail,
    addressDetailDraft,
    applicationNumericId,
    detail.teacherMemberId,
    isApplicationInfoEditing,
    program.id,
    queryClient,
    remoteReady,
    savingApplicationInfo,
    showAlert,
    teacherContact,
    teacherContactDraft,
    teacherOptions,
  ])

  const handleApplicationInfoCancel = useCallback(() => {
    if (savingApplicationInfo) return
    setAddressDetailDraft(addressDetail)
    setTeacherContactDraft(teacherContact)
    setIsApplicationInfoEditing(false)
  }, [addressDetail, savingApplicationInfo, teacherContact])

  const handleAdminCommentEditEnter = useCallback(() => {
    if (isApplicationInfoEditing) return
    setAdminCommentDraft(adminComment)
    setAdminCommentModalOpen(true)
  }, [adminComment, isApplicationInfoEditing])

  const handleAdminCommentSave = useCallback(async () => {
    if (applicationNumericId == null || !remoteReady) {
      showAlert({
        title: '저장 실패',
        content: '기관 신청 API가 활성화되지 않았거나 신청 ID가 올바르지 않습니다.',
      })
      return
    }
    setSavingComment(true)
    try {
      const result = await upsertAdminCommentByTargetRemote({
        targetType: 'ORGANIZATION_APPLICATION',
        targetId: applicationNumericId,
        screenCode: 'ORGANIZATION_APPLICATION',
        comment: adminCommentDraft,
      })
      const nextComment = result.commentText ?? ''
      setAdminComment(nextComment)
      setAdminCommentDraft(nextComment)
      setAdminCommentModalOpen(false)
      await queryClient.invalidateQueries({
        queryKey: ujatQueryKeys.organizationApplicationComments(
          String(program.id),
          detail.institutionId
        ),
      })
      showAdminCommentSavedAlert(adminComment)
    } catch (error) {
      showAlert({
        title: '저장 실패',
        content: getGeneralProgramApiErrorMessage(error, '관리자 코멘트를 저장하지 못했습니다.'),
      })
    } finally {
      setSavingComment(false)
    }
  }, [
    adminCommentDraft,
    applicationNumericId,
    detail.institutionId,
    program.id,
    queryClient,
    remoteReady,
    showAlert,
    adminComment,
  ])

  const handleAdminCommentModalCancel = useCallback(() => {
    setAdminCommentModalOpen(false)
  }, [])

  return (
    <div className="ujat-education-progress-institution-detail">
      <div className="program-detail-fullpage-modal__tabs-row ujat-education-progress-institution-detail__tabs-row">
        <div className="program-detail-fullpage-modal__tabs">
          {tabKeys.map(key => (
            <button
              key={key}
              type="button"
              className={`program-detail-fullpage-modal__tab ${
                activeTab === key ? 'program-detail-fullpage-modal__tab--active' : ''
              }`}
              onClick={() => onSelectTab(key)}
            >
              <span className="program-detail-fullpage-modal__tab-label">
                {UJAT_EDU_PROGRESS_INSTITUTION_DETAIL_TAB_LABELS[key]}
              </span>
            </button>
          ))}
        </div>

        {activeTab === 'application' ? (
          <div className="program-detail-fullpage-modal__header-actions">
            {!isApplicationInfoEditing && (
              <CmsButton
                type="button"
                variant="delete"
                size="h40"
                disabled={!canRequestWithdraw || givingUp}
                onClick={handleRequestWithdraw} >
                활동 포기
              </CmsButton>
            
)}
            <ProgramEditInfoActions
              canWrite={canWrite}
              size="h40"
              isEditing={isApplicationInfoEditing}
              saving={savingApplicationInfo}
              onEdit={() => {
                void handleApplicationInfoButtonClick()
              }}
              onCancel={handleApplicationInfoCancel}
              onSave={() => {
                void handleApplicationInfoButtonClick()
              }} />
            {!isApplicationInfoEditing ? (
              <>
                <CmsButton
                    type="button"
                    variant="primary"
                    size="h40"
                    onClick={handleAdminCommentEditEnter} >
                    {resolveAdminCommentButtonLabel(adminComment)}
                  </CmsButton>
                <PersonalInfoRevealButton disabled={programPrivacyPending}
                  labelMode="stickyReveal"
                  revealed={personalInfoRevealed}
                  cmsVariant="primary"
                  cmsSize="h40"
                  onClick={openPersonalInfoRevealConfirm} />
              </>
            ) : null}
          </div>
        ) : null}

        {activeTab === 'assignment' ? (
          <div className="program-detail-fullpage-modal__header-actions">
            <UjatEducationProgressInstitutionAssignmentHeaderActions
              onChangeClass={() => setChangeClassModalOpen(true)}
              onExcelDownload={() => {
                void assignmentTabModel.exportExcel()
              }}
              isExcelExporting={assignmentTabModel.isExporting}
            />
          </div>
        ) : null}

        {activeTab === 'posts' ? (
          <div className="program-detail-fullpage-modal__header-actions">
            <CmsButton
              type="button"
              variant="primary"
              size="large"
              onClick={() => setPostWriteModalOpen(true)} >
              게시글 등록
            </CmsButton>
          </div>
        ) : null}
      </div>

      <div className="program-detail-fullpage-modal__content">
        {activeTab === 'application' ? (
          <div className="program-detail-fullpage-modal__info-tab">
            <UjatEducationProgressInstitutionApplicationTab
              detail={detailWithGradeBlocks}
              programId={String(program.id)}
              personalInfoRevealed={personalInfoRevealed}
              gradeBlocks={gradeBlocks}
              onGradeBlocksChange={setGradeBlocks}
              isApplicationInfoEditing={isApplicationInfoEditing}
              addressDetailDraft={addressDetailDraft}
              onAddressDetailDraftChange={setAddressDetailDraft}
              teacherContactDraft={teacherContactDraft}
              onTeacherContactDraftChange={setTeacherContactDraft}
              teacherOptions={teacherOptions}
              isTeacherOptionsLoading={affiliatedTeachersQuery.isLoading}
              isAdminCommentEditing={false}
              adminCommentDraft=""
              onAdminCommentDraftChange={() => {}}
              addClassConfirming={addClassConfirming}
              onConfirmAddClasses={handleConfirmAddClasses}
            />
          </div>
        ) : null}

        {activeTab === 'assignment' ? (
          <div className="program-detail-fullpage-modal__info-tab">
            <UjatEducationProgressInstitutionAssignmentTab model={assignmentTabModel} />
          </div>
        ) : null}

        {activeTab === 'posts' ? (
          <div className="program-detail-fullpage-modal__info-tab ujat-education-progress-institution-detail__posts-tab-wrap">
            {postsLoading ? (
              <div className="page-content-loading" role="status">
                <Spin size="large" />
              </div>
            ) : (
              <EnrollmentProgramDetailPostsTab
                program={program}
                schoolId={detail.institutionId}
                showWriteButtonInSection={false}
                writeModalOpen={postWriteModalOpen}
                onWriteModalOpenChange={setPostWriteModalOpen}
                postsOverride={postsForTab}
                filesOverride={filesForTab}
                onPostWriteSuccess={() => {
                  void invalidatePosts()
                }}
                onPostDeleted={postId => {
                  void removeDeletedPost(postId)
                }}
              />
            )}
          </div>
        ) : null}
      </div>

      <div className="ujat-education-progress-institution-detail__page-bottom-spacer" aria-hidden />

      {personalInfoRevealModal}

      <UjatEducationProgressActivityWithdrawModal
        open={withdrawConfirmOpen}
        participantName={detail.institutionName}
        subjectKind="institution"
        scheduleOptions={withdrawScheduleOptions}
        submitting={givingUp}
        onCancel={handleCancelWithdraw}
        onConfirm={payload => {
          void handleConfirmWithdraw(payload)
        }}
      />

      <UjatEducationProgressChangeClassModal
        open={changeClassModalOpen}
        programId={String(program.id)}
        half={detail.half}
        detail={detail}
        gradeBlocks={gradeBlocks}
        remoteScheduleRows={changeClassRemoteScheduleRows}
        confirming={changeClassConfirming}
        onCancel={() => {
          if (changeClassConfirming) return
          setChangeClassModalOpen(false)
        }}
        onConfirm={handleConfirmChangeClass}
      />
      <MemberAdminCommentModal
        open={adminCommentModalOpen}
        value={adminCommentDraft}
        allowEmpty={Boolean(adminComment.trim())}
        mode={adminComment.trim() ? 'edit' : 'create'}
        loading={savingComment}
        onChange={setAdminCommentDraft}
        onCancel={handleAdminCommentModalCancel}
        onConfirm={() => {
          void handleAdminCommentSave()
        }}
      />
    </div>
  )
}
