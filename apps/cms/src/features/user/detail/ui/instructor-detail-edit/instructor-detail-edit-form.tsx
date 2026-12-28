/**
 * 강사 상세 — 정보 수정 모드
 * 신규 등록(`InstructorProfileFormBody`)과 동일 구성 + 상세 전용 메타/강사비 등급
 */

import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { Form } from 'antd'
import type { ApplicantInstructorRow } from '@/features/program/shared/model/applicant-instructor'
import type { User } from '@/types/user'
import type { AdminProvisionedMemberBasicInfoDraft } from '@/features/user/detail/lib/admin-provisioned-member-basic-info-draft'
import {
  mapInstructorProfileFormToBasicInfoDraftPartial,
  mapInstructorFormConsentToEditableTermsAgreements,
  mapUserToInstructorProfileFormValues,
  isInstructorConsentFormFieldKey,
} from '@/features/user/detail/lib/map-user-to-instructor-profile-form'
import { resolveInstructorMemberProfile } from '@/entities/user/lib/resolve-instructor-member-profile'
import { socialView } from '@/features/user/detail/ui/user-basic-info/display'
import { InstructorJaEvaluationGradeField } from '@/features/user/detail/ui/user-basic-info/instructor-ja-grade-field'
import {
  normalizePermissionApprovalStatus,
  PermissionApprovalStatusWithResend,
  settlementStatusView,
} from '@/features/user/detail/ui/user-basic-info/status'
import {
  InstructorProfileFormBody,
  type InstructorProfileFormValues,
} from '@/features/user/shared/ui/instructor-profile-form'
import type { InstructorConsentFieldKey } from '@/features/user/shared/lib/instructor-consent-field-map'
import {
  createEmptyMemberRegisterConsentWriteSnapshots,
  upsertConsentAgreementWriteSnapshot,
  upsertConsentCrimeWriteSnapshot,
  type MemberConsentAgreementDraftSnapshot,
  type MemberConsentCrimeDraftSnapshot,
} from '@/features/user/shared/lib/member-register-consent-write-snapshot'
import { isInstructorDetailEditBasicInfoMissing } from '@/features/user/shared/lib/validate-cms-instructor-detail-edit'
import { DetailInfoForm } from '@/shared/components/detail-info-form'
import { CmsSelect } from '@/shared/ui'
import { INSTRUCTOR_FEE_GRADE_OPTIONS } from '@/features/program/shared/model/program-wage-info'
import { normalizeInstructorFeeGradeSelectValue } from '@/features/user/api/map-instructor-activity-display'
import { formatDate } from '@/shared/utils'
import '@/features/user/shared/ui/instructor-register-modal.css'
import '@/features/user/detail/ui/user-basic-info-section.css'
import './instructor-detail-edit-form.css'

/**
 * 강사 상세 기본 정보의 **수정 UI SSOT 판정** — 조회 카드
 * (`InstructorMetaSection`/`InstructorSection`) 대신 이 폼을 렌더할지.
 *
 * 수정 진입 자체가 `startBasicInfoEdit`에서 `role === 'INSTRUCTOR' && bodyKey === 'instructor'`
 * 로만 허용되므로, 강사 편집 중에는 항상 이 폼이 조회 카드를 대체한다.
 * draft·onChange를 함께 반환해 호출부에서 별도 non-null 처리가 필요 없다.
 */
export function resolveInstructorRegisterLikeEdit(params: {
  user: Pick<Omit<User, 'password'>, 'role'>
  memberInfoEditing?: boolean
  memberInfoDraft?: AdminProvisionedMemberBasicInfoDraft | null
  onMemberInfoDraftChange?: (partial: Partial<AdminProvisionedMemberBasicInfoDraft>) => void
}): Pick<InstructorDetailEditFormProps, 'memberInfoDraft' | 'onMemberInfoDraftChange'> | null {
  const { user, memberInfoEditing, memberInfoDraft, onMemberInfoDraftChange } = params
  if (!memberInfoEditing || user.role !== 'INSTRUCTOR') return null
  if (memberInfoDraft == null || onMemberInfoDraftChange == null) return null
  return { memberInfoDraft, onMemberInfoDraftChange }
}

export interface InstructorDetailEditFormProps {
  user: Omit<User, 'password'>
  instructorResumeApplicantRow: ApplicantInstructorRow | null
  memberInfoDraft: AdminProvisionedMemberBasicInfoDraft
  onMemberInfoDraftChange: (partial: Partial<AdminProvisionedMemberBasicInfoDraft>) => void
  instructorEditDraftFlushRef?: MutableRefObject<
    (() => Partial<AdminProvisionedMemberBasicInfoDraft>) | null
  >
  onOpenJaGradeEvaluation?: () => void
  isInstructorPermissionDetail?: boolean
}

export function InstructorDetailEditForm({
  user,
  instructorResumeApplicantRow,
  memberInfoDraft,
  onMemberInfoDraftChange,
  instructorEditDraftFlushRef,
  onOpenJaGradeEvaluation,
  isInstructorPermissionDetail = false,
}: InstructorDetailEditFormProps) {
  const [form] = Form.useForm<InstructorProfileFormValues>()
  const isSchoolTeacherOnly =
    !isInstructorPermissionDetail &&
    resolveInstructorMemberProfile(user) === 'school_teacher'

  /** 강사비 등급 칸이 보이는 화면에서만 필수 */
  const requireFeeGrade = !isInstructorPermissionDetail && !isSchoolTeacherOnly

  const initialValues = useMemo(
    () => mapUserToInstructorProfileFormValues(user, instructorResumeApplicantRow),
    [user, instructorResumeApplicantRow]
  )

  const editSessionKey = `${user.id}:${instructorResumeApplicantRow?.id ?? ''}`
  const initializedSessionKeyRef = useRef<string | null>(null)

  useEffect(() => {
    if (initializedSessionKeyRef.current === editSessionKey) return
    initializedSessionKeyRef.current = editSessionKey
    form.setFieldsValue(initialValues)
    // 기본정보만 draft 동기화 — termsAgreements는 userToAdminProvisionedBasicDraft 초기값 유지
    onMemberInfoDraftChange({
      ...mapInstructorProfileFormToBasicInfoDraftPartial(initialValues),
      // 저장 직전 컨트롤러가 현재 폼 값으로 「기본 정보 *」 필수 미입력을 확인한다
      instructorBasicRequiredMissing: () =>
        isInstructorDetailEditBasicInfoMissing(
          form.getFieldsValue(true) as InstructorProfileFormValues,
          { requireFeeGrade }
        ),
    })
  }, [editSessionKey, form, initialValues, onMemberInfoDraftChange, requireFeeGrade])

  useEffect(() => {
    const grade = memberInfoDraft.jaEvaluationGrade?.trim()
    if (!grade || form.getFieldValue('jaEvaluationGrade') === grade) return
    form.setFieldValue('jaEvaluationGrade', grade)
    const values = form.getFieldsValue(true) as InstructorProfileFormValues
    onMemberInfoDraftChange(mapInstructorProfileFormToBasicInfoDraftPartial(values))
  }, [form, memberInfoDraft.jaEvaluationGrade, onMemberInfoDraftChange])

  useEffect(() => {
    const grade = memberInfoDraft.instructorFeeGrade ?? ''
    if (form.getFieldValue('instructorFeeGrade') === grade) return
    form.setFieldValue('instructorFeeGrade', grade)
  }, [form, memberInfoDraft.instructorFeeGrade])

  const collectDraftFromForm = () => {
    const values = form.getFieldsValue(true) as InstructorProfileFormValues
    return mapInstructorProfileFormToBasicInfoDraftPartial(values)
  }

  const syncDraftFromForm = (values: InstructorProfileFormValues) => {
    onMemberInfoDraftChange(mapInstructorProfileFormToBasicInfoDraftPartial(values))
  }

  useEffect(() => {
    if (instructorEditDraftFlushRef == null) return
    instructorEditDraftFlushRef.current = collectDraftFromForm
    return () => {
      instructorEditDraftFlushRef.current = null
    }
  }, [form, instructorEditDraftFlushRef])

  const syncConsentDraftFromForm = (values: InstructorProfileFormValues) => {
    const termsAgreements = mapInstructorFormConsentToEditableTermsAgreements(
      values,
      memberInfoDraft.termsAgreements
    )
    onMemberInfoDraftChange({
      termsAgreements,
      consentTermsDirty: true,
    })
  }

  const handleSaveConsentAgreementSnapshot = (
    fieldKey: InstructorConsentFieldKey,
    snapshot: MemberConsentAgreementDraftSnapshot
  ) => {
    onMemberInfoDraftChange({
      consentWriteSnapshots: upsertConsentAgreementWriteSnapshot(
        memberInfoDraft.consentWriteSnapshots,
        fieldKey,
        snapshot
      ),
      consentTermsDirty: true,
    })
  }

  const handleSaveConsentCrimeSnapshot = (
    fieldKey: InstructorConsentFieldKey,
    snapshot: MemberConsentCrimeDraftSnapshot
  ) => {
    onMemberInfoDraftChange({
      consentWriteSnapshots: upsertConsentCrimeWriteSnapshot(
        memberInfoDraft.consentWriteSnapshots,
        fieldKey,
        snapshot
      ),
      consentTermsDirty: true,
    })
  }

  /** setFieldValue(동의서 완료)는 onValuesChange를 안 타므로 form 전체로 draft flush */
  const flushDraftFromForm = () => {
    const values = form.getFieldsValue(true) as InstructorProfileFormValues
    syncDraftFromForm(values)
    syncConsentDraftFromForm(values)
  }

  const jaGradeUser = useMemo(() => {
    const draftGrade = memberInfoDraft.jaEvaluationGrade?.trim()
    if (!draftGrade) return user
    return {
      ...user,
      listMetrics: {
        ...user.listMetrics,
        jaEvaluationGrade: draftGrade,
      },
    }
  }, [user, memberInfoDraft.jaEvaluationGrade])

  const jaEvaluationGradeDisplay = (
    <InstructorJaEvaluationGradeField
      user={jaGradeUser}
      wrapClassName="instructor-detail-edit-form__ja-grade"
      onOpenJaGradeEvaluation={onOpenJaGradeEvaluation}
    />
  )

  const permissionApprovalStatus = (
    <PermissionApprovalStatusWithResend user={user} notifyPermissionRole="instructor" />
  )
  const useCompactPermissionBasicInfo =
    isInstructorPermissionDetail &&
    normalizePermissionApprovalStatus(user.permissionApprovalStatus) !== 'APPROVED'

  const basicInfoPrefix = (
    <>
      {!isSchoolTeacherOnly ? (
        useCompactPermissionBasicInfo ? (
          <DetailInfoForm.Row type="double">
            <DetailInfoForm.Field
              fullRow
              label="권한 승인 현황"
              view={permissionApprovalStatus}
              edit={permissionApprovalStatus}
            />
          </DetailInfoForm.Row>
        ) : (
          <DetailInfoForm.Row type="double">
            {isInstructorPermissionDetail ? (
              <DetailInfoForm.Field
                label="권한 승인 현황"
                view={permissionApprovalStatus}
                edit={permissionApprovalStatus}
              />
            ) : (
              <DetailInfoForm.Field
                label="정산 현황"
                view={settlementStatusView(user)}
                edit={<span>{settlementStatusView(user)}</span>}
              />
            )}
            <DetailInfoForm.Field
              label="JA 평가 등급"
              view={jaEvaluationGradeDisplay}
              edit={jaEvaluationGradeDisplay}
            />
          </DetailInfoForm.Row>
        )
      ) : null}
      {isSchoolTeacherOnly ? (
        <DetailInfoForm.Row type="double">
          <DetailInfoForm.Field
            label="가입일"
            view={formatDate(user.createdAt)}
            edit={<span>{formatDate(user.createdAt)}</span>}
          />
          <DetailInfoForm.Field
            label="연동된 소셜 계정"
            view={socialView(user)}
            edit={<span>{socialView(user)}</span>}
          />
        </DetailInfoForm.Row>
      ) : (
        <DetailInfoForm.Row type="double">
          <DetailInfoForm.Field
            label="가입일"
            view={formatDate(user.createdAt)}
            edit={<span>{formatDate(user.createdAt)}</span>}
          />
          <DetailInfoForm.Field
            label="연동된 소셜 계정"
            view={socialView(user)}
            edit={<span>{socialView(user)}</span>}
          />
        </DetailInfoForm.Row>
      )}
    </>
  )

  const basicInfoExtraBeforeBusinessIncome =
    !isInstructorPermissionDetail && !isSchoolTeacherOnly ? (
      <DetailInfoForm.Field
        label="강사비 등급"
        view="-"
        edit={
          <CmsSelect
            value={
              normalizeInstructorFeeGradeSelectValue(memberInfoDraft.instructorFeeGrade) ||
              undefined
            }
            onChange={v => {
              const next = v != null ? String(v) : ''
              form.setFieldValue('instructorFeeGrade', next)
              onMemberInfoDraftChange({
                instructorFeeGrade: next,
                ...(memberInfoDraft.instructorCmsProfile
                  ? {
                      instructorCmsProfile: {
                        ...memberInfoDraft.instructorCmsProfile,
                        defaultFeeGrade: next,
                      },
                    }
                  : {}),
              })
            }}
            options={INSTRUCTOR_FEE_GRADE_OPTIONS}
            withAllOption={false}
            placeholder="선택"
            inputSize="small"
            width={240}
          />
        }
      />
    ) : null

  return (
    <Form<InstructorProfileFormValues>
      form={form}
      layout="vertical"
      initialValues={initialValues}
      requiredMark={false}
      className="instructor-detail-edit-form"
      onValuesChange={changed => {
        const values = form.getFieldsValue(true) as InstructorProfileFormValues
        syncDraftFromForm(values)
        if (Object.keys(changed).some(isInstructorConsentFormFieldKey)) {
          syncConsentDraftFromForm(values)
        }
      }}
    >
      <InstructorProfileFormBody
        form={form}
        layoutVariant="detailEdit"
        basicInfoPrefix={basicInfoPrefix}
        basicInfoExtraBeforeBusinessIncome={basicInfoExtraBeforeBusinessIncome}
        consentWriteSnapshots={
          memberInfoDraft.consentWriteSnapshots ?? createEmptyMemberRegisterConsentWriteSnapshots()
        }
        onSaveConsentAgreementSnapshot={handleSaveConsentAgreementSnapshot}
        onSaveConsentCrimeSnapshot={handleSaveConsentCrimeSnapshot}
        onConsentValuesCommit={flushDraftFromForm}
        includeInstructorApplicationSections={false}
      />
    </Form>
  )
}
