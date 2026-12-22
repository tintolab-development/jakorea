/** @vitest-environment jsdom */
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { StrictMode, useEffect, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { RouterProvider, createBrowserRouter } from 'react-router-dom'
import {
  CloseOnHistoryBackScope,
  readModalBackStack,
  useCloseOnHistoryBack,
  useCloseOnHistoryBackInScope,
} from './use-close-on-history-back'

type Api = {
  openOuter: () => void
  closeOuter: () => void
  openInner: () => void
  closeInner: () => void
  state: () => { outer: boolean; inner: boolean }
}

function setup({ strict = false }: { strict?: boolean } = {}) {
  const apiRef: { current: Api | null } = { current: null }

  function Harness() {
    const [outer, setOuter] = useState(false)
    const [inner, setInner] = useState(false)
    useCloseOnHistoryBack(outer, () => setOuter(false))
    useCloseOnHistoryBack(outer && inner, () => setInner(false))
    useEffect(() => {
      apiRef.current = {
        openOuter: () => setOuter(true),
        closeOuter: () => setOuter(false),
        openInner: () => setInner(true),
        closeInner: () => setInner(false),
        state: () => ({ outer, inner }),
      }
    })
    return null
  }

  render(strict ? <StrictMode><Harness /></StrictMode> : <Harness />)
  return () => apiRef.current!
}

async function goBack() {
  await act(async () => {
    window.history.back()
    await new Promise(resolve => setTimeout(resolve, 20))
  })
}

async function flushRelease() {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 20))
  })
}

describe('useCloseOnHistoryBack', () => {
  let baseLength = 0

  beforeEach(() => {
    window.history.replaceState({ usr: null, key: 'base', idx: 0 }, '', '/users?tab=all')
    baseLength = window.history.length
  })

  afterEach(() => {
    cleanup()
  })

  it('열면 같은 주소로 엔트리 1칸을 추가하고, 뒤로가기는 모달만 닫는다', async () => {
    const api = setup()
    act(() => api().openOuter())
    expect(window.history.length).toBe(baseLength + 1)
    expect(window.location.search).toBe('?tab=all')
    expect(readModalBackStack()).toHaveLength(1)

    await goBack()
    expect(api().state().outer).toBe(false)
    expect(window.location.search).toBe('?tab=all')
    expect(readModalBackStack()).toHaveLength(0)
  })

  it('중첩 모달은 뒤로가기마다 가장 위 모달부터 닫힌다', async () => {
    const api = setup()
    act(() => api().openOuter())
    act(() => api().openInner())
    expect(readModalBackStack()).toHaveLength(2)

    await goBack()
    expect(api().state()).toEqual({ outer: true, inner: false })
    expect(readModalBackStack()).toHaveLength(1)

    await goBack()
    expect(api().state()).toEqual({ outer: false, inner: false })
    expect(readModalBackStack()).toHaveLength(0)
  })

  it('X로 닫으면 추가한 엔트리를 걷어 내 다음 뒤로가기가 헛돌지 않는다', async () => {
    const api = setup()
    act(() => api().openOuter())
    act(() => api().openInner())

    act(() => api().closeInner())
    await flushRelease()
    await waitFor(() => expect(readModalBackStack()).toHaveLength(1))
    expect(api().state()).toEqual({ outer: true, inner: false })

    act(() => api().closeOuter())
    await flushRelease()
    await waitFor(() => expect(readModalBackStack()).toHaveLength(0))
  })

  it('StrictMode 이중 실행에서도 엔트리를 한 번만 추가한다', async () => {
    const api = setup({ strict: true })
    act(() => api().openOuter())
    await flushRelease()
    expect(readModalBackStack()).toHaveLength(1)

    await goBack()
    expect(api().state().outer).toBe(false)
    expect(readModalBackStack()).toHaveLength(0)
  })

  it('라우터 화면 위에서 뒤로가기는 모달만 닫고 화면·주소는 그대로 둔다', async () => {
    const apiRef: { current: Api | null } = { current: null }
    function Page() {
      const [outer, setOuter] = useState(false)
      useCloseOnHistoryBack(outer, () => setOuter(false))
      useEffect(() => {
        apiRef.current = {
          openOuter: () => setOuter(true),
          closeOuter: () => setOuter(false),
          openInner: () => undefined,
          closeInner: () => undefined,
          state: () => ({ outer, inner: false }),
        }
      })
      return null
    }
    const router = createBrowserRouter([{ path: '/users', element: <Page /> }])
    render(<RouterProvider router={router} />)
    act(() => apiRef.current!.openOuter())

    await goBack()
    expect(apiRef.current!.state().outer).toBe(false)
    expect(router.state.location.pathname).toBe('/users')
    expect(router.state.location.search).toBe('?tab=all')

    act(() => apiRef.current!.openOuter())
    act(() => apiRef.current!.closeOuter())
    await flushRelease()
    await waitFor(() => expect(readModalBackStack()).toHaveLength(0))
    expect(router.state.location.pathname).toBe('/users')
    router.dispose()
  })

  it('범위 안 공용 팝업만 뒤로가기로 닫히고, 범위 밖에서는 기록을 남기지 않는다', async () => {
    const popupRef: { current: { open: () => void; isOpen: () => boolean } | null } = { current: null }
    function Popup() {
      const [open, setOpen] = useState(false)
      useCloseOnHistoryBackInScope(open, () => setOpen(false))
      useEffect(() => {
        popupRef.current = { open: () => setOpen(true), isOpen: () => open }
      })
      return null
    }

    const outside = render(<Popup />)
    act(() => popupRef.current!.open())
    expect(window.history.length).toBe(baseLength)
    expect(readModalBackStack()).toHaveLength(0)
    outside.unmount()

    render(
      <CloseOnHistoryBackScope value>
        <Popup />
      </CloseOnHistoryBackScope>
    )
    act(() => popupRef.current!.open())
    expect(readModalBackStack()).toHaveLength(1)
    await goBack()
    expect(popupRef.current!.isOpen()).toBe(false)
    expect(readModalBackStack()).toHaveLength(0)
  })
})
