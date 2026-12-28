import type { InstructorCmsEmploymentStatus } from '@/features/user/api/types/instructor-cms-profile-proposal'
import { SCHOOL_TEACHER_EMPLOYMENT_BADGE_LABEL } from '@/shared/constants/editable-status-badge-tones'
import type { SchoolTeacherEmploymentStatus, User } from '@/types/user'

const PROFILE_EMPLOYMENT_STATUS: Record<
  SchoolTeacherEmploymentStatus,
  InstructorCmsEmploymentStatus
> = {
  ACTIVE: 'ACTIVE',
  ON_LEAVE: 'LEAVE',
  TRANSFERRED: 'TRANSFER',
  WITHDRAWN: 'RESIGNED',
}

/** 강사 프로필(수정 초안 포함)의 재직 상태만 바꾼다 — 이어지는 [저장]이 예전 값을 다시 보내지 않게 한다 */
export function withProfileEmploymentStatus<T extends Pick<User, 'instructorCmsProfile'>>(
  target: T,
  status: SchoolTeacherEmploymentStatus
): T {
  const profile = target.instructorCmsProfile
  if (!profile?.affiliation) return target
  return {
    ...target,
    instructorCmsProfile: {
      ...profile,
      affiliation: { ...profile.affiliation, employmentStatus: PROFILE_EMPLOYMENT_STATUS[status] },
    },
  }
}

/** 저장된 재직 현황만 회원 표시 데이터에 반영한다. 다른 값은 건드리지 않는다. */
export function applyEmploymentStatusToUser(
  user: Omit<User, 'password'>,
  status: SchoolTeacherEmploymentStatus
): Omit<User, 'password'> {
  return withProfileEmploymentStatus(
    {
      ...user,
      listMetrics: {
        ...user.listMetrics,
        employmentStatusLabel: SCHOOL_TEACHER_EMPLOYMENT_BADGE_LABEL[status],
      },
    },
    status
  )
}
