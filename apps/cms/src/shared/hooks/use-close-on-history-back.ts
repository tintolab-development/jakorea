import { createContext, useContext, useEffect, useRef } from 'react'
import { readHistoryIdx, recordHistoryEntry } from '@/shared/lib/history-ancestor-navigation'

/**
 * URL과 연결되지 않은 모달(등록 팝업·동의서 작성 등)을 브라우저 뒤로가기로 닫는다.
 *
 * - 열릴 때 같은 주소의 history 엔트리를 1칸 추가하고, `history.state.usr`에 모달 토큰 스택을 남긴다.
 * - 뒤로가기로 그 엔트리를 벗어나면(토큰이 스택에서 사라지면) `onClose`를 호출한다 — X와 같은 닫기.
 * - X·완료·저장 등 다른 이유로 닫히면 추가한 엔트리를 `history.back()`으로 걷어 낸다.
 *   남겨 두면 다음 뒤로가기가 화면 변화 없이 한 번 헛돈다.
 * - 중첩 모달(등록 팝업 위 동의서)은 토큰 스택으로 구분해 가장 위 모달만 닫힌다.
 *
 * `onClose`는 실제로 모달을 닫아야 한다(닫기 확인 팝업으로 취소될 수 있는 모달에는 쓰지 않는다).
 */

const MODAL_STACK_STATE_KEY = '__cmsModalBackStack'

type HistoryStateLike = {
  usr?: unknown
  idx?: unknown
  [key: string]: unknown
}

function readHistoryState(): HistoryStateLike | null {
  const state: unknown = window.history.state
  return state && typeof state === 'object' ? (state as HistoryStateLike) : null
}

function readUserState(state: HistoryStateLike | null): Record<string, unknown> {
  const usr = state?.usr
  return usr && typeof usr === 'object' ? (usr as Record<string, unknown>) : {}
}

/** 현재 엔트리에 기록된 모달 토큰 스택 */
export function readModalBackStack(): string[] {
  const stack = readUserState(readHistoryState())[MODAL_STACK_STATE_KEY]
  return Array.isArray(stack) ? stack.filter((item): item is string => typeof item === 'string') : []
}

function pushModalEntry(token: string): void {
  const state = readHistoryState()
  const idx = readHistoryIdx(state)
  const nextIdx = idx == null ? undefined : idx + 1
  window.history.pushState(
    {
      ...(state ?? {}),
      ...(nextIdx == null ? {} : { idx: nextIdx }),
      usr: { ...readUserState(state), [MODAL_STACK_STATE_KEY]: [...readModalBackStack(), token] },
    },
    ''
  )
  // 라우터를 거치지 않은 push라 직접 기록 — 브레드크럼·상세 닫기의 지나온 엔트리 탐색이 끊기지 않게
  if (nextIdx != null) {
    recordHistoryEntry(nextIdx, window.location.pathname, window.location.search)
  }
}

let tokenSeq = 0
function createToken(): string {
  tokenSeq += 1
  return `modal-${Date.now().toString(36)}-${tokenSeq}`
}

export function useCloseOnHistoryBack(open: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose)
  const tokenRef = useRef<string | null>(null)
  const pendingReleaseRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open) return

    // StrictMode 재실행·즉시 재오픈: 아직 걷어 내지 않은 엔트리를 그대로 쓴다
    if (pendingReleaseRef.current != null) {
      clearTimeout(pendingReleaseRef.current)
      pendingReleaseRef.current = null
    }

    let token = tokenRef.current
    if (token == null || !readModalBackStack().includes(token)) {
      token = createToken()
      pushModalEntry(token)
      tokenRef.current = token
    }
    const ownToken = token

    const handlePopState = () => {
      if (readModalBackStack().includes(ownToken)) return
      tokenRef.current = null
      onCloseRef.current()
    }
    window.addEventListener('popstate', handlePopState)

    return () => {
      window.removeEventListener('popstate', handlePopState)
      if (tokenRef.current !== ownToken) return
      pendingReleaseRef.current = setTimeout(() => {
        pendingReleaseRef.current = null
        if (tokenRef.current !== ownToken) return
        tokenRef.current = null
        const stack = readModalBackStack()
        // 다른 화면으로 이동했거나 엔트리가 이미 바뀌었으면 건드리지 않는다
        if (stack[stack.length - 1] === ownToken) {
          window.history.back()
        }
      }, 0)
    }
  }, [open])
}

const CloseOnHistoryBackScopeContext = createContext(false)

/**
 * 하위 공용 팝업(주소·학교·대학 검색 등)도 뒤로가기로 닫히게 하는 범위.
 * 공용 팝업은 프로그램 등록·후원사 화면 등에서도 쓰므로 기본은 꺼 두고, 켠 화면 안에서만 동작한다.
 */
export const CloseOnHistoryBackScope = CloseOnHistoryBackScopeContext.Provider

/** `CloseOnHistoryBackScope` 안에서 열렸을 때만 뒤로가기로 닫는다 */
export function useCloseOnHistoryBackInScope(open: boolean, onClose: () => void): void {
  const enabled = useContext(CloseOnHistoryBackScopeContext)
  useCloseOnHistoryBack(enabled && open, onClose)
}
