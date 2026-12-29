import { ContentModal, CmsButton } from '@/shared/ui'
import { buildDeleteBlockedBulkLead } from '@/shared/lib/delete-blocked-guide-copy'

export interface InstitutionDeleteBlockedModalProps {
  open: boolean
  onClose: () => void
  /** 선택한 기관 수(단일 삭제는 1). 2개 이상이면 선택 개수 안내를 앞에 붙인다. */
  selectedCount: number
}

export const INSTITUTION_DELETE_BLOCKED_TITLE = '학교 삭제 불가 안내'
export const INSTITUTION_DELETE_BLOCKED_DESCRIPTION =
  '소속된 교사 또는 참여 이력이 있는 학교는 삭제할 수 없습니다.'

/** 여러 개를 골라 삭제하면 선택 개수 안내를 앞에 붙인다 (JAQA-BUG-271) */
export function resolveInstitutionDeleteBlockedDescription(selectedCount: number): string {
  return selectedCount >= 2
    ? `${buildDeleteBlockedBulkLead(selectedCount)}\n${INSTITUTION_DELETE_BLOCKED_DESCRIPTION}`
    : INSTITUTION_DELETE_BLOCKED_DESCRIPTION
}

export function InstitutionDeleteBlockedModal({
  open,
  onClose,
  selectedCount,
}: InstitutionDeleteBlockedModalProps) {
  return (
    <ContentModal
      open={open}
      onCancel={onClose}
      title={INSTITUTION_DELETE_BLOCKED_TITLE}
      width={600}
      description={resolveInstitutionDeleteBlockedDescription(selectedCount)}
      footer={
        <CmsButton variant="secondary" size="medium" type="button" onClick={onClose}>
          확인
        </CmsButton>
      }
    >
      {null}
    </ContentModal>
  )
}
