/**
 * @vitest-environment jsdom
 */
import { createElement, useState } from 'react'
import type { ChangeEvent } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { CmsInput } from './cms-input'
import { CmsTextArea } from './cms-textarea'

afterEach(cleanup)

type Control = HTMLInputElement | HTMLTextAreaElement
type ControlProps = {
  maxLength?: number
  value?: string
  defaultValue?: string
  onChange?: (event: ChangeEvent<Control>) => void
}

const control = () => screen.getByRole('textbox') as Control

/** jsdom 은 maxLength 를 강제하지 않으므로, 기본 제한이 뚫린 브라우저처럼 값이 그대로 들어온다. */
function typeInto(value: string, caret = value.length) {
  fireEvent.change(control(), { target: { value, selectionStart: caret, selectionEnd: caret } })
}

describe.each([
  { name: 'CmsTextArea', component: CmsTextArea as React.ComponentType<ControlProps> },
  { name: 'CmsInput', component: CmsInput as React.ComponentType<ControlProps> },
])('$name maxLength', ({ component }) => {
  it('값을 직접 들고 있지 않을 때 상한을 넘긴 값은 상한까지만 남긴다', () => {
    const onChange = vi.fn()
    render(createElement(component, { maxLength: 5, onChange }))

    typeInto('123456')

    expect(control()).toHaveValue('12345')
    expect(onChange.mock.lastCall?.[0].target.value).toBe('12345')
  })

  it('몇 글자 지운 뒤 다시 넣어도 상한을 넘지 않는다', () => {
    const seen: string[] = []
    function Harness() {
      const [value, setValue] = useState('')
      return createElement(component, {
        maxLength: 5,
        value,
        onChange: event => {
          seen.push(event.target.value)
          setValue(event.target.value)
        },
      })
    }
    render(createElement(Harness))

    typeInto('12345')
    typeInto('123')
    typeInto('123가나다')

    expect(seen.at(-1)).toBe('123가나')
    expect(control()).toHaveValue('123가나')
  })

  it('조합 중에는 건드리지 않고 조합이 끝나면 상한에 맞춘다', () => {
    const onChange = vi.fn()
    render(createElement(component, { maxLength: 5, onChange }))

    typeInto('12345')
    fireEvent.compositionStart(control())
    typeInto('12345가')
    expect(control()).toHaveValue('12345가')

    fireEvent.compositionEnd(control())
    expect(control()).toHaveValue('12345')
    expect(onChange.mock.lastCall?.[0].target.value).toBe('12345')
  })

  it('가운데에서 조합한 글자가 넘치면 그 글자를 덜어 내고 뒤쪽 글과 커서를 지킨다', () => {
    render(createElement(component, { maxLength: 5 }))

    typeInto('12345')
    fireEvent.compositionStart(control())
    typeInto('12가345', 3)
    fireEvent.compositionEnd(control())

    expect(control()).toHaveValue('12345')
    expect(control().selectionStart).toBe(2)
  })

  it('이미 상한보다 긴 값은 지울 때 자르지 않고, 더 늘어나지만 않게 한다', () => {
    function Harness() {
      const [value, setValue] = useState('1234567')
      return createElement(component, {
        maxLength: 5,
        value,
        onChange: event => setValue(event.target.value),
      })
    }
    render(createElement(Harness))

    typeInto('123456', 6)
    expect(control()).toHaveValue('123456')

    typeInto('123가456', 4)
    expect(control()).toHaveValue('123456')

    fireEvent.compositionStart(control())
    typeInto('123456나')
    fireEvent.compositionEnd(control())
    expect(control()).toHaveValue('123456')
  })

  it('밖에서 값이 상한보다 길게 바뀐 뒤에도 지울 때 자르지 않는다', () => {
    const { rerender } = render(createElement(component, { maxLength: 5, value: '123' }))
    rerender(createElement(component, { maxLength: 5, value: '12345678' }))
    const onChange = vi.fn()
    rerender(createElement(component, { maxLength: 5, value: '12345678', onChange }))

    typeInto('1234567', 7)

    expect(onChange.mock.lastCall?.[0].target.value).toBe('1234567')
  })

  it('상한 안의 값은 그대로 둔다', () => {
    const onChange = vi.fn()
    render(createElement(component, { maxLength: 5, onChange }))

    typeInto('1234')

    expect(control()).toHaveValue('1234')
    expect(onChange.mock.lastCall?.[0].target.value).toBe('1234')
  })

  it('상한이 없으면 길이를 건드리지 않는다', () => {
    render(createElement(component, {}))

    typeInto('1234567890')

    expect(control()).toHaveValue('1234567890')
  })
})

describe('CmsInput maxLength — 입력 종류·지우기', () => {
  it('커서 위치를 다룰 수 없는 email 입력은 기본 제한에만 맡긴다', () => {
    const onChange = vi.fn()
    render(createElement(CmsInput, { type: 'email', maxLength: 5, onChange }))

    fireEvent.change(control(), { target: { value: 'a@b.co' } })

    expect(onChange.mock.lastCall?.[0].target.value).toBe('a@b.co')
  })

  it('지우기 버튼으로 비운 뒤 다시 넣어도 상한을 넘지 않는다', () => {
    function Harness() {
      const [value, setValue] = useState('1234567')
      return createElement(CmsInput, {
        maxLength: 5,
        value,
        onChange: event => setValue(event.target.value),
      })
    }
    const { container } = render(createElement(Harness))

    fireEvent.click(container.querySelector('.cms-input__clear') as HTMLElement)
    expect(control()).toHaveValue('')

    typeInto('123456')
    expect(control()).toHaveValue('12345')
  })
})
