import { useCallback, useRef, useState } from 'react'

type DraftExitPhase = 'idle' | 'overwrite' | 'saving' | 'saved' | 'closing'
type DraftSaveIntent = 'stay' | 'leave'

type GeneralRegistrationDraftExitOptions = {
  enabled: boolean
  canSave: boolean
  peekExisting: () => { title: string } | null
  persist: () => Promise<void>
  markSaved: () => void
  dismissLeave: () => void
  reportFailure: (error: unknown) => void
  closeRegistration: () => void
}

/**
 * General-program registration only. Header save closes only the success
 * popup. Explicit save from the leave dialog can exit after acknowledgment.
 */
export function useGeneralRegistrationDraftExit(options: GeneralRegistrationDraftExitOptions) {
  const {
    enabled, canSave, peekExisting, persist, markSaved,
    dismissLeave, reportFailure, closeRegistration,
  } = options
  const [phase, setPhase] = useState<DraftExitPhase>('idle')
  const [overwriteTitle, setOverwriteTitle] = useState('')
  const phaseRef = useRef<DraftExitPhase>('idle')
  const intentRef = useRef<DraftSaveIntent>('stay')

  const transition = useCallback((next: DraftExitPhase) => {
    phaseRef.current = next
    setPhase(next)
  }, [])

  const isBlocking = useCallback(() => phaseRef.current !== 'idle', [])

  const runSave = useCallback(async () => {
    transition('saving')
    try {
      await persist()
      markSaved()
      transition('saved')
    } catch (error) {
      intentRef.current = 'stay'
      transition('idle')
      reportFailure(error)
    }
  }, [markSaved, persist, reportFailure, transition])

  const requestSave = useCallback(async (intent: DraftSaveIntent) => {
    if (!enabled || !canSave || isBlocking()) return
    intentRef.current = intent
    try {
      const existing = peekExisting()
      dismissLeave()
      if (existing != null) {
        setOverwriteTitle(existing.title)
        transition('overwrite')
        return
      }
    } catch (error) {
      intentRef.current = 'stay'
      reportFailure(error)
      return
    }
    await runSave()
  }, [canSave, dismissLeave, enabled, isBlocking, peekExisting, reportFailure, runSave, transition])

  const confirmOverwrite = useCallback(async () => {
    if (!enabled || !canSave || phaseRef.current !== 'overwrite') return
    await runSave()
  }, [canSave, enabled, runSave])

  const cancelOverwrite = useCallback(() => {
    if (phaseRef.current !== 'overwrite') return
    intentRef.current = 'stay'
    transition('idle')
  }, [transition])

  const confirmSaved = useCallback(() => {
    if (phaseRef.current !== 'saved') return
    const intent = intentRef.current
    intentRef.current = 'stay'
    if (intent === 'leave') {
      transition('closing')
      closeRegistration()
      return
    }
    transition('idle')
  }, [closeRegistration, transition])

  return {
    phase, overwriteTitle, isBlocking,
    requestSave, confirmOverwrite, cancelOverwrite, confirmSaved,
  }
}
