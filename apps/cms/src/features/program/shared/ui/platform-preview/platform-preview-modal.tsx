/**
 * Platform 실제 화면 미리보기 — CMS 빌드에 포함된 `/platform-preview/` 번들을 iframe으로 띄운다.
 */

import { ModalCloseIcon } from '@/shared/ui/icons'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  PLATFORM_PROGRAM_PREVIEW_PATH,
  PLATFORM_PROGRAM_PREVIEW_READY_MESSAGE_TYPE,
  type PlatformProgramApplicationPreviewMessage,
  type PlatformProgramPreviewMessage,
} from '@jakorea/domain/portal/program-detail'
import { TealHeaderModal } from '@/shared/ui/teal-header-modal'
import { CmsButton } from '@/shared/ui/cms-button'
import '@/features/template/ui/modal/template-preview-modal.css'
import './platform-preview-modal.css'

/** 시안(9706:155192): Platform 1920px 화면을 최대 1404px 폭으로 줄여 보인다 */
const PREVIEW_VIEWPORT_WIDTH = 1920
const PREVIEW_DISPLAY_MAX_WIDTH = 1404
/** 내용 높이를 재기 전 첫 화면 높이 */
const PREVIEW_INITIAL_VIEWPORT_HEIGHT = 1080
/** 높이 측정이 어긋나 무한히 커지는 경우를 막는 상한 */
const PREVIEW_MAX_CONTENT_HEIGHT = 30000

const READY_TIMEOUT_MS = 8000

/** 프로그램 상세·등록 풀페이지 모달(1100) 위 */
const PLATFORM_PREVIEW_MODAL_Z_INDEX = 1500

type LoadState = 'loading' | 'ready' | 'failed'

export type PlatformPreviewModalProps = {
  open: boolean
  onClose: () => void
  title: string
  /** null이면 준비 중(포스터 로드 등) — iframe은 띄우되 전송을 미룬다 */
  /** 상세(모집) 또는 신청 화면 메시지 */
  message: PlatformProgramPreviewMessage | PlatformProgramApplicationPreviewMessage | null
  zIndex?: number
}

/** 모달 본문은 portal로 늦게 마운트되므로 callback ref로 노드가 붙는 시점에 측정한다. */
function useElementSize<T extends HTMLElement>() {
  const [node, setNode] = useState<T | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    if (!node) {
      setSize({ width: 0, height: 0 })
      return
    }
    const update = () => setSize({ width: node.clientWidth, height: node.clientHeight })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [node])
  return [setNode, size] as const
}

export function PlatformPreviewModal({
  open,
  onClose,
  title,
  message,
  zIndex = PLATFORM_PREVIEW_MODAL_Z_INDEX,
}: PlatformPreviewModalProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [stageRef, stageSize] = useElementSize<HTMLDivElement>()
  /** 시안처럼 페이지 전체를 보이도록 iframe 높이를 Platform 내용 높이에 맞춘다(본문이 스크롤). */
  const [contentHeight, setContentHeight] = useState(PREVIEW_INITIAL_VIEWPORT_HEIGHT)

  const displayWidth = Math.min(PREVIEW_DISPLAY_MAX_WIDTH, stageSize.width)
  const scale = displayWidth > 0 ? displayWidth / PREVIEW_VIEWPORT_WIDTH : 1

  const postPreview = useCallback(() => {
    const target = iframeRef.current?.contentWindow
    if (!target || !message) return
    target.postMessage(message, window.location.origin)
  }, [message])

  useEffect(() => {
    if (!open) return
    setLoadState('loading')
    setContentHeight(PREVIEW_INITIAL_VIEWPORT_HEIGHT)
  }, [open])

  useEffect(() => {
    if (!open || loadState !== 'ready') return
    const doc = iframeRef.current?.contentDocument
    const root = doc?.getElementById('root')
    if (!root) return
    // 문서 스크롤 높이(scrollHeight)는 화면 밖 팝업·변형된 요소까지 포함하고, 그 위치가 iframe 높이를 따라가면
    // 키울수록 다시 늘어난다. 흐름 안의 페이지 내용(#root) 높이만 잰다.
    // (#root·레이아웃의 화면 높이 기준 최소 높이는 Platform 미리보기 번들에서 꺼 둔다 — apps/platform/src/preview/preview.css)
    const measure = () => {
      const next = Math.min(
        PREVIEW_MAX_CONTENT_HEIGHT,
        Math.max(PREVIEW_INITIAL_VIEWPORT_HEIGHT, Math.ceil(root.getBoundingClientRect().height))
      )
      setContentHeight(prev => (Math.abs(prev - next) > 1 ? next : prev))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    return () => observer.disconnect()
  }, [open, loadState])

  useEffect(() => {
    if (!open) return
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      if (event.source !== iframeRef.current?.contentWindow) return
      const data = event.data as { type?: unknown } | null
      if (data?.type !== PLATFORM_PROGRAM_PREVIEW_READY_MESSAGE_TYPE) return
      setLoadState('ready')
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [open])

  useEffect(() => {
    if (!open || loadState !== 'loading') return
    const timer = window.setTimeout(() => setLoadState('failed'), READY_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [open, loadState])

  useEffect(() => {
    if (loadState === 'ready') postPreview()
  }, [loadState, postPreview])

  return (
    <TealHeaderModal
      open={open}
      onCancel={onClose}
      title=""
      size="full"
      hideHeader
      className="template-preview-modal teal-header-modal--full platform-preview-modal"
      zIndex={zIndex}
    >
      <div className="template-preview-modal__shell">
        <header className="template-preview-modal__title-row">
          <div className="template-preview-modal__title-left">
            <span className="template-preview-modal__title-text">{title}</span>
          </div>
          <button
            type="button"
            className="template-preview-modal__title-close"
            onClick={onClose}
            aria-label="닫기"
          >
            <ModalCloseIcon tone="white" />
          </button>
        </header>

        <div className="template-preview-modal__body platform-preview-modal__body">
          <div className="template-preview-modal__notice-wrap">
            <div className="template-preview-modal__notice">
              <span className="template-preview-modal__notice-text">
                현재 화면은 미리보기 화면입니다.
              </span>
              <div className="template-preview-modal__notice-actions">
                <CmsButton
                  type="button"
                  variant="secondary"
                  size="large" className="template-preview-modal__notice-close-btn"
                  onClick={onClose} >
                  미리보기 닫기
                </CmsButton>
              </div>
            </div>
          </div>

          <div ref={stageRef} className="platform-preview-modal__stage">
            {loadState === 'failed' ? (
              <div className="platform-preview-modal__failed" role="alert">
                미리보기를 불러올 수 없습니다
              </div>
            ) : (
              <div
                className="platform-preview-modal__frame-box"
                style={{ width: displayWidth, height: contentHeight * scale }}
              >
                {open && displayWidth > 0 ? (
                  <iframe
                    ref={iframeRef}
                    title={title}
                    src={PLATFORM_PROGRAM_PREVIEW_PATH}
                    className="platform-preview-modal__frame"
                    style={{
                      width: PREVIEW_VIEWPORT_WIDTH,
                      height: contentHeight,
                      transform: `scale(${scale})`,
                    }}
                    onError={() => setLoadState('failed')}
                  />
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </TealHeaderModal>
  )
}
