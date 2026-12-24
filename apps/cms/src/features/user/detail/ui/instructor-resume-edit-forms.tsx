/**
 * 강사 상세 — 정보 수정 중 학력·경력·JA Korea 활동·자격·수상·자유 작성 입력
 *
 * 입력 UI는 신규 등록(`InstructorProfileFormBody`)의 강사 제출양식 섹션을 그대로 쓴다.
 * 기본 정보·등급·약관은 `UserBasicInfoSection`·`UserConsentAgreementSection`이 맡으므로
 * 여기서는 draft의 이력 필드(`instructorCmsProfile` 이력 키·`licenseRows`)만 바꾼다.
 */

import { useEffect, useMemo, useRef } from 'react'
import { Form } from 'antd'
import type { ApplicantInstructorRow } from '@/features/program/shared/model/applicant-instructor'
import type { User } from '@/types/user'
import type { AdminProvisionedMemberBasicInfoDraft } from '@/features/user/detail/lib/admin-provisioned-member-basic-info-draft'
import type { AdminProfileDraftFlushRef } from '@/features/user/detail/ui/user-basic-info/use-admin-profile-form'
import { mapUserToInstructorProfileFormValues } from '@/features/user/detail/lib/map-user-to-instructor-profile-form'
import { instructorProfileFormValuesToCmsProfile } from '@/features/user/api/map-instructor-cms-profile'
import {
  InstructorProfileFormBody,
  type InstructorProfileFormValues,
} from '@/features/user/shared/ui/instructor-profile-form'
import { isInstructorDetailEditResumeMissing } from '@/features/user/shared/lib/validate-cms-instructor-detail-edit'
import '@/features/user/shared/ui/instructor-register-modal.css'

type InstructorDraft = AdminProvisionedMemberBasicInfoDraft

/** 폼 값 → draft 이력 필드. 기본 정보·등급·소속·주소 등 다른 profile 키는 기존 draft 값을 유지한다. */
export function mergeInstructorResumeFormIntoDraft(
  draft: InstructorDraft,
  values: InstructorProfileFormValues
): Partial<InstructorDraft> {
  const { education, career, jaKoreaActivities, licenses, awards, essays } =
    instructorProfileFormValuesToCmsProfile(values)
  return {
    licenseRows: values.licenseRows,
    ...(draft.instructorCmsProfile
      ? {
          instructorCmsProfile: {
            ...draft.instructorCmsProfile,
            education,
            career,
            jaKoreaActivities,
            licenses,
            awards,
            essays,
          },
        }
      : {}),
  }
}

export function InstructorResumeEditForms({
  user,
  instructor,
  memberInfoDraft,
  onMemberInfoDraftChange,
  draftFlushRef,
}: {
  user: Omit<User, 'password'>
  instructor: ApplicantInstructorRow
  memberInfoDraft: InstructorDraft
  onMemberInfoDraftChange: (partial: Partial<InstructorDraft>) => void
  /**
   * 저장 직전 폼 전체를 draft에 반영 — 학력 구분 변경 등 `setFieldValue`로 바뀐 값은
   * onValuesChange를 타지 않으므로 저장 시점에 한 번 더 모은다.
   */
  draftFlushRef?: AdminProfileDraftFlushRef
}) {
  const [form] = Form.useForm<InstructorProfileFormValues>()
  const initialValues = useMemo(
    () => mapUserToInstructorProfileFormValues(user, instructor),
    [user, instructor]
  )

  /** 기본 정보 섹션도 같은 draft의 instructorCmsProfile을 바꾸므로 항상 최신 draft 위에 합친다 */
  const draftRef = useRef(memberInfoDraft)
  useEffect(() => {
    draftRef.current = memberInfoDraft
  }, [memberInfoDraft])

  /** 수정 세션마다 1회만 초기화 — 저장 전 재조회로 user가 바뀌어도 입력 중인 값을 덮지 않는다 */
  const editSessionKey = `${user.id}:${instructor.id}`
  const initializedSessionKeyRef = useRef<string | null>(null)
  useEffect(() => {
    if (initializedSessionKeyRef.current === editSessionKey) return
    initializedSessionKeyRef.current = editSessionKey
    form.setFieldsValue(initialValues)
    // 저장 직전 컨트롤러가 현재 폼 값으로 「학력사항 *」·「경력사항 *」 필수 미입력을 확인한다
    onMemberInfoDraftChange({
      instructorResumeRequiredMissing: () =>
        isInstructorDetailEditResumeMissing(
          form.getFieldsValue(true) as InstructorProfileFormValues
        ),
    })
  }, [editSessionKey, form, initialValues, onMemberInfoDraftChange])

  useEffect(() => {
    if (draftFlushRef == null) return
    draftFlushRef.current = () =>
      mergeInstructorResumeFormIntoDraft(
        draftRef.current,
        form.getFieldsValue(true) as InstructorProfileFormValues
      )
    return () => {
      draftFlushRef.current = null
    }
  }, [draftFlushRef, form])

  return (
    <Form<InstructorProfileFormValues>
      form={form}
      layout="vertical"
      initialValues={initialValues}
      requiredMark={false}
      onValuesChange={() => {
        const values = form.getFieldsValue(true) as InstructorProfileFormValues
        onMemberInfoDraftChange(mergeInstructorResumeFormIntoDraft(draftRef.current, values))
      }}
    >
      <InstructorProfileFormBody form={form} layoutVariant="resumeEdit" />
    </Form>
  )
}
