import {
  buildInstitutionCancelApprovalMessage,
  resolveInstitutionCancelApprovalNotifyVariant,
  resolveInstitutionCancelApprovalReasonLabel,
  type InstitutionCancelApprovalNotifyVariant,
} from '@/features/program/general/lib/institution-cancel-approval'
import type { ApplicantSchoolRow } from '@/features/program/shared/model/applicant-institution'
import {
  PermissionModal,
  type PermissionModalPayload,
} from '@/shared/components/permission-modal'
import './instructor-bulk-approve-modal.css'

export type InstitutionCancelApprovalModalProps = {
  open: boolean
  institution: ApplicantSchoolRow | null
  onCancel: () => void
  onConfirm: (payload: PermissionModalPayload) => void
  zIndex?: number
  /** 기본 three(즉시·발표일에 맞춰서·직접 설정). 1사1교는 발표일이 없어 two */
  notifyTimingOptions?: 'two' | 'three'
  /** 목록 행(ApplicantSchoolRow)이 없는 화면(UJAT 등) — 기관명 */
  subjectName?: string
  /** 목록 행이 없는 화면 — 승인 알림 발송 여부로 고른 문구 분기 */
  notifyVariant?: InstitutionCancelApprovalNotifyVariant
}

export function resolveInstitutionCancelApprovalNotifyVariantFromRow(
  institution: ApplicantSchoolRow | null
): InstitutionCancelApprovalNotifyVariant {
  if (!institution) return 'alreadySent'
  return resolveInstitutionCancelApprovalNotifyVariant(institution)
}

export function InstitutionCancelApprovalModal({
  open,
  institution,
  onCancel,
  onConfirm,
  zIndex,
  notifyTimingOptions,
  subjectName,
  notifyVariant,
}: InstitutionCancelApprovalModalProps) {
  const variant = notifyVariant ?? resolveInstitutionCancelApprovalNotifyVariantFromRow(institution)
  const schoolName = subjectName ?? institution?.schoolName ?? ''

  return (
    <PermissionModal
      open={open}
      variant="reject"
      className="institution-cancel-approval-modal"
      title="프로그램 승인 취소 안내"
      message={buildInstitutionCancelApprovalMessage(schoolName, variant)}
      confirmLabel="승인 취소"
      confirmVariant="delete"
      requireReason
      reasonLabel={resolveInstitutionCancelApprovalReasonLabel(variant)}
      reasonPlaceholder="취소 사유를 입력해 주세요"
      reasonRequiredMessage="취소 사유를 입력해 주세요."
      onCancel={onCancel}
      onConfirm={onConfirm}
      zIndex={zIndex}
      notifyTimingOptions={notifyTimingOptions}
    />
  )
}
