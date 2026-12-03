import { useEffect, useMemo, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { ProgramDetail } from '@/features/program'
import { platformQueryKeys } from '@/shared/api/query-keys'
import { EducationInProgressNoticePanel } from '@/features/mypage/education/notices'
import { EducationNoticePanelSkeleton } from '@/features/mypage/shared/ui'
import type { ProgramApplicationType } from '@/features/mypage/education/applications/api/types'
import { useUjatInstitutionGuidesQuery } from '../api/institution-guides'
import { VolunteerInstitutionGuide } from './institution-guide'

type VolunteerNoticePanelProps = {
  program: ProgramDetail
  selfIntroMotivation?: string
  preferredEducationScheduleLabel?: string
  preferredEducationScheduleLines?: readonly string[]
  alwaysShowPreferredSchedule?: boolean
  applicationType?: ProgramApplicationType | null
  applicationId?: string | null
  applicationInfoBody?: ReactNode
  /** UJAT 봉사자 신청 — 배정 기관 선택 필드(`…/ujat/institution-guides`)를 보여 준다 */
  isUjatVolunteer?: boolean
}

export function VolunteerNoticePanel({
  program,
  selfIntroMotivation,
  preferredEducationScheduleLabel,
  preferredEducationScheduleLines,
  alwaysShowPreferredSchedule,
  applicationType,
  applicationId,
  applicationInfoBody,
  isUjatVolunteer = false,
}: VolunteerNoticePanelProps) {
  const queryClient = useQueryClient()
  // CMS에서 배정을 바꾸면 보이는 글이 달라진다 — 탭에 들어올 때 목록·첨부를 다시 받는다.
  // (상세 키는 목록 키를 접두로 가지므로 목록은 exact로만 무효화한다.)
  useEffect(() => {
    if (!isUjatVolunteer || !applicationType || !applicationId) return
    const keys = platformQueryKeys.mypage.programApplications
    void queryClient.invalidateQueries({
      queryKey: keys.notices(applicationType, applicationId),
      exact: true,
    })
    void queryClient.invalidateQueries({
      queryKey: keys.noticeAttachments(applicationType, applicationId).slice(0, -1),
    })
  }, [applicationId, applicationType, isUjatVolunteer, queryClient])

  const institutionGuides = useUjatInstitutionGuidesQuery({
    applicationType,
    applicationId,
    enabled: isUjatVolunteer,
  })
  const schoolNames = useMemo(
    () => (institutionGuides.items ?? []).map(item => item.organizationName),
    [institutionGuides.items],
  )

  if (institutionGuides.isLoading) {
    return <EducationNoticePanelSkeleton />
  }

  // 조회에 실패하면 기관 필드를 그리지 않고 안내사항은 기존대로 보여 준다.
  const showInstitutionGuide = institutionGuides.enabled && institutionGuides.items !== null
  // Figma 14791:50195 — 배정된 기관이 없으면 안내사항·첨부를 빈 화면으로 둔다.
  const hasNoAssignedInstitution = showInstitutionGuide && schoolNames.length === 0

  return (
    <EducationInProgressNoticePanel
      program={program}
      selfIntroMotivation={selfIntroMotivation}
      preferredEducationScheduleLabel={preferredEducationScheduleLabel}
      preferredEducationScheduleLines={preferredEducationScheduleLines}
      alwaysShowPreferredSchedule={alwaysShowPreferredSchedule}
      applicationType={applicationType}
      applicationId={applicationId}
      applicationInfoBody={applicationInfoBody}
      noticesHidden={hasNoAssignedInstitution}
      leading={showInstitutionGuide ? <VolunteerInstitutionGuide schoolNames={schoolNames} /> : null}
    />
  )
}
