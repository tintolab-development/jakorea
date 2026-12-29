import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  updateAdminRegisteredWizardState,
  type AdminRegisteredWizardState,
} from '@/features/auth/admin-registered'
import {
  readLoginApiServerMessage,
  resolveLoginApiFailureAlert,
  usePortalProfileUpdateMutation,
} from '@/features/auth/sign-in'
import {
  SchoolSearchModal,
  type EmploymentStatus,
  type SelectedSchool,
} from '@/features/auth/sign-up'
import { toApiSignupPhone } from '@/features/auth/sign-up/lib/helpers/to-api-phone'
import { mapTeacherSettingsEditToPortalProfileUpdate } from '@/features/mypage/settings/lib/map-teacher-profile-update'
import { isRemoteApiConfigured } from '@/shared/lib'
import type { PlatformAlertCopy } from '@/shared/lib/platform-alert-copy'
import { PFAlertModal, PFButton, PFText, PFTextInput } from '@/shared/ui'
import { authPageCopy, authPageCopyClass } from '@/widgets/layout/auth-page-shell'
import sharedStyles from './shared.module.css'

type AdminRegisteredTeacherEditFormProps = {
  wizardState: AdminRegisteredWizardState
}

/** 관리자 등록 회원 최초 로그인 — 가입 정보 수정 (교사) · 시안 8614-79362 */
export function AdminRegisteredTeacherEditForm({ wizardState }: AdminRegisteredTeacherEditFormProps) {
  const navigate = useNavigate()
  const [schoolName, setSchoolName] = useState(wizardState.schoolName ?? '')
  const [schoolAddress, setSchoolAddress] = useState(wizardState.schoolAddress ?? '')
  const [schoolOrganizationId, setSchoolOrganizationId] = useState<number | null>(
    wizardState.schoolOrganizationId ?? wizardState.portalProfile?.schoolOrganizationId ?? null,
  )
  const [schoolNeisCode, setSchoolNeisCode] = useState(wizardState.schoolNeisCode ?? '')
  const [schoolEducationOfficeCode, setSchoolEducationOfficeCode] = useState(
    wizardState.schoolEducationOfficeCode ?? '',
  )
  const [schoolSource, setSchoolSource] = useState(wizardState.schoolSource)
  const [employmentStatus, setEmploymentStatus] = useState<EmploymentStatus | null>(
    wizardState.employmentStatus ?? null,
  )
  const [isSchoolSearchModalOpen, setIsSchoolSearchModalOpen] = useState(false)
  const [submitError, setSubmitError] = useState<string>()
  /** 요청 실패 — 시안 「처리 실패 / 처리 제한 / 네트워크 오류」 팝업 */
  const [errorAlert, setErrorAlert] = useState<PlatformAlertCopy | null>(null)
  const profileUpdateMutation = usePortalProfileUpdateMutation()

  const displayName = wizardState.verifiedName?.trim() || '-'
  const displayPhone =
    toApiSignupPhone(wizardState.verifiedPhone) || wizardState.verifiedPhone?.trim() || '-'
  const isValid = Boolean(schoolName.trim() && employmentStatus)

  const handleSchoolSelect = (school: SelectedSchool) => {
    setSchoolName(school.name)
    setSchoolAddress(school.address?.trim() ?? '')
    setSchoolOrganizationId(school.organizationId ?? null)
    setSchoolNeisCode(school.neisCode ?? '')
    setSchoolEducationOfficeCode(school.educationOfficeCode ?? '')
    setSchoolSource(school.source ?? (school.neisCode ? 'neis' : undefined))
    setIsSchoolSearchModalOpen(false)
  }

  const handleSubmit = async () => {
    if (!isValid || !employmentStatus || profileUpdateMutation.isPending) return

    setSubmitError(undefined)

    const wizardPatch = {
      schoolName,
      schoolAddress,
      schoolOrganizationId,
      schoolNeisCode: schoolNeisCode || null,
      schoolEducationOfficeCode: schoolEducationOfficeCode || null,
      schoolSource,
      employmentStatus,
    }

    if (isRemoteApiConfigured()) {
      try {
        const updated = await profileUpdateMutation.mutateAsync(
          mapTeacherSettingsEditToPortalProfileUpdate({
            schoolName,
            schoolOrganizationId,
            schoolAddress,
            schoolNeisCode,
            schoolEducationOfficeCode,
            schoolSource,
            employmentStatus: employmentStatus === 'employed' ? 'ACTIVE' : 'ON_LEAVE',
          }),
        )
        updateAdminRegisteredWizardState({
          ...wizardPatch,
          portalProfile: updated,
          profileHydrated: true,
        })
      } catch (error) {
        // 서버 업무 메시지는 화면 문구로, 그 밖의 실패는 시안 공통 팝업으로
        const failureAlert = resolveLoginApiFailureAlert(error)
        if (failureAlert) {
          setErrorAlert(failureAlert)
        } else {
          setSubmitError(readLoginApiServerMessage(error))
        }
        return
      }
    } else {
      updateAdminRegisteredWizardState(wizardPatch)
    }

    navigate('/auth/admin-registered/confirm')
  }

  return (
    <section>
      <div className={sharedStyles.header}>
        <PFText as="h1" typo="hd-sm" color="black" className={authPageCopyClass('title', authPageCopy.titleStep)}>
          회원 정보를 수정해 주세요.
        </PFText>
        <PFText as="p" typo="bd-lg-rg" color="primary-800" className={authPageCopyClass('description')}>
          변경된 내용이 있다면 정보를 수정해 주세요.
          <br />
          휴대폰 번호는 마이페이지에서 본인인증 후 변경할 수 있어요.
        </PFText>
      </div>

      <div className={sharedStyles.content}>
        <PFTextInput size="xlarge" label="이름" value={displayName} disabled />
        <PFTextInput size="xlarge" label="휴대폰 번호" value={displayPhone} disabled />

        <div className={sharedStyles.addressField}>
          <PFText as="span" typo="label-md" color="inherit" className={sharedStyles.fieldLabel}>
            소속/학교 <span className={sharedStyles.inlineRequiredMark}>*</span>
          </PFText>
          <div className={sharedStyles.addressSearchRow}>
            <PFTextInput
              size="xlarge"
              placeholder="검색으로 학교를 선택해 주세요"
              value={schoolName}
              readOnly
              onClick={() => setIsSchoolSearchModalOpen(true)}
            />
            <PFButton
              size="xlarge"
              variant="secondary"
              onClick={() => setIsSchoolSearchModalOpen(true)}
            >
              검색
            </PFButton>
          </div>
        </div>

        <div className={sharedStyles.schoolStatusField}>
          <PFText as="span" typo="label-md" color="inherit" className={sharedStyles.fieldLabel}>
            재직 현황 <span className={sharedStyles.inlineRequiredMark}>*</span>
          </PFText>
          <div className={sharedStyles.schoolStatusOptions}>
            <PFButton
              size="xlarge"
              variant="tertiary"
              selected={employmentStatus === 'employed'}
              width="100%"
              onClick={() => setEmploymentStatus('employed')}
            >
              재직 중
            </PFButton>
            <PFButton
              size="xlarge"
              variant="tertiary"
              selected={employmentStatus === 'on-leave'}
              width="100%"
              onClick={() => setEmploymentStatus('on-leave')}
            >
              휴직 중
            </PFButton>
          </div>
        </div>
      </div>

      <div className={sharedStyles.actionsTerms}>
        {submitError ? (
          <PFText as="p" typo="bd-sm-md" color="error" className={sharedStyles.submitError}>
            {submitError}
          </PFText>
        ) : null}
        <PFButton
          size="xlarge"
          width="100%"
          disabled={!isValid || profileUpdateMutation.isPending}
          onClick={() => {
            void handleSubmit()
          }}
        >
          {profileUpdateMutation.isPending ? '수정 중…' : '가입 정보 수정하기'}
        </PFButton>
        <PFButton
          size="xlarge"
          variant="tertiary"
          width="100%"
          onClick={() => navigate('/auth/admin-registered/confirm')}
        >
          이전
        </PFButton>
      </div>

      <SchoolSearchModal
        open={isSchoolSearchModalOpen}
        onClose={() => setIsSchoolSearchModalOpen(false)}
        onSelect={handleSchoolSelect}
      />
      <PFAlertModal
        open={errorAlert != null}
        title={errorAlert?.title ?? ''}
        description={errorAlert?.description}
        onConfirm={() => setErrorAlert(null)}
      />
    </section>
  )
}
