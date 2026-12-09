import { useEffect, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { ProgramDetail } from '@/features/program'
import { platformQueryKeys } from '@/shared/api/query-keys'
import { EducationInProgressNoticePanel } from '@/features/mypage/education/notices'
import { EducationNoticePanelSkeleton } from '@/features/mypage/shared/ui'
import type { ProgramApplicationType } from '@/features/mypage/education/applications/api/types'
import { useUjatVolunteerInstitutionGuidesQuery } from '../api/ujat-institution-guides'
import { VolunteerInstitutionGuide } from './institution-guide'
import { UjatVolunteerInstitutionGuide } from './ujat-institution-guide'

type VolunteerNoticePanelProps = {
  program: ProgramDetail
  selfIntroMotivation?: string
  preferredEducationScheduleLabel?: string
  preferredEducationScheduleLines?: readonly string[]
  alwaysShowPreferredSchedule?: boolean
  lastParticipatedSession?: number
  applicationType?: ProgramApplicationType | null
  applicationId?: string | null
  applicationInfoBody?: ReactNode
  /** UJAT 봉사자 신청(`detailCase === 'ujat-volunteer'`) — 배정 기관 안내 표 */
  isUjatVolunteer?: boolean
}

export function VolunteerNoticePanel({
  program,
  selfIntroMotivation,
  preferredEducationScheduleLabel,
  preferredEducationScheduleLines,
  alwaysShowPreferredSchedule,
  lastParticipatedSession,
  applicationType,
  applicationId,
  applicationInfoBody,
  isUjatVolunteer: isUjatVolunteerProp,
}: VolunteerNoticePanelProps) {
  // UJAT 봉사자는 배정 기관별 안내 표(기관이 일정 확인 때 작성)를 쓴다. 그 외 프로그램은 기존 틀 유지
  const isUjatVolunteer = isUjatVolunteerProp ?? program.detailCase === 'ujat-volunteer'
  const showInstitutionGuide = program.programAudience === 'organization'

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

  const guidesQuery = useUjatVolunteerInstitutionGuidesQuery({
    applicationType,
    applicationId,
    enabled: isUjatVolunteer,
  })

  if (isUjatVolunteer && guidesQuery.isLoading) {
    return <EducationNoticePanelSkeleton />
  }

  // Figma 14791:50195 — 배정된 기관이 없으면 안내사항·첨부를 빈 화면으로 둔다.
  // 조회에 실패하면 안내사항은 기존대로 보여 준다.
  const hasNoAssignedInstitution =
    isUjatVolunteer && guidesQuery.isSuccess && guidesQuery.data.length === 0

  const leading = isUjatVolunteer ? (
    <UjatVolunteerInstitutionGuide guides={guidesQuery.isSuccess ? guidesQuery.data : null} />
  ) : showInstitutionGuide ? (
    <VolunteerInstitutionGuide lastParticipatedSession={lastParticipatedSession} />
  ) : null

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
      leading={leading}
    />
  )
}
