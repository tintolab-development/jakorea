import type { GeneralVolunteerApplicantRow } from '@/features/program/general/model/volunteer-applicant'

/** 팝업에 필요한 봉사자 값 — 이름·결과 알림 시점. UJAT 2차 면접도 같은 팝업을 쓴다 */
export type VolunteerInterview2CancelPassSubject = Pick<
  GeneralVolunteerApplicantRow,
  'name' | 'finalResultNotifyTiming'
>
import {
  buildVolunteerInterview2CancelPassMessage,
  resolveVolunteerInterview2CancelPassNotifyVariant,
  resolveVolunteerInterview2CancelPassReasonLabel,
  type VolunteerInterview2CancelPassNotifyVariant,
} from '@/features/program/general/lib/volunteer-interview2-cancel-pass'
import {
  PermissionModal,
  type PermissionModalPayload,
} from '@/shared/components/permission-modal'
import '@/features/program/shared/ui/detail-modal/components/instructor-bulk-approve-modal.css'

export type GeneralVolunteerInterview2CancelPassModalProps = {
  open: boolean
  volunteer: VolunteerInterview2CancelPassSubject | null
  onCancel: () => void
  onConfirm: (payload: PermissionModalPayload) => void
  zIndex?: number
}

export function resolveVolunteerInterview2CancelPassNotifyVariantFromRow(
  volunteer: VolunteerInterview2CancelPassSubject | null
): VolunteerInterview2CancelPassNotifyVariant {
  if (!volunteer) return 'pendingNotification'
  return resolveVolunteerInterview2CancelPassNotifyVariant(volunteer)
}

/** 면접 합격 취소 — 서류 승인 취소와 동일 PermissionModal 공통 컴포넌트 */
export function GeneralVolunteerInterview2CancelPassModal({
  open,
  volunteer,
  onCancel,
  onConfirm,
  zIndex,
}: GeneralVolunteerInterview2CancelPassModalProps) {
  const variant = resolveVolunteerInterview2CancelPassNotifyVariantFromRow(volunteer)
  const volunteerName = volunteer?.name ?? ''

  return (
    <PermissionModal
      open={open}
      variant="reject"
      className="general-volunteer-interview2-cancel-pass-modal"
      title="면접 합격 취소 안내"
      message={buildVolunteerInterview2CancelPassMessage(volunteerName, variant)}
      // 시안 17(9781:74988) 확인 버튼 「승인 취소」. 상세 헤더 버튼 라벨(합격 취소)은 그대로 둔다.
      confirmLabel="승인 취소"
      confirmVariant="delete"
      requireReason
      reasonLabel={resolveVolunteerInterview2CancelPassReasonLabel(variant)}
      reasonPlaceholder="취소 사유를 입력해 주세요"
      reasonRequiredMessage="취소 사유를 입력해 주세요."
      notifyTimingOptions="three"
      onCancel={onCancel}
      onConfirm={onConfirm}
      zIndex={zIndex}
    />
  )
}
