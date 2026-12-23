import { useState } from 'react'
import { MESSAGES } from '@/shared/constants'
import { showDeleteCompletedAlert } from '@/shared/ui'
import { handleError } from '@/shared/utils/error-handler'
import { useProgramStore } from '@/features/program/general/model/program-store'
import { useProgramStatusManager } from '@/features/program/general/hooks/use-program-status-manager'
import type { Program, ProgramLifecycleStatus } from '@/types/domain'
import { applicationService } from '@/entities/application/api/application-service'

export function useProgramListActions() {
  const {
    fetchPrograms,
    deleteProgram,
  } = useProgramStore()
  const { changeStatus: changeProgramStatus } = useProgramStatusManager()

  const [programToDelete, setProgramToDelete] = useState<Program | null>(null)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)

  const checkProgramRelatedData = (programId: string) => {
    const relatedApplications = applicationService
      .getAllSync()
      .filter(app => app.programId === programId)

    return {
      hasApplications: relatedApplications.length > 0,
      hasMatchings: false,
      hasSchedules: false,
      applicationCount: relatedApplications.length,
      matchingCount: 0,
      scheduleCount: 0,
    }
  }

  const handleConfirmDelete = async (
    program: Program | null,
    onSuccess: () => void
  ) => {
    if (!program) return

    try {
      void checkProgramRelatedData(program.id)

      await deleteProgram(program.id)
      await fetchPrograms()
      onSuccess()
      showDeleteCompletedAlert()
    } catch (error) {
      handleError(error, {
        defaultMessage: MESSAGES.error.delete,
        context: 'ProgramDelete',
      })
    }
  }

  const handleBulkDelete = async (programs: Program[], onSuccess: () => void) => {
    if (programs.length === 0) return
    try {
      for (const program of programs) {
        // Re-use logic for related data if needed, or assume backend handles it
        await deleteProgram(program.id)
      }
      await fetchPrograms()
      onSuccess()
      showDeleteCompletedAlert()
    } catch (error) {
      handleError(error, {
        defaultMessage: MESSAGES.error.delete,
        context: 'ProgramBulkDelete',
      })
    }
  }

  const handleStatusChange = async (program: Program, status: ProgramLifecycleStatus) => {
    await changeProgramStatus(program.id, status)
  }

  return {
    handleConfirmDelete,
    handleBulkDelete,
    handleStatusChange,
    programToDelete,
    setProgramToDelete,
    deleteModalOpen,
    setDeleteModalOpen,
  }
}
