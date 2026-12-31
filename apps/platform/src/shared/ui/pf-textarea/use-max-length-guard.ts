import { useRef } from 'react'
import { clipTextToMaxLength } from './clip-text-to-max-length'

type TextControl = HTMLInputElement | HTMLTextAreaElement

type UseMaxLengthGuardOptions = {
  maxLength: number | undefined
  /** 지금 화면에 들어 있는 값의 글자 수(이번 입력 전) */
  currentLength: number
  /** 브라우저 기본 `maxLength` 가 적용되지 않는 입력 종류면 false */
  enabled?: boolean
}

/** React 가 값 변화를 알아차리도록 원래 setter 로 값을 넣는다. */
function setValueForChangeEvent(element: TextControl, value: string) {
  const prototype =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(element, value)
}

function clipElement(element: TextControl, limit: number, notifyChange: boolean): boolean {
  if (element.value.length <= limit) return false
  // email 처럼 선택 영역을 지원하지 않는 입력은 커서 위치가 null 이다.
  const caret = element.selectionStart
  const clipped = clipTextToMaxLength(element.value, limit, caret)
  if (notifyChange) setValueForChangeEvent(element, clipped.value)
  else element.value = clipped.value
  if (caret !== null) element.setSelectionRange(clipped.caret, clipped.caret)
  if (notifyChange) element.dispatchEvent(new Event('input', { bubbles: true }))
  return true
}

/**
 * 브라우저 기본 `maxLength` 보강.
 *
 * 기본 제한은 한글 조합 중인 글자를 막지 않고, 조합이 끝난 뒤 잘라 주는지도 운영체제·입력기마다
 * 달라 상한을 넘긴 값이 남을 수 있다. 입력으로 값이 늘어 상한을 넘으면 넣은 글자를 덜어 낸다.
 *
 * 이미 상한보다 긴 값이 들어 있던 칸은(예전에 저장된 값 등) 더 늘어나지만 않게 하고 자르지 않는다.
 */
export function useMaxLengthGuard({
  maxLength,
  currentLength,
  enabled = true,
}: UseMaxLengthGuardOptions) {
  const isComposingRef = useRef(false)
  const lengthBeforeCompositionRef = useRef(0)
  const active = enabled && typeof maxLength === 'number' && maxLength >= 0

  return {
    /** onChange 처리 맨 앞에서 부른다. 조합 중에는 값을 바꾸면 조합이 끊기므로 건드리지 않는다. */
    clipOnChange(element: TextControl) {
      if (!active || isComposingRef.current) return
      clipElement(element, Math.max(maxLength, currentLength), false)
    },
    startComposition(element: TextControl) {
      isComposingRef.current = true
      lengthBeforeCompositionRef.current = element.value.length
    },
    /** 조합이 끝났을 때 상한을 넘었으면 맞추고, 바뀐 값을 onChange 로 다시 알린다. */
    endComposition(element: TextControl) {
      isComposingRef.current = false
      if (!active) return
      clipElement(element, Math.max(maxLength, lengthBeforeCompositionRef.current), true)
    },
  }
}
