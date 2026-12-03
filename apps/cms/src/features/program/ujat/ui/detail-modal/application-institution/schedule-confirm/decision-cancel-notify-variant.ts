import type { InstitutionCancelApprovalNotifyVariant } from '@/features/program/general/lib/institution-cancel-approval'
import type { InstitutionCancelRejectionNotifyVariant } from '@/features/program/general/lib/institution-cancel-rejection'

/**
 * 임시 배정 기관 확인 상세 — 승인 취소·반려 취소 팝업 문구 분기.
 * 상세 GET `resultNotificationSentAt`(예약 발송이면 미래 scheduledAt)이 지난 시각이면 알림 발송 후,
 * 비었거나 미래면 발송 전 문구를 고른다.
 */
export function resolveUjatDecisionCancelNotifyVariant(
  resultNotificationSentAt: string | null | undefined,
  now: Date = new Date()
): InstitutionCancelApprovalNotifyVariant & InstitutionCancelRejectionNotifyVariant {
  const iso = resultNotificationSentAt?.trim()
  if (!iso) return 'pendingNotification'
  const sentAt = new Date(iso)
  if (Number.isNaN(sentAt.getTime())) return 'pendingNotification'
  return sentAt.getTime() > now.getTime() ? 'pendingNotification' : 'alreadySent'
}
