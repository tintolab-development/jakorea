import { CMS_ALERT_MODAL_Z_INDEX } from '@/shared/constants/modal-z-index'
import { ConfirmModal } from '@/shared/ui/confirm-modal'
import { ContentModal } from '@/shared/ui/content-modal'
import { AdminButton } from '@jakorea/admin-ui/button'

const LEAVE_CONFIRM_TITLE = '작성 취소 안내'
const LEAVE_CONFIRM_CONTENT = [
  '작성을 취소하면 임시 저장하지 않은 내용은 저장되지 않습니다.',
  '내용을 유지하려면 작성 화면으로 돌아가 [임시 저장]을 눌러 주세요.',
].join('\n')

export type RegistrationWizardLeaveConfirmModalProps = {
  open: boolean
  onConfirm: () => void
  onCancel: () => void
  /** Optional: only the general-program flow opts into save and exit. */
  onSaveDraft?: () => void
  saveDisabled?: boolean
}

export function RegistrationWizardLeaveConfirmModal({
  open,
  onConfirm,
  onCancel,
  onSaveDraft,
  saveDisabled = false,
}: RegistrationWizardLeaveConfirmModalProps) {
  if (onSaveDraft) {
    return (
      <ContentModal
        open={open}
        title={LEAVE_CONFIRM_TITLE}
        description={[
          '작성을 취소하면 임시 저장하지 않은 내용은 저장되지 않습니다.',
          '내용을 유지하려면 [임시 저장]을 선택해 주세요.',
        ].join('\n')}
        width={600}
        zIndex={CMS_ALERT_MODAL_Z_INDEX}
        onCancel={onCancel}
        className="confirm-modal"
        footer={
          <>
            <AdminButton variant="primary" size="medium" type="button" onClick={onSaveDraft} disabled={saveDisabled}>
              임시 저장
            </AdminButton>
            <AdminButton variant="secondary" size="medium" type="button" onClick={onCancel}>
              돌아가기
            </AdminButton>
            <AdminButton variant="delete" size="medium" type="button" onClick={onConfirm}>
              저장 안 함
            </AdminButton>
          </>
        }
      >
        {null}
      </ContentModal>
    )
  }
  return (
    <ConfirmModal
      open={open}
      title={LEAVE_CONFIRM_TITLE}
      content={LEAVE_CONFIRM_CONTENT}
      confirmText="저장 안 함"
      cancelText="돌아가기"
      danger
      zIndex={CMS_ALERT_MODAL_Z_INDEX}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  )
}
