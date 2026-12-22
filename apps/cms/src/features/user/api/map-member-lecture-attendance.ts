import type {
  LectureAttendanceDetail,
  LectureAttendanceSession,
  LectureAttendanceStatusKey,
} from '@/features/program/general/model/school-detail-types'
import { isLectureAttendanceCountedAsAttended } from '@/features/program/general/lib/lecture-attendance-count'
import { PRE_EDUCATION_LECTURE_ROUND_NUMBER } from '@/features/program/general/lib/lecture-attendance-session-identity'
import type { MemberLectureAttendanceResponse } from '@/features/user/api/member-program-history-api-client'

function mapSessionStatus(raw?: string): LectureAttendanceStatusKey {
  const v = raw?.trim().toUpperCase()
  if (v === 'ATTENDED' || v === 'PRESENT') return 'attended'
  if (v === 'ABSENT') return 'absent'
  if (v === 'LATE') return 'late'
  if (v === 'EXCUSED' || v === 'EXCUSED_ABSENCE') return 'excused'
  if (v === 'NOT_HELD') return 'not_held'
  if (v === 'NOT_RECORDED') return 'not_recorded'
  return 'not_held'
}

export function mapMemberLectureAttendanceToDetail(
  response: MemberLectureAttendanceResponse,
  fallbackStudentName: string
): LectureAttendanceDetail {
  const sessions: LectureAttendanceSession[] = (response.sessions ?? []).map(session => {
    // 회차 번호는 서버 값만. 행 순서로 회차를 만들지 않는다(없으면 null → 라벨에서 회차 생략)
    const roundNumber = session.roundNumber ?? null
    return {
      roundNumber,
      status: mapSessionStatus(session.status),
      ...(session.scheduleId != null ? { scheduleId: session.scheduleId } : {}),
      // 사전교육은 roundNumber=0(BE 합의) → 「사전교육」
      ...(roundNumber === PRE_EDUCATION_LECTURE_ROUND_NUMBER ? { preEducation: true } : {}),
    }
  })

  const attended =
    response.attendedCount ??
    sessions.filter(s => isLectureAttendanceCountedAsAttended(s.status)).length
  const held =
    response.heldCount ?? sessions.filter(s => s.status !== 'not_held').length
  const ratePercent = held > 0 ? Math.round((attended / held) * 100) : 0

  return {
    studentName: response.studentName?.trim() || fallbackStudentName,
    attendanceRatePercent: ratePercent,
    sessions,
  }
}
