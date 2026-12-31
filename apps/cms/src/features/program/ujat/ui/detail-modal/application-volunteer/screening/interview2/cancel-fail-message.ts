import {
  buildVolunteerInterview2CancelFailMessage,
  type VolunteerInterview2CancelFailNotifyVariant,
} from '@/features/program/general/lib/volunteer-interview2-cancel-fail'
import {
  formatModalBoldPhrase,
  formatModalBracketedSubjectName,
} from '@/features/program/general/lib/modal-message-subject'

/**
 * UJAT 2차 면접 불합격 취소 팝업 본문 — 시안 9782:14151.
 * 발송 전 문구는 일반 프로그램과 같아 그 빌더를 그대로 쓰고,
 * 발송 후 문구만 UJAT 시안을 따른다(사유 입력·알림 발송 선택이 없다).
 */
export function buildCancelFailMessage(
  volunteerName: string,
  variant: VolunteerInterview2CancelFailNotifyVariant
): string {
  if (variant === 'pendingNotification') {
    return buildVolunteerInterview2CancelFailMessage(volunteerName, 'pendingNotification')
  }
  const subject = formatModalBracketedSubjectName(volunteerName.trim() || '봉사자')
  const waitingProcess = formatModalBoldPhrase('심사 대기 처리')
  return `${subject} 님의 면접 불합격 처리를 취소하시겠습니까?\n취소 시 해당 회원은 자동으로 ${waitingProcess}됩니다.`
}
