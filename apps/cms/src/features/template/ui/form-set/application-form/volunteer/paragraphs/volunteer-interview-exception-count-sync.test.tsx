// @vitest-environment jsdom
import { useState } from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it } from 'vitest'
import { ujatVolunteerRecruitInterviewNamespace } from '@/features/program/ujat/lib/ujat-recruit-volunteer-half-overlay'
import { setRecruitTypedInterviewRecordBridge } from '@/features/program/shared/lib/recruit-typed-interview-record-bridge'
import { resetGeneralRecruitOverlayStoreForTests } from '@/features/template/ui/form-set/recruit-form/shared/general-recruit-overlay-sync'
import { VolunteerInterviewAvailableScheduleParagraph } from './volunteer-interview-available-schedule-paragraph'

afterEach(() => {
  cleanup()
  setRecruitTypedInterviewRecordBridge(null)
  resetGeneralRecruitOverlayStoreForTests()
})

/** 실제 편집기처럼 단락 제목「예외 일정 추가」개수를 부모가 들고, 화면 블록 수 알림을 그대로 받는다 */
function Harness() {
  const [count, setCount] = useState(0)
  return (
    <>
      <button type="button" onClick={() => setCount(prev => prev + 1)}>
        예외 일정 추가
      </button>
      <VolunteerInterviewAvailableScheduleParagraph
        isTemplateAuthoringMode
        overlayStore="recruit"
        overlayNamespace={ujatVolunteerRecruitInterviewNamespace('h1')}
        exceptionScheduleCount={count}
        onExceptionScheduleCountChange={setCount}
      />
    </>
  )
}

function exceptionTitles() {
  return screen.queryAllByText(/^■ 예외 일정 \d+$/)
}

describe('면접 예외 일정 — 부모가 개수를 들고 있을 때 추가·삭제', () => {
  it('「예외 일정 추가」를 한 번 누르면 예외 일정이 하나만 생긴다', () => {
    render(<Harness />)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 추가' }))
    })
    expect(exceptionTitles()).toHaveLength(1)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 추가' }))
    })
    expect(exceptionTitles()).toHaveLength(2)
  })

  it('삭제를 누르면 그 예외 일정이 사라지고 다시 생기지 않는다', () => {
    render(<Harness />)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 추가' }))
    })
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 추가' }))
    })
    expect(exceptionTitles()).toHaveLength(2)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 02 삭제' }))
    })
    expect(exceptionTitles()).toHaveLength(1)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 01 삭제' }))
    })
    expect(exceptionTitles()).toHaveLength(0)
  })
})

describe('면접 예외 일정 — 위저드 편집(typed 브리지)에서 모두 삭제 뒤 다시 추가', () => {
  it('2개를 추가해 모두 지운 뒤 다시 추가하면 지운 예외 일정이 되살아나지 않고 하나만 생긴다', () => {
    setRecruitTypedInterviewRecordBridge({}, null, {
      programId: 'p',
      namespace: ujatVolunteerRecruitInterviewNamespace('h1'),
      formControl: {},
    })
    render(<Harness />)
    const add = () =>
      act(() => {
        fireEvent.click(screen.getByRole('button', { name: '예외 일정 추가' }))
      })
    add()
    add()
    expect(exceptionTitles()).toHaveLength(2)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 02 삭제' }))
    })
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '예외 일정 01 삭제' }))
    })
    expect(exceptionTitles()).toHaveLength(0)
    add()
    expect(exceptionTitles()).toHaveLength(1)
  })
})
