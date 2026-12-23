import { DeleteGuideModal } from '@/shared/ui'
import { EnrollmentStatusDetailModal } from '@/features/program/general/ui/enrollment-status-detail-modal'
import { resolveProgramDeleteGuideModalCopyWithNames } from '@/features/program/shared/lib/program-delete-guide'
import type { Program } from '@/types/domain'

interface ProgramListModalsProps {
  // Drawer
  drawerOpen: boolean
  drawerProgram: Program | null
  onCloseDrawer: () => void
  onDeleteFromDrawer: () => void
  loading: boolean

  // Delete Modal
  deleteModalOpen: boolean
  /** 삭제 안내에 보일 프로그램명 — 없으면 기존 문구 (QA-0296) */
  deleteProgramName?: string
  onConfirmDelete: () => void
  onCancelDelete: () => void

  // Recruitment Modals
  selectedProgramForModal: Program | null
  onCancelEnrollmentModal: () => void
}

export function ProgramListModals({
  deleteModalOpen,
  deleteProgramName,
  onConfirmDelete,
  onCancelDelete,
  selectedProgramForModal,
  onCancelEnrollmentModal,
}: ProgramListModalsProps) {
  const deleteGuide = resolveProgramDeleteGuideModalCopyWithNames(
    1,
    deleteProgramName ? [deleteProgramName] : []
  )
  return (
    <>
      <EnrollmentStatusDetailModal
        open={!!selectedProgramForModal}
        program={selectedProgramForModal}
        onCancel={onCancelEnrollmentModal}
      />
      <DeleteGuideModal
        open={deleteModalOpen}
        title={deleteGuide.title}
        lines={deleteGuide.lines}
        confirmText="삭제"
        onConfirm={onConfirmDelete}
        onCancel={onCancelDelete}
      />
    </>
  )
}
