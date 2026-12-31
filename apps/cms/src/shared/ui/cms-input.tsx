/**
 * CMS 인풋 — 마크업·스타일 SSOT는 `@jakorea/admin-ui`.
 * 여기서는 글자 수 상한(maxLength) 보강만 더한다 (`use-max-length-guard.ts`).
 */

import { forwardRef, useCallback, useRef } from 'react'
import type { InputRef } from 'antd'
import { AdminInput, type AdminInputProps } from '@jakorea/admin-ui/input'
import { useMaxLengthGuard } from './use-max-length-guard'

export type CmsInputProps = AdminInputProps
export type { CmsControlSize as CmsInputSize } from './cms-control-size'

/** 브라우저 기본 `maxLength` 가 적용되고 커서 위치도 다룰 수 있는 입력 종류 */
const MAX_LENGTH_INPUT_TYPES = new Set(['text', 'search', 'url', 'tel', 'password'])

function inputElementOf(handle: InputRef | null) {
  return handle?.input
}

export const CmsInput = forwardRef<InputRef, CmsInputProps>(
  ({ count, maxLength, type, onChange, onCompositionStart, onCompositionEnd, ...rest }, ref) => {
    const inputRef = useRef<InputRef | null>(null)
    const setInputRef = useCallback(
      (node: InputRef | null) => {
        inputRef.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      },
      [ref]
    )
    const maxLengthGuard = useMaxLengthGuard({
      handleRef: inputRef,
      elementOf: inputElementOf,
      maxLength,
      count,
      enabled: type == null || MAX_LENGTH_INPUT_TYPES.has(type),
      onChange,
      onCompositionStart,
      onCompositionEnd,
    })

    return (
      <AdminInput ref={setInputRef} maxLength={maxLength} type={type} {...rest} {...maxLengthGuard} />
    )
  }
)

CmsInput.displayName = 'CmsInput'
