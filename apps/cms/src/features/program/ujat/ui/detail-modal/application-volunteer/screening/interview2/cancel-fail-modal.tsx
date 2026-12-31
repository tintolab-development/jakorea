import { resolveVolunteerInterview2CancelFailNotifyVariant } from '@/features/program/general/lib/volunteer-interview2-cancel-fail'
import type { GeneralVolunteerApplicantRow } from '@/features/program/general/model/volunteer-applicant'
import { PermissionModal } from '@/shared/components/permission-modal'
import '@/features/program/shared/ui/detail-modal/components/instructor-bulk-approve-modal.css'
import '@/features/program/shared/ui/detail-modal/components/instructor-cancel-reject-modal.css'
import { buildCancelFailMessage } from './cancel-fail-message'

const MODAL_Z_INDEX = 2500

export type CancelFailModalProps = {
  open: boolean
  volunteer: Pick<GeneralVolunteerApplicantRow, 'name' | 'finalResultNotifyTiming'> | null
  onCancel: () => void
  onConfirm: () => void
}

/**
 * UJAT 2차 면접 불합격 취소 팝업 — 시안 9782:14151.
 * 불합격 알림을 보내기 전이든 보낸 뒤든 사유 입력과 알림 발송 선택이 없고 안내 문구만 다르다.
 * (일반 프로그램 팝업은 발송 후에 사유·알림 선택을 받으므로 따로 둔다)
 */
export function CancelFailModal({ open, volunteer, onCancel, onConfirm }: CancelFailModalProps) {
  const variant = volunteer
    ? resolveVolunteerInterview2CancelFailNotifyVariant(volunteer)
    : 'pendingNotification'

  return (
    <PermissionModal
      open={open}
      variant="reject"
      className="general-volunteer-interview2-cancel-fail-modal instructor-cancel-reject-modal"
      title="면접 불합격 취소 안내"
      message={buildCancelFailMessage(volunteer?.name ?? '', variant)}
      confirmLabel="불합격 취소"
      confirmVariant="delete"
      requireReason={false}
      showNotifyTiming={false}
      onCancel={onCancel}
      onConfirm={onConfirm}
      zIndex={MODAL_Z_INDEX}
    />
  )
}
