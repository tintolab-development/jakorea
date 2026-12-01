/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/shared/ui/confirm-modal', () => ({
  ConfirmModal: ({ open, confirmText, cancelText, onConfirm, onCancel }: {
    open: boolean; confirmText: string; cancelText: string; onConfirm: () => void; onCancel: () => void
  }) => open ? <div><button onClick={onCancel}>{cancelText}</button><button onClick={onConfirm}>{confirmText}</button></div> : null,
}))
vi.mock('@/shared/ui/content-modal', () => ({
  ContentModal: ({ open, footer, description }: { open: boolean; footer: ReactNode; description?: string }) => open ? <div><p>{description}</p>{footer}</div> : null,
}))
vi.mock('@jakorea/admin-ui/button', () => ({
  AdminButton: ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) =>
    <button onClick={onClick} disabled={disabled}>{children}</button>,
}))

import { useGeneralRegistrationDraftExit } from './use-general-registration-draft-exit'
import { RegistrationWizardLeaveConfirmModal } from '@/features/program/shared/ui/registration/registration-wizard-leave-confirm-modal'

function setup(overrides: Partial<Parameters<typeof useGeneralRegistrationDraftExit>[0]> = {}) {
  const options = {
    enabled: true,
    canSave: true,
    peekExisting: vi.fn<() => { title: string } | null>(() => null),
    persist: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
    markSaved: vi.fn(),
    dismissLeave: vi.fn(),
    reportFailure: vi.fn(),
    closeRegistration: vi.fn(),
    ...overrides,
  }
  return { options, ...renderHook(() => useGeneralRegistrationDraftExit(options)) }
}

afterEach(cleanup)

describe('JA57 general registration draft exit', () => {
  it('JA57 explicit leave-dialog save exits only after successful persistence and acknowledgment', async () => {
    const { result, options } = setup()
    await act(async () => result.current.requestSave('leave'))
    expect(options.dismissLeave).toHaveBeenCalledOnce()
    expect(options.persist).toHaveBeenCalledOnce()
    expect(options.markSaved).toHaveBeenCalledOnce()
    expect(result.current.phase).toBe('saved')
    expect(options.closeRegistration).not.toHaveBeenCalled()
    act(() => {
      result.current.confirmSaved()
      result.current.confirmSaved()
    })
    expect(options.closeRegistration).toHaveBeenCalledOnce()
    expect(result.current.phase).toBe('closing')
  })

  it('JA57 overwrite requires explicit confirmation and then uses the same save-exit flow', async () => {
    const { result, options } = setup({ peekExisting: () => ({ title: '기존 작성본' }) })
    await act(async () => result.current.requestSave('leave'))
    expect(result.current.phase).toBe('overwrite')
    expect(result.current.overwriteTitle).toBe('기존 작성본')
    expect(options.persist).not.toHaveBeenCalled()
    await act(async () => result.current.confirmOverwrite())
    expect(options.markSaved).toHaveBeenCalledOnce()
    expect(result.current.phase).toBe('saved')
    act(() => result.current.confirmSaved())
    expect(options.closeRegistration).toHaveBeenCalledOnce()
  })

  it('JA57 canceling overwrite preserves the existing draft and keeps the wizard open', async () => {
    const { result, options } = setup({ peekExisting: () => ({ title: '기존 작성본' }) })
    await act(async () => result.current.requestSave('leave'))
    act(() => result.current.cancelOverwrite())
    await act(async () => result.current.confirmOverwrite())
    expect(result.current.phase).toBe('idle')
    expect(options.persist).not.toHaveBeenCalled()
    expect(options.closeRegistration).not.toHaveBeenCalled()
  })

  it('JA57 failed fresh save keeps the wizard open and never marks the baseline', async () => {
    const failure = new Error('storage quota')
    const { result, options } = setup({ persist: vi.fn().mockRejectedValue(failure) })
    await act(async () => result.current.requestSave('leave'))
    expect(options.reportFailure).toHaveBeenCalledWith(failure)
    expect(options.markSaved).not.toHaveBeenCalled()
    expect(result.current.phase).toBe('idle')
    act(() => result.current.confirmSaved())
    expect(options.closeRegistration).not.toHaveBeenCalled()
  })

  it('JA57 failed overwrite does not exit and can be explicitly retried', async () => {
    const persist = vi.fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('write failed')).mockResolvedValueOnce(undefined)
    const { result, options } = setup({ persist, peekExisting: () => ({ title: '기존' }) })
    await act(async () => result.current.requestSave('leave'))
    await act(async () => result.current.confirmOverwrite())
    expect(result.current.phase).toBe('idle')
    expect(options.closeRegistration).not.toHaveBeenCalled()
    expect(options.markSaved).not.toHaveBeenCalled()
    await act(async () => result.current.requestSave('leave'))
    await act(async () => result.current.confirmOverwrite())
    expect(persist).toHaveBeenCalledTimes(2)
    expect(result.current.phase).toBe('saved')
  })

  it('JA57 blocks same-tick duplicate requests and early close while writing', async () => {
    let resolve!: () => void
    const pending = new Promise<void>(done => { resolve = done })
    const persist = vi.fn(() => pending)
    const { result, options } = setup({ persist })
    let request!: Promise<void>
    act(() => {
      request = result.current.requestSave('leave')
      void result.current.requestSave('leave')
      result.current.confirmSaved()
    })
    expect(persist).toHaveBeenCalledOnce()
    expect(result.current.phase).toBe('saving')
    expect(result.current.isBlocking()).toBe(true)
    expect(options.closeRegistration).not.toHaveBeenCalled()
    await act(async () => { resolve(); await request })
    expect(result.current.phase).toBe('saved')
  })

  it('JA57 disabled variants and loading forms cannot start persistence', async () => {
    const disabled = setup({ enabled: false })
    const loading = setup({ canSave: false })
    await act(async () => {
      await disabled.result.current.requestSave('leave')
      await loading.result.current.requestSave('leave')
    })
    expect(disabled.options.persist).not.toHaveBeenCalled()
    expect(loading.options.persist).not.toHaveBeenCalled()
  })

  it('JA57 opt-in leave dialog renders three distinct actions in order', () => {
    const save = vi.fn(), back = vi.fn(), discard = vi.fn()
    render(<RegistrationWizardLeaveConfirmModal open onSaveDraft={save} onCancel={back} onConfirm={discard} />)
    expect(screen.getAllByRole('button').map(button => button.textContent)).toEqual(['임시 저장', '돌아가기', '저장 안 함'])
    expect(screen.getByText(/내용을 유지하려면 작성 화면으로 돌아가/)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: '임시 저장' }))
    fireEvent.click(screen.getByRole('button', { name: '돌아가기' }))
    fireEvent.click(screen.getByRole('button', { name: '저장 안 함' }))
    expect(save).toHaveBeenCalledOnce()
    expect(back).toHaveBeenCalledOnce()
    expect(discard).toHaveBeenCalledOnce()
  })

  it('JA57 shared leave dialog retains legacy two-action behavior without opt-in', () => {
    render(<RegistrationWizardLeaveConfirmModal open onCancel={vi.fn()} onConfirm={vi.fn()} />)
    expect(screen.getAllByRole('button').map(button => button.textContent)).toEqual(['돌아가기', '저장 안 함'])
  })

  it('JA57 save action is disabled until the draft is ready', () => {
    const save = vi.fn()
    render(<RegistrationWizardLeaveConfirmModal open onSaveDraft={save} saveDisabled onCancel={vi.fn()} onConfirm={vi.fn()} />)
    const button = screen.getByRole('button', { name: '임시 저장' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    fireEvent.click(button)
    expect(save).not.toHaveBeenCalled()
  })

  it('JA57_SCOPE header save success closes only the notice, not the wizard', async () => {
    const { result, options } = setup()
    await act(async () => result.current.requestSave('stay'))
    expect(options.persist).toHaveBeenCalledOnce()
    expect(options.markSaved).toHaveBeenCalledOnce()
    expect(result.current.phase).toBe('saved')
    act(() => {
      result.current.confirmSaved()
      result.current.confirmSaved()
    })
    expect(result.current.phase).toBe('idle')
    expect(result.current.isBlocking()).toBe(false)
    expect(options.closeRegistration).not.toHaveBeenCalled()
  })

  it('JA57_SCOPE header overwrite keeps the notice-only acknowledgment', async () => {
    const { result, options } = setup({ peekExisting: () => ({ title: '기존 작성본' }) })
    await act(async () => result.current.requestSave('stay'))
    expect(result.current.phase).toBe('overwrite')
    expect(options.persist).not.toHaveBeenCalled()
    await act(async () => result.current.confirmOverwrite())
    act(() => result.current.confirmSaved())
    expect(options.persist).toHaveBeenCalledOnce()
    expect(options.markSaved).toHaveBeenCalledOnce()
    expect(options.closeRegistration).not.toHaveBeenCalled()
    expect(result.current.phase).toBe('idle')
  })

  it('JA57_SCOPE canceled leave overwrite cannot make a later header save exit', async () => {
    const { result, options } = setup({ peekExisting: () => ({ title: '기존 작성본' }) })
    await act(async () => result.current.requestSave('leave'))
    act(() => result.current.cancelOverwrite())
    await act(async () => result.current.requestSave('stay'))
    await act(async () => result.current.confirmOverwrite())
    act(() => result.current.confirmSaved())
    expect(options.persist).toHaveBeenCalledOnce()
    expect(options.closeRegistration).not.toHaveBeenCalled()
    expect(result.current.phase).toBe('idle')
    await act(async () => result.current.requestSave('leave'))
    await act(async () => result.current.confirmOverwrite())
    act(() => result.current.confirmSaved())
    expect(options.persist).toHaveBeenCalledTimes(2)
    expect(options.closeRegistration).toHaveBeenCalledOnce()
  })
})
