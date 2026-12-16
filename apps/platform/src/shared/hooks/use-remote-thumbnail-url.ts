import { useEffect, useState } from 'react'

export type RemoteThumbnailUrlOptions = {
  /**
   * 453×255 를 2026-11-10 임팩트 스토리 레거시 표식으로 볼지.
   * 기본 true — 기존 임팩트 스토리·홈·채용 호출부 유지.
   * 재능기부 인터뷰처럼 실제 썸네일이 이 크기일 수 있으면 false.
   */
  treatLegacyCardSizeAsPlaceholder?: boolean
  /**
   * 원격 이미지 onerror 를 없음으로 볼지.
   * 기본 false — 기존 호출부는 깨진 URL을 그대로 둔다.
   * 인터뷰는 true 로 두어 card-default.png 로 내린다. 기본 이미지는 훅으로 다시 검사하지 않는다.
   */
  treatLoadErrorAsMissing?: boolean
}

export type RemoteThumbnailImage = {
  onload: ((this: RemoteThumbnailImage) => void) | null
  onerror: ((this: RemoteThumbnailImage) => void) | null
  src: string
  naturalWidth: number
  naturalHeight: number
}

/**
 * 「썸네일 없음」 표식 이미지인지 — 원본 크기로 판별한다.
 * - 1×1: 현재 표식(투명 PNG). 모든 호출부에서 없음으로 본다.
 * - 453×255: 임팩트 스토리 레거시 표식. `treatLegacyCardSizeAsPlaceholder === false`이면 실제 이미지로 둔다.
 */
export function isNoThumbnailPlaceholderSize(
  width: number,
  height: number,
  options?: RemoteThumbnailUrlOptions,
): boolean {
  if (width <= 1 && height <= 1) return true
  if (options?.treatLegacyCardSizeAsPlaceholder === false) return false
  return width === 453 && height === 255
}

export function resolveRemoteThumbnailUrl(
  url: string | undefined,
  placeholderUrl: string | null,
): string | undefined {
  return url && url !== placeholderUrl ? url : undefined
}

/**
 * 이미지 로드 후 표식이면 placeholder를 알린다. URL이 바뀌면 이전 onload는 무시한다.
 */
export function observeRemoteThumbnailUrl(
  url: string | undefined,
  options: RemoteThumbnailUrlOptions | undefined,
  onPlaceholderUrl: (placeholderUrl: string | null) => void,
  createImage: () => RemoteThumbnailImage = () => new Image() as unknown as RemoteThumbnailImage,
): () => void {
  onPlaceholderUrl(null)
  if (!url) return () => {}

  let cancelled = false
  const image = createImage()
  image.onload = () => {
    if (cancelled) return
    if (isNoThumbnailPlaceholderSize(image.naturalWidth, image.naturalHeight, options)) {
      onPlaceholderUrl(url)
    }
  }
  image.onerror = () => {
    if (cancelled) return
    if (options?.treatLoadErrorAsMissing) onPlaceholderUrl(url)
  }
  image.src = url
  return () => {
    cancelled = true
  }
}

/**
 * 원격 썸네일 URL — 어드민이 서버 필수 검증 우회로 올린 「썸네일 없음」 표식(1×1 투명 PNG)이면 없음으로 본다.
 *
 * 공개 이미지 주소에는 원본 파일명이 없어 주소로는 구분할 수 없으므로, 이미지를 한 번 읽어 원본 크기로 판별한다.
 * 판별 전에는 URL을 그대로 돌려줘 실제 이미지는 깜빡임 없이 보이고, 표식이면 읽은 직후 `undefined`로 바뀐다.
 * 백엔드가 썸네일 없음을 null 로 내려주게 되면 이 훅은 그대로 둬도 동작에 영향이 없다.
 */
export function useRemoteThumbnailUrl(
  url: string | undefined,
  options?: RemoteThumbnailUrlOptions,
): string | undefined {
  const treatLegacyCardSizeAsPlaceholder = options?.treatLegacyCardSizeAsPlaceholder ?? true
  const treatLoadErrorAsMissing = options?.treatLoadErrorAsMissing ?? false
  const [placeholderUrl, setPlaceholderUrl] = useState<string | null>(null)

  useEffect(
    () =>
      observeRemoteThumbnailUrl(
        url,
        { treatLegacyCardSizeAsPlaceholder, treatLoadErrorAsMissing },
        setPlaceholderUrl,
      ),
    [treatLegacyCardSizeAsPlaceholder, treatLoadErrorAsMissing, url],
  )

  return resolveRemoteThumbnailUrl(url, placeholderUrl)
}
