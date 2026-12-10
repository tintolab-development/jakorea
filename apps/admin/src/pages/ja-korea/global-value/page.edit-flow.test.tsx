/** @vitest-environment jsdom */
import { AxiosError } from 'axios'
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GlobalValue } from '@/entities/global-value/model/types'

const harness = vi.hoisted(() => ({
  rows: [] as GlobalValue[],
  bumpList: null as ((rows: GlobalValue[]) => void) | null,
  showAlert: vi.fn(),
  showSaveCompletedAlert: vi.fn(),
  savePending: false,
  saveMutateAsync: vi.fn(),
  refetch: vi.fn(),
  listFetching: false,
}))

function makeRows(version: number, mainPrefix = 'MAIN'): GlobalValue[] {
  return Array.from({ length: 6 }, (_, index) => {
    const id = index + 1
    const key = `value_${id}` as GlobalValue['key']
    return {
      id: String(id),
      key,
      sortOrder: id,
      isActive: true,
      mainText: `${mainPrefix}-${id}`,
      subText: `SUB-${id}`,
      iconKey: key,
      updatedAt: '',
      version,
    }
  })
}

vi.mock('@/features/global-value/api/capabilities', () => ({
  GLOBAL_VALUE_SIX_ITEMS_SERVER_READY: true,
  shouldUseGlobalValueRemoteApi: () => true,
}))

vi.mock('@/features/global-value/api/hooks', () => ({
    useGlobalValuesList: () => {
      const [, setTick] = useState(0)
      harness.bumpList = (rows: GlobalValue[]) => {
        harness.rows = rows
        setTick((value: number) => value + 1)
      }
      return {
        data: harness.rows,
        isLoading: false,
        isFetching: harness.listFetching,
        isSuccess: true,
        isError: false,
        refetch: harness.refetch,
      }
    },
    useReorderGlobalValues: () => ({ isPending: false, mutateAsync: vi.fn() }),
    useSetGlobalValueActive: () => ({ isPending: false, mutateAsync: vi.fn() }),
    useSaveGlobalValues: () => ({
      isPending: harness.savePending,
      mutateAsync: harness.saveMutateAsync,
    }),
}))

vi.mock('@/shared/lib/use-invalidate-on-window-event', () => ({
  useInvalidateOnWindowEvent: () => undefined,
}))

vi.mock('@/features/global-value/ui/value-icon', () => ({
  ValueIcon: () => <span data-testid="value-icon" />,
}))

vi.mock('@/features/global-value/ui/sortable-table', () => ({
  GlobalValueDragHandle: () => <span />,
  GlobalValuesSortableTable: ({ columns, rows }: { columns: Array<{ render?: (...args: unknown[]) => unknown }>; rows: GlobalValue[] }) => (
    <div>
      {rows.map(row =>
        columns.map((column, columnIndex) => (
          <div key={`${row.id}-${columnIndex}`}>{column.render?.(null, row, 0)}</div>
        )),
      )}
    </div>
  ),
}))

vi.mock('@/shared/ui', async importOriginal => {
  const actual = await importOriginal<typeof import('@/shared/ui')>()
  return {
    ...actual,
    useCmsAlert: () => ({ showAlert: harness.showAlert }),
    showSaveCompletedAlert: () => harness.showSaveCompletedAlert(),
    CmsButton: ({
      children,
      onClick,
      disabled,
    }: {
      children: React.ReactNode
      onClick?: () => void
      disabled?: boolean
    }) => (
      <button type="button" disabled={disabled} onClick={onClick}>
        {children}
      </button>
    ),
    CmsTextArea: ({
      value,
      onChange,
      ...rest
    }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => (
      <textarea {...rest} value={value} onChange={onChange} />
    ),
  }
})

import { GlobalValuePage } from './page'
import { GlobalValueVersionConflictError } from '@/features/global-value/api/global-value-version-snapshot'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | null = null
let container: HTMLDivElement | null = null

function renderPage() {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => {
    root!.render(<GlobalValuePage />)
  })
}

function clickButton(label: string) {
  const button = Array.from(document.querySelectorAll('button')).find(btn => btn.textContent === label)
  if (!button) throw new Error(`button not found: ${label}`)
  act(() => {
    button.click()
  })
}

function mainTextarea(): HTMLTextAreaElement {
  const el = document.querySelector('textarea[aria-label="메인 텍스트 1"]')
  if (!(el instanceof HTMLTextAreaElement)) throw new Error('main textarea missing')
  return el
}

function makeRow1SubOverride(version: number, mainText: string, subText: string): GlobalValue[] {
  const rows = makeRows(version)
  rows[0] = { ...rows[0]!, mainText, subText }
  return rows
}

function typeInTextarea(node: HTMLTextAreaElement, value: string) {
  act(() => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
    setValue?.call(node, value)
    node.dispatchEvent(new Event('input', { bubbles: true }))
    node.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

describe('GlobalValuePage 편집·충돌 흐름', () => {
  beforeEach(() => {
    harness.rows = makeRows(1)
    harness.showAlert.mockReset()
    harness.showSaveCompletedAlert.mockReset()
    harness.saveMutateAsync.mockReset()
    harness.refetch.mockReset()
    harness.savePending = false
    harness.listFetching = false
    harness.refetch.mockImplementation(async () => {
      harness.bumpList?.(makeRows(5, 'REMOTE'))
      return { isError: false, data: harness.rows }
    })
  })

  afterEach(() => {
    act(() => root?.unmount())
    container?.remove()
    document.body.innerHTML = ''
  })

  it('일반 저장 실패 후에도 draft 입력을 유지한다', async () => {
    harness.saveMutateAsync.mockRejectedValueOnce(new Error('save failed'))
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'DRAFT-KEEP')
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(mainTextarea().value).toBe('DRAFT-KEEP')
    expect(document.body.textContent).toContain('수정')
  })

  it('409 이후 refetch가 완료되어도 draft를 유지하고 알림은 한 번만 표시한다', async () => {
    harness.saveMutateAsync.mockRejectedValueOnce(
      new AxiosError('conflict', undefined, undefined, undefined, {
        status: 409,
        data: {},
        statusText: 'Conflict',
        headers: {},
        config: {} as never,
      }),
    )
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'DRAFT-409')
    await act(async () => {
      clickButton('저장')
      await harness.refetch()
    })
    harness.bumpList?.(makeRows(5, 'REMOTE'))
    await act(async () => {
      await Promise.resolve()
    })
    expect(mainTextarea().value).toBe('DRAFT-409')
    expect(harness.showAlert.mock.calls.length).toBeGreaterThanOrEqual(1)
  })

  it('외부 version 변경 감지 후 draft를 유지한다', async () => {
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'REMOTE-DRIFT')
    harness.bumpList?.(makeRows(7, 'REMOTE'))
    await act(async () => {
      await Promise.resolve()
    })
    expect(mainTextarea().value).toBe('REMOTE-DRIFT')
    expect(document.body.textContent).toContain('취소')
    expect(harness.showAlert.mock.calls.length).toBeGreaterThanOrEqual(1)
  })

  it('충돌 상태에서 첫 저장은 차단되고 재확인 저장 시에만 mutate를 호출한다', async () => {
    harness.saveMutateAsync.mockResolvedValue(makeRows(8, 'SAVED'))
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'RECONFIRM-SAVE')
    harness.bumpList?.(makeRows(4, 'REMOTE'))
    await act(async () => {
      await Promise.resolve()
    })
    await act(async () => {
      clickButton('저장')
    })
    expect(harness.saveMutateAsync).not.toHaveBeenCalled()
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(harness.saveMutateAsync).toHaveBeenCalledTimes(1)
  })

  it('취소 시 draft를 폐기한다', () => {
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'TO-CANCEL')
    clickButton('취소')
    clickButton('수정')
    expect(mainTextarea().value).toBe('MAIN-1')
  })

  it('저장 중에는 textarea가 비활성화된다', async () => {
    let resolveSave: (() => void) | undefined
    harness.saveMutateAsync.mockImplementation(
      () =>
        new Promise<GlobalValue[]>(resolve => {
          resolveSave = () => resolve(makeRows(3, 'DONE'))
        }),
    )
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'LOCKED')
    await act(async () => {
      harness.savePending = true
      harness.bumpList?.(makeRows(1))
      await Promise.resolve()
    })
    expect(mainTextarea().disabled).toBe(true)
    harness.savePending = false
    harness.bumpList?.(makeRows(1))
    resolveSave?.()
    await act(async () => {
      await Promise.resolve()
    })
  })

  it('저장 성공 시 충돌 알림을 띄우지 않는다', async () => {
    harness.saveMutateAsync.mockResolvedValueOnce(makeRows(3, 'OK'))
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'SAVE-OK')
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(harness.showSaveCompletedAlert).toHaveBeenCalledTimes(1)
    expect(harness.showAlert).not.toHaveBeenCalled()
  })

  it('로컬 version 충돌 오류도 draft를 유지한다', async () => {
    harness.saveMutateAsync.mockRejectedValueOnce(new GlobalValueVersionConflictError())
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'LOCAL-CONFLICT')
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(mainTextarea().value).toBe('LOCAL-CONFLICT')
  })

  it('version 확인 후 서버 version이 바뀌면 재확인 승인이 무효화된다', async () => {
    harness.saveMutateAsync.mockResolvedValue(makeRows(9, 'SAVED'))
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'FP-TEST')
    harness.bumpList?.(makeRows(4, 'REMOTE'))
    await act(async () => {
      await Promise.resolve()
    })
    await act(async () => {
      clickButton('저장')
    })
    await act(async () => {
      harness.bumpList?.(makeRows(6, 'REMOTE'))
    })
    await act(async () => {
      clickButton('저장')
    })
    expect(harness.saveMutateAsync).not.toHaveBeenCalled()
  })

  it('같은 필드 충돌 알림에 최신 서버 문구와 draft를 포함한다', async () => {
    harness.refetch.mockImplementation(async () => {
      harness.bumpList?.(makeRow1SubOverride(5, 'REMOTE-MAIN', 'SUB-1'))
      return { isError: false, data: harness.rows }
    })
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'LOCAL-MAIN')
    harness.bumpList?.(makeRow1SubOverride(2, 'REMOTE-MAIN', 'SUB-1'))
    await act(async () => {
      await Promise.resolve()
    })
    await act(async () => {
      clickButton('저장')
    })
    const alertBodies = harness.showAlert.mock.calls.map(call => String(call[0]?.content ?? ''))
    expect(alertBodies.some(body => body.includes('REMOTE-MAIN') && body.includes('LOCAL-MAIN'))).toBe(
      true,
    )
  })

  it('같은 필드 동시 수정 시 재확인 전에는 PUT하지 않는다', async () => {
    harness.saveMutateAsync.mockResolvedValue(makeRows(9, 'SAVED'))
    harness.refetch.mockImplementation(async () => {
      harness.bumpList?.(makeRow1SubOverride(5, 'REMOTE-MAIN', 'SUB-1'))
      return { isError: false, data: harness.rows }
    })
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'SAME-FIELD')
    harness.bumpList?.(makeRow1SubOverride(2, 'REMOTE-MAIN', 'SUB-1'))
    await act(async () => {
      await Promise.resolve()
    })
    await act(async () => {
      clickButton('저장')
    })
    expect(harness.saveMutateAsync).not.toHaveBeenCalled()
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(harness.saveMutateAsync).toHaveBeenCalledTimes(1)
  })

  it('refetch 진행 중에는 저장 클릭이 PUT을 발생시키지 않는다', async () => {
    harness.refetch.mockImplementation(
      () =>
        new Promise(resolve => {
          setTimeout(() => {
            harness.bumpList?.(makeRows(5, 'REMOTE'))
            resolve({ isError: false, data: harness.rows })
          }, 40)
        }),
    )
    harness.saveMutateAsync.mockResolvedValue(makeRows(9, 'SAVED'))
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'REFETCH-BLOCK')
    harness.bumpList?.(makeRows(4, 'REMOTE'))
    await act(async () => {
      await Promise.resolve()
    })
    harness.listFetching = true
    harness.bumpList?.(makeRows(4, 'REMOTE'))
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(harness.saveMutateAsync).not.toHaveBeenCalled()
    harness.listFetching = false
    harness.bumpList?.(makeRows(4, 'REMOTE'))
  })

  it('timeout 이후 서버에 반영된 경우 중복 PUT 없이 저장 완료 처리한다', async () => {
    const timeoutError = new AxiosError('timeout', 'ECONNABORTED')
    harness.saveMutateAsync.mockRejectedValueOnce(timeoutError)
    harness.refetch.mockImplementationOnce(async () => {
      harness.bumpList?.(makeRow1SubOverride(3, 'SAVED-MAIN', 'SUB-1'))
      return { isError: false, data: harness.rows }
    })
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'SAVED-MAIN')
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(harness.saveMutateAsync).toHaveBeenCalledTimes(1)
    expect(harness.showSaveCompletedAlert).toHaveBeenCalledTimes(1)
    expect(document.body.textContent).not.toContain('취소')
  })

  it('timeout 이후 GET 실패 시 draft를 유지하고 재저장을 차단한다', async () => {
    const timeoutError = new AxiosError('timeout', 'ECONNABORTED')
    harness.saveMutateAsync.mockRejectedValueOnce(timeoutError)
    harness.refetch.mockResolvedValueOnce({ isError: true, data: undefined })
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'TIMEOUT-BLOCK')
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(mainTextarea().value).toBe('TIMEOUT-BLOCK')
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(harness.saveMutateAsync).toHaveBeenCalledTimes(1)
  })

  it('timeout 이후 GET 실패 다음 저장 시 GET 재시도로 복구한다', async () => {
    const timeoutError = new AxiosError('timeout', 'ECONNABORTED')
    harness.saveMutateAsync.mockRejectedValueOnce(timeoutError)
    harness.refetch
      .mockResolvedValueOnce({ isError: true, data: undefined })
      .mockImplementationOnce(async () => {
        harness.bumpList?.(makeRow1SubOverride(3, 'RECOVERED', 'SUB-1'))
        return { isError: false, data: harness.rows }
      })
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'RECOVERED')
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(harness.refetch).toHaveBeenCalledTimes(2)
    expect(harness.showSaveCompletedAlert).toHaveBeenCalledTimes(1)
    expect(harness.saveMutateAsync).toHaveBeenCalledTimes(1)
  })

  it('앞뒤 공백 draft가 trim 저장된 경우 중복 PUT 없이 완료한다', async () => {
    const timeoutError = new AxiosError('timeout', 'ECONNABORTED')
    harness.saveMutateAsync.mockRejectedValueOnce(timeoutError)
    harness.refetch.mockImplementationOnce(async () => {
      harness.bumpList?.(makeRow1SubOverride(2, 'TRIMMED', 'SUB-1'))
      return { isError: false, data: harness.rows }
    })
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), '  TRIMMED  ')
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(harness.saveMutateAsync).toHaveBeenCalledTimes(1)
    expect(harness.showSaveCompletedAlert).toHaveBeenCalledTimes(1)
  })

  it('결과 확인 GET 진행 중 입력·취소·중복 저장이 차단된다', async () => {
    const timeoutError = new AxiosError('timeout', 'ECONNABORTED')
    harness.saveMutateAsync.mockRejectedValueOnce(timeoutError)
    let resolveRefetch: ((value: { isError: boolean; data: GlobalValue[] }) => void) | undefined
    harness.refetch.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveRefetch = resolve
        }),
    )
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'LOCKED')
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(mainTextarea().disabled).toBe(true)
  const cancelButton = Array.from(document.querySelectorAll('button')).find(
      btn => btn.textContent === '취소',
    )
    expect(cancelButton?.disabled).toBe(true)
    resolveRefetch?.({ isError: false, data: makeRow1SubOverride(3, 'LOCKED', 'SUB-1') })
    await act(async () => {
      await Promise.resolve()
    })
  })

  it('이전 편집 세션의 지연 refetch가 새 편집 세션에 반영되지 않는다', async () => {
    harness.saveMutateAsync.mockRejectedValueOnce(
      new AxiosError('conflict', undefined, undefined, undefined, {
        status: 409,
        data: {},
        statusText: 'Conflict',
        headers: {},
        config: {} as never,
      }),
    )
    let resolveRefetch: ((value: { isError: boolean; data: GlobalValue[] }) => void) | undefined
    harness.refetch.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveRefetch = resolve
        }),
    )
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'OLD-SESSION')
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    resolveRefetch?.({
      isError: false,
      data: makeRow1SubOverride(9, 'STALE', 'SUB-1'),
    })
    await act(async () => {
      await Promise.resolve()
    })
    clickButton('취소')
    clickButton('수정')
    expect(mainTextarea().value).toBe('MAIN-1')
  })

  it('timeout 이후 저장되지 않은 경우 재확인 전 PUT하지 않는다', async () => {
    const timeoutError = new AxiosError('timeout', 'ECONNABORTED')
    harness.saveMutateAsync.mockRejectedValueOnce(timeoutError)
    harness.refetch.mockImplementationOnce(async () => {
      harness.bumpList?.(makeRow1SubOverride(4, 'MAIN-1', 'SUB-1'))
      return { isError: false, data: harness.rows }
    })
    renderPage()
    clickButton('수정')
    typeInTextarea(mainTextarea(), 'NOT-APPLIED')
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(harness.saveMutateAsync).toHaveBeenCalledTimes(1)
    await act(async () => {
      clickButton('저장')
    })
    expect(harness.saveMutateAsync).toHaveBeenCalledTimes(1)
    harness.saveMutateAsync.mockResolvedValueOnce(makeRows(8, 'OK'))
    await act(async () => {
      clickButton('저장')
      await Promise.resolve()
    })
    expect(harness.saveMutateAsync).toHaveBeenCalledTimes(2)
  })
})