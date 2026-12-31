// @vitest-environment jsdom
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clipTextToMaxLength } from '../src/shared/ui/pf-textarea/clip-text-to-max-length'
import { PFTextInput } from '../src/shared/ui/pf-text-input/pf-text-input'
import { PFTextarea } from '../src/shared/ui/pf-textarea/pf-textarea'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('clipTextToMaxLength', () => {
  it('상한 이하면 그대로 둔다', () => {
    expect(clipTextToMaxLength('12345', 5, 5)).toEqual({ value: '12345', caret: 5 })
  })

  it('끝에 넣은 글자가 넘치면 끝에서 덜어 낸다', () => {
    expect(clipTextToMaxLength('12345가', 5, 6)).toEqual({ value: '12345', caret: 5 })
  })

  it('가운데에 넣은 글자가 넘치면 넣은 글자를 덜어 내고 뒤쪽 글은 지킨다', () => {
    // '12' 뒤에 '가나' 를 넣어 2자 초과
    expect(clipTextToMaxLength('12가나345', 5, 4)).toEqual({ value: '12345', caret: 2 })
  })

  it('커서 위치를 모르면 끝에서 자른다', () => {
    expect(clipTextToMaxLength('1234567', 5, null)).toEqual({ value: '12345', caret: 5 })
  })

  it('커서 앞 글자만으로 모자라면 나머지를 끝에서 덜어 낸다', () => {
    expect(clipTextToMaxLength('가1234567', 5, 1)).toEqual({ value: '12345', caret: 0 })
  })

  it('이모지처럼 두 칸을 쓰는 글자를 반으로 자르지 않는다', () => {
    expect(clipTextToMaxLength('1234😀', 5, 6)).toEqual({ value: '1234', caret: 4 })
  })
})

type Control = HTMLInputElement | HTMLTextAreaElement

/** jsdom 은 maxLength 를 강제하지 않으므로, 기본 제한이 뚫린 브라우저처럼 값을 그대로 넣는다. */
function typeInto(element: Control, value: string, caret: number | null = value.length) {
  const prototype =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')!.set!
  act(() => {
    setter.call(element, value)
    if (caret !== null) element.setSelectionRange(caret, caret)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function composition(element: Control, type: 'compositionstart' | 'compositionend') {
  act(() => {
    element.dispatchEvent(new CompositionEvent(type, { bubbles: true }))
  })
}

describe.each([
  { name: 'PFTextarea', selector: 'textarea' },
  { name: 'PFTextInput', selector: 'input' },
])('$name maxLength', ({ name, selector }) => {
  let host: HTMLDivElement
  let root: Root
  const onValueChange = vi.fn<(value: string) => void>()

  function Harness({ initial }: { initial: string }) {
    const [value, setValue] = useState(initial)
    const props = {
      'aria-label': '자유 작성',
      maxLength: 5,
      value,
      onValueChange: (next: string) => {
        onValueChange(next)
        setValue(next)
      },
    }
    return name === 'PFTextarea' ? <PFTextarea {...props} /> : <PFTextInput {...props} />
  }

  const control = () => host.querySelector(selector) as Control

  function mount(initial = '') {
    act(() => root.render(<Harness initial={initial} />))
  }

  beforeEach(() => {
    onValueChange.mockClear()
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  it('상한을 넘긴 값이 들어오면 상한까지만 남긴다', () => {
    mount()
    typeInto(control(), '123456')
    expect(onValueChange).toHaveBeenLastCalledWith('12345')
    expect(control().value).toBe('12345')
  })

  it('몇 글자 지운 뒤 다시 넣어도 상한을 넘지 않는다', () => {
    mount()
    typeInto(control(), '12345')
    typeInto(control(), '123')
    typeInto(control(), '123가나다')
    expect(onValueChange).toHaveBeenLastCalledWith('123가나')
    expect(control().value).toBe('123가나')
  })

  it('조합 중에는 건드리지 않고 조합이 끝나면 상한에 맞춘다', () => {
    mount()
    typeInto(control(), '12345')
    composition(control(), 'compositionstart')
    typeInto(control(), '12345가')
    expect(control().value).toBe('12345가')

    composition(control(), 'compositionend')
    expect(onValueChange).toHaveBeenLastCalledWith('12345')
    expect(control().value).toBe('12345')
  })

  it('가운데에서 조합한 글자가 넘치면 그 글자를 덜어 내고 커서를 제자리에 둔다', () => {
    mount()
    typeInto(control(), '12345')
    composition(control(), 'compositionstart')
    typeInto(control(), '12가345', 3)
    composition(control(), 'compositionend')

    expect(control().value).toBe('12345')
    expect(control().selectionStart).toBe(2)
  })

  it('조합이 상한 안에서 끝나면 값을 다시 알리지 않는다', () => {
    mount()
    typeInto(control(), '123')
    composition(control(), 'compositionstart')
    typeInto(control(), '123가')
    const calls = onValueChange.mock.calls.length
    composition(control(), 'compositionend')

    expect(onValueChange).toHaveBeenCalledTimes(calls)
    expect(control().value).toBe('123가')
  })

  it('이미 상한보다 긴 값은 지울 때 자르지 않고, 더 늘어나지만 않게 한다', () => {
    mount('1234567')

    typeInto(control(), '123456', 6)
    expect(control().value).toBe('123456')

    typeInto(control(), '123가456', 4)
    expect(control().value).toBe('123456')

    composition(control(), 'compositionstart')
    typeInto(control(), '123456나')
    composition(control(), 'compositionend')
    expect(control().value).toBe('123456')
  })
})

describe('PFTextInput maxLength — 입력 종류', () => {
  let host: HTMLDivElement
  let root: Root

  beforeEach(() => {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  const input = () => host.querySelector('input') as HTMLInputElement

  it('조합이 끝나 자른 값을 onChange 로도 알린다', () => {
    const seen: string[] = []
    function Harness() {
      const [value, setValue] = useState('')
      return (
        <PFTextInput
          maxLength={5}
          value={value}
          onChange={event => {
            seen.push(event.target.value)
            setValue(event.target.value)
          }}
        />
      )
    }
    act(() => root.render(<Harness />))

    typeInto(input(), '12345')
    composition(input(), 'compositionstart')
    typeInto(input(), '12345가')
    composition(input(), 'compositionend')

    expect(seen.at(-1)).toBe('12345')
    expect(input().value).toBe('12345')
  })

  it('커서 위치를 알 수 없는 email 입력은 끝에서 자른다', () => {
    const onValueChange = vi.fn<(value: string) => void>()
    act(() =>
      root.render(<PFTextInput type="email" maxLength={5} onValueChange={onValueChange} />)
    )

    typeInto(input(), 'a@b.co', null)

    expect(onValueChange).toHaveBeenLastCalledWith('a@b.c')
    expect(input().value).toBe('a@b.c')
  })

  it('기본 maxLength 가 적용되지 않는 입력 종류는 건드리지 않는다', () => {
    const onValueChange = vi.fn<(value: string) => void>()
    act(() =>
      root.render(<PFTextInput type="number" maxLength={3} onValueChange={onValueChange} />)
    )

    typeInto(input(), '12345', null)

    expect(onValueChange).toHaveBeenLastCalledWith('12345')
  })
})
