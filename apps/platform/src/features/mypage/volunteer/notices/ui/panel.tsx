import type { ReactNode } from 'react'
import type { ProgramDetail } from '@/features/program'
import { EducationInProgressNoticePanel } from '@/features/mypage/education/notices'
import type { ProgramApplicationType } from '@/features/mypage/education/applications/api/types'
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
  const leading = isUjatVolunteer ? (
    <UjatVolunteerInstitutionGuide applicationType={applicationType} applicationId={applicationId} />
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
      leading={leading}
    />
  )
}
