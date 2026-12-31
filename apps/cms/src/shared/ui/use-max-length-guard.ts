import { useEffect, useMemo, useRef } from 'react'
import type { ChangeEvent, CompositionEvent, RefObject } from 'react'
import type { InputProps } from 'antd'
import { clipTextToMaxLength } from '@/shared/lib/clip-text-to-max-length'

type TextControl = HTMLInputElement | HTMLTextAreaElement
type CountConfig = InputProps['count']

type UseMaxLengthGuardOptions<Handle, Element extends TextControl> = {
  /** antd Input·TextArea 에 건 ref */
  handleRef: RefObject<Handle | null>
  /** ref 에서 실제 입력 칸을 꺼낸다. 렌더마다 바뀌지 않는 함수를 넘긴다. */
  elementOf: (handle: Handle | null) => Element | null | undefined
  maxLength: number | undefined
  /** 호출부가 직접 넘긴 `count` 가 있으면 그대로 쓴다. */
  count: CountConfig
  /** 브라우저 기본 `maxLength` 가 적용되지 않거나 커서 위치를 다룰 수 없는 입력 종류면 false */
  enabled?: boolean
  onChange?: (event: ChangeEvent<Element>) => void
  onCompositionStart?: (event: CompositionEvent<Element>) => void
  onCompositionEnd?: (event: CompositionEvent<Element>) => void
}

/** antd Input·TextArea 에 그대로 펼쳐 넣는 props */
type MaxLengthGuardProps<Element extends TextControl> = {
  count: CountConfig
  onChange: (event: ChangeEvent<Element>) => void
  onCompositionStart: (event: CompositionEvent<Element>) => void
  onCompositionEnd: (event: CompositionEvent<Element>) => void
}

/** 상한을 넘긴 값을 맞추고, 넣은 글자를 덜어 낸 자리에 커서가 남도록 입력 칸에 바로 반영한다. */
function clipControlValue(
  element: TextControl | null | undefined,
  value: string,
  limit: number
): string {
  const clipped = clipTextToMaxLength(value, limit, element ? element.selectionStart : null)
  if (element && element.value === value) {
    element.value = clipped.value
    element.setSelectionRange(clipped.caret, clipped.caret)
  }
  return clipped.value
}

/**
 * 브라우저 기본 `maxLength` 보강 (antd Input·TextArea 용).
 *
 * 기본 제한은 한글 조합 중인 글자를 막지 않고, 조합이 끝난 뒤 잘라 주는지도 운영체제·입력기마다
 * 달라 상한을 넘긴 값이 남을 수 있다. antd 의 초과 처리(조합 중 제외, 조합 종료 때 재확인)에 연결해
 * 입력으로 값이 늘어 상한을 넘으면 넣은 글자를 덜어 낸다. 글자 수 표시는 켜지 않는다.
 *
 * 이미 상한보다 긴 값이 들어 있던 칸은(예전에 저장된 값 등) 더 늘어나지만 않게 하고 자르지 않는다.
 */
export function useMaxLengthGuard<Handle, Element extends TextControl>({
  handleRef,
  elementOf,
  maxLength,
  count,
  enabled = true,
  onChange,
  onCompositionStart,
  onCompositionEnd,
}: UseMaxLengthGuardOptions<Handle, Element>): MaxLengthGuardProps<Element> {
  /** 이번 입력 전, 조합 중이면 조합 시작 전 글자 수 */
  const settledLengthRef = useRef(0)
  const isComposingRef = useRef(false)

  // 값이 밖에서 바뀐 경우(조회 결과 반영, 초기화 등)를 따라간다.
  useEffect(() => {
    if (isComposingRef.current) return
    const element = elementOf(handleRef.current)
    if (element) settledLengthRef.current = element.value.length
  })

  const guardedCount = useMemo<CountConfig>(() => {
    if (count != null) return count
    if (!enabled || typeof maxLength !== 'number' || maxLength <= 0) return undefined
    return {
      max: maxLength,
      exceedFormatter: (value, { max }) =>
        clipControlValue(
          elementOf(handleRef.current),
          value,
          Math.max(max, settledLengthRef.current)
        ),
    }
  }, [count, elementOf, enabled, handleRef, maxLength])

  return {
    count: guardedCount,
    onChange: (event: ChangeEvent<Element>) => {
      if (!isComposingRef.current) settledLengthRef.current = event.target.value.length
      onChange?.(event)
    },
    onCompositionStart: (event: CompositionEvent<Element>) => {
      isComposingRef.current = true
      settledLengthRef.current = event.currentTarget.value.length
      onCompositionStart?.(event)
    },
    // antd 가 조합 종료 때 초과분을 먼저 맞춘 뒤 이 핸들러를 부른다.
    onCompositionEnd: (event: CompositionEvent<Element>) => {
      isComposingRef.current = false
      settledLengthRef.current = event.currentTarget.value.length
      onCompositionEnd?.(event)
    },
  }
}
