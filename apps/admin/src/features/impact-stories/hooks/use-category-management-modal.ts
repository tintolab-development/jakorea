/**
 * 임팩트 스토리 카테고리 관리 — CMS 공지·FAQ·문의와 동일 초안·저장 플로우
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { InputRef } from 'antd'
import type { ImpactStory, ImpactStoryCategory } from '@/entities/impact-stories/model/types'
import {
  countByCategoryId,
  createCategoryId,
  hasDuplicateCategoryName,
  hasImpactCategoryDraftChanges,
  IMPACT_CATEGORY_CONCURRENT_MODIFICATION_MESSAGE,
  IMPACT_CATEGORY_NAME_INVALID_CHARACTERS_MESSAGE,
  IMPACT_CATEGORY_SAVE_FAILURE_MESSAGE,
  validateImpactCategoryName,
} from '@/features/impact-stories/lib/category-domain'
import {
  isImpactCategoryConcurrentModificationError,
  isImpactCategoryDuplicateError,
  isImpactCategoryInUseError,
} from '@/features/impact-stories/lib/category-errors'
import { readApiErrorMessage } from '@/shared/lib/api-error-message'
import { REQUIRED_FIELDS_INCOMPLETE_ALERT, useCmsAlert } from '@/shared/ui'

function cloneCategories(rows: ImpactStoryCategory[]): ImpactStoryCategory[] {
  return rows.map(row => ({ ...row }))
}

export type UseCategoryManagementModalParams = {
  open: boolean
  categories: ImpactStoryCategory[]
  stories: readonly ImpactStory[]
  onClose: () => void
  /** 저장 뒤 서버 기준 카테고리 목록을 돌려주면 팝업 초안을 그 목록(서버 ID)으로 맞춘다. */
  onSave: (
    next: ImpactStoryCategory[]
  ) => Promise<ImpactStoryCategory[] | void> | ImpactStoryCategory[] | void
}

export type UseCategoryManagementModalResult = {
  newInputRef: RefObject<InputRef | null>
  editInputRef: RefObject<InputRef | null>
  editingId: string | null
  editDraft: string
  setEditDraft: (v: string) => void
  newDraft: string
  setNewDraft: (v: string) => void
  composeOpen: boolean
  deleteBlockedOpen: boolean
  duplicateAlertOpen: boolean
  deleteConfirmOpen: boolean
  settingsCompleteOpen: boolean
  saveErrorMessage: string | null
  isSaving: boolean
  draftCategories: ImpactStoryCategory[]
  pendingDeleteRow: ImpactStoryCategory | null
  closeDeleteBlocked: () => void
  closeDuplicateAlert: () => void
  closeSettingsComplete: () => void
  closeSaveError: () => void
  handleClose: () => void
  startEdit: (row: ImpactStoryCategory) => void
  cancelEdit: () => void
  submitEdit: () => void
  requestDeleteCategory: (row: ImpactStoryCategory) => void
  cancelDeleteConfirm: () => void
  confirmDeleteCategory: () => void
  cancelNew: () => void
  submitNew: () => void
  openCompose: () => void
  applySettings: () => Promise<void>
}

export function useCategoryManagementModal({
  open,
  categories,
  stories,
  onClose,
  onSave,
}: UseCategoryManagementModalParams): UseCategoryManagementModalResult {
  const { showAlert } = useCmsAlert()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const [newDraft, setNewDraft] = useState('')
  const [composeOpen, setComposeOpen] = useState(false)
  const [deleteBlockedOpen, setDeleteBlockedOpen] = useState(false)
  const [duplicateAlertOpen, setDuplicateAlertOpen] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [settingsCompleteOpen, setSettingsCompleteOpen] = useState(false)
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [draftCategories, setDraftCategories] = useState<ImpactStoryCategory[]>(() =>
    cloneCategories(categories)
  )
  const baseCategoriesRef = useRef<ImpactStoryCategory[]>(cloneCategories(categories))
  const wasOpenRef = useRef(false)
  const [pendingDeleteRow, setPendingDeleteRow] = useState<ImpactStoryCategory | null>(null)
  const newInputRef = useRef<InputRef>(null)
  const editInputRef = useRef<InputRef>(null)

  const resetEphemeralUi = useCallback(() => {
    setEditingId(null)
    setEditDraft('')
    setNewDraft('')
    setComposeOpen(false)
    setDeleteBlockedOpen(false)
    setDuplicateAlertOpen(false)
    setDeleteConfirmOpen(false)
    setPendingDeleteRow(null)
    setSaveErrorMessage(null)
  }, [])

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      baseCategoriesRef.current = cloneCategories(categories)
      setDraftCategories(cloneCategories(categories))
    }
    wasOpenRef.current = open
    if (!open) {
      resetEphemeralUi()
    }
  }, [categories, open, resetEphemeralUi])

  const handleClose = useCallback(() => {
    if (isSaving) return
    resetEphemeralUi()
    onClose()
  }, [isSaving, onClose, resetEphemeralUi])

  const startEdit = useCallback((row: ImpactStoryCategory) => {
    setComposeOpen(false)
    setNewDraft('')
    setEditingId(row.id)
    setEditDraft(row.name)
    queueMicrotask(() => editInputRef.current?.focus())
  }, [])

  const cancelEdit = useCallback(() => {
    setEditingId(null)
    setEditDraft('')
  }, [])

  const submitEdit = useCallback(() => {
    if (editingId == null) return
    const trimmed = editDraft.trim()
    const validation = validateImpactCategoryName(trimmed)
    if (validation === 'empty') {
      showAlert(REQUIRED_FIELDS_INCOMPLETE_ALERT)
      return
    }
    if (validation === 'invalid_characters') {
      setSaveErrorMessage(IMPACT_CATEGORY_NAME_INVALID_CHARACTERS_MESSAGE)
      return
    }
    if (hasDuplicateCategoryName(draftCategories, trimmed, editingId)) {
      setDuplicateAlertOpen(true)
      return
    }
    setDraftCategories(rows => rows.map(c => (c.id === editingId ? { ...c, name: trimmed } : c)))
    cancelEdit()
  }, [cancelEdit, draftCategories, editDraft, editingId, showAlert])

  const removeCategory = useCallback(
    (id: string) => {
      setDraftCategories(rows => rows.filter(c => c.id !== id))
      if (editingId === id) cancelEdit()
    },
    [cancelEdit, editingId]
  )

  const requestDeleteCategory = useCallback(
    (row: ImpactStoryCategory) => {
      const used =
        typeof row.storyCount === 'number'
          ? row.storyCount > 0
          : countByCategoryId(stories, s => s.categoryId, row.id) > 0
      if (used) {
        setDeleteBlockedOpen(true)
        return
      }
      setPendingDeleteRow(row)
      setDeleteConfirmOpen(true)
    },
    [stories]
  )

  const cancelDeleteConfirm = useCallback(() => {
    setDeleteConfirmOpen(false)
    setPendingDeleteRow(null)
  }, [])

  const confirmDeleteCategory = useCallback(() => {
    if (pendingDeleteRow == null) return
    removeCategory(pendingDeleteRow.id)
    setDeleteConfirmOpen(false)
    setPendingDeleteRow(null)
  }, [pendingDeleteRow, removeCategory])

  const cancelNew = useCallback(() => {
    setNewDraft('')
    setComposeOpen(false)
  }, [])

  const submitNew = useCallback(() => {
    const trimmed = newDraft.trim()
    const validation = validateImpactCategoryName(trimmed)
    if (validation === 'empty') {
      showAlert(REQUIRED_FIELDS_INCOMPLETE_ALERT)
      return
    }
    if (validation === 'invalid_characters') {
      setSaveErrorMessage(IMPACT_CATEGORY_NAME_INVALID_CHARACTERS_MESSAGE)
      return
    }
    if (hasDuplicateCategoryName(draftCategories, trimmed)) {
      setDuplicateAlertOpen(true)
      return
    }
    const row: ImpactStoryCategory = {
      id: createCategoryId(),
      name: trimmed,
      sortOrder: draftCategories.length,
    }
    setDraftCategories(rows => [...rows, row])
    setNewDraft('')
    setComposeOpen(false)
  }, [draftCategories, newDraft, showAlert])

  const openCompose = useCallback(() => {
    cancelEdit()
    setComposeOpen(true)
    queueMicrotask(() => newInputRef.current?.focus())
  }, [cancelEdit])

  const closeDeleteBlocked = useCallback(() => {
    setDeleteBlockedOpen(false)
  }, [])

  const closeDuplicateAlert = useCallback(() => {
    setDuplicateAlertOpen(false)
  }, [])

  const closeSaveError = useCallback(() => {
    setSaveErrorMessage(null)
  }, [])

  const applySettings = useCallback(async () => {
    if (isSaving) return
    // 입력 중인 행(신규 추가·수정)의 카테고리명이 비어 있으면 저장하지 않고 필수 입력 안내
    if ((composeOpen && !newDraft.trim()) || (editingId != null && !editDraft.trim())) {
      showAlert(REQUIRED_FIELDS_INCOMPLETE_ALERT)
      return
    }
    const normalized = draftCategories.map((row, i) => ({
      ...row,
      name: row.name.trim(),
      sortOrder: i,
    }))
    if (!hasImpactCategoryDraftChanges(baseCategoriesRef.current, normalized)) {
      resetEphemeralUi()
      onClose()
      return
    }

    setIsSaving(true)
    try {
      const saved = await onSave(normalized)
      // 저장 뒤에도 카테고리 관리 팝업은 열어 둔다. 새 항목의 임시 ID가 남지 않도록 서버 응답으로 초안을 맞춘다.
      const synced = Array.isArray(saved) ? saved : normalized
      baseCategoriesRef.current = cloneCategories(synced)
      setDraftCategories(cloneCategories(synced))
      resetEphemeralUi()
      setSettingsCompleteOpen(true)
    } catch (error) {
      if (isImpactCategoryInUseError(error)) {
        setDeleteConfirmOpen(false)
        setPendingDeleteRow(null)
        setDeleteBlockedOpen(true)
      } else if (isImpactCategoryDuplicateError(error)) {
        setDuplicateAlertOpen(true)
      } else if (isImpactCategoryConcurrentModificationError(error)) {
        setSaveErrorMessage(
          readApiErrorMessage(error) ?? IMPACT_CATEGORY_CONCURRENT_MODIFICATION_MESSAGE
        )
      } else {
        setSaveErrorMessage(readApiErrorMessage(error) ?? IMPACT_CATEGORY_SAVE_FAILURE_MESSAGE)
      }
    } finally {
      setIsSaving(false)
    }
  }, [
    composeOpen,
    draftCategories,
    editDraft,
    editingId,
    isSaving,
    newDraft,
    onClose,
    onSave,
    resetEphemeralUi,
    showAlert,
  ])

  const closeSettingsComplete = useCallback(() => {
    setSettingsCompleteOpen(false)
  }, [])

  return {
    newInputRef,
    editInputRef,
    editingId,
    editDraft,
    setEditDraft,
    newDraft,
    setNewDraft,
    composeOpen,
    deleteBlockedOpen,
    duplicateAlertOpen,
    deleteConfirmOpen,
    settingsCompleteOpen,
    saveErrorMessage,
    isSaving,
    draftCategories,
    pendingDeleteRow,
    closeDeleteBlocked,
    closeDuplicateAlert,
    closeSettingsComplete,
    closeSaveError,
    handleClose,
    startEdit,
    cancelEdit,
    submitEdit,
    requestDeleteCategory,
    cancelDeleteConfirm,
    confirmDeleteCategory,
    cancelNew,
    submitNew,
    openCompose,
    applySettings,
  }
}
